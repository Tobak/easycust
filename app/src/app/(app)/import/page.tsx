'use client';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { blankContact } from '@/components/forms';
import { useSession } from '@/components/session';
import { toast } from '@/components/ui';
import { download, parseCsv, toCsv } from '@/lib/csv';
import { Changes, useRecords } from '@/lib/store';
import { el } from '@/lib/el';
import { digits, plain } from '@/lib/text';
import { SOURCES } from '@/lib/types';
import { lang, t, tn, useLang, type Key } from '@/lib/i18n';

const MAX_ROWS = 5000; // each is one of the day's 20,000 free writes
const FIELDS: [string, Key, RegExp][] = [ // what a column may be, and the headings that suggest it
  ['name', 'Name', /^(full ?)?name$|^first|^contact|^customer|^client|^ονομα|^πελατης/],
  ['last', 'Last name', /^last ?name|^last$|^surname|^family|^επωνυμο|^επιθετο/],
  ['company', 'Company', /company|organi[sz]ation|business|εταιρεια|επωνυμια/],
  ['email', 'Email', /mail/],
  ['phone', 'Phone', /phone|mobile|^tel|τηλεφωνο|κινητο/],
  ['address', 'Address', /address|street|διευθυνση/],
  ['tags', 'Tags', /^tag|^label|^group|^ετικετ/],
  ['source', 'How they found you', /source|^πηγη/],
  ['notes', 'Notes', /note|comment|σημειωσ|σχολια/],
];

/** Excel still saves CSV in the old Windows alphabets: Greek where the browser is Greek, Western elsewhere. */
async function read(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { /* not UTF-8 */ }
  return new TextDecoder(lang() === 'el' || navigator.languages.some(l => l.startsWith('el')) ? 'windows-1253' : 'windows-1252').decode(bytes);
}

export default function Import() {
  useLang();
  const { org, canEdit } = useSession();
  const contacts = useRecords('contacts');
  const companies = useRecords('companies');
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<string[]>([]);
  const [done, setDone] = useState<{ added: number; skipped: number; nameless: number; failed: boolean } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const fields = [...FIELDS.map(([k, l]) => [k, t(l)]), ...org.customFields.map(f => [`c:${f.id}`, f.label])];
  const [head, ...body] = rows;

  // Greek Excel only splits a CSV into columns at semicolons, English Excel at commas.
  const template = () => download(`${t('contacts-template')}.csv`, toCsv([fields.filter(([k]) => k !== 'company').map(([k, label]) => (k === 'source' ? t('Source') : label))], lang() === 'el' ? ';' : ','), 'text/csv');
  const choose = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseCsv(await read(file));
    if (parsed.length < 2) return toast(t('That file has no rows under its headings. Save the spreadsheet as CSV and try again.'), 'bad');
    if (parsed.length > MAX_ROWS + 1) return toast(t('That is more than {n} rows. Split the file and import a part each day.', { n: MAX_ROWS }), 'bad');
    const used = new Set<string>();
    setMap(parsed[0].map(h => {
      const hit = FIELDS.find(([k, l, re]) => !used.has(k) && (re.test(plain(h)) || [l, el[l]].some(x => plain(x) === plain(h))))?.[0] ?? org.customFields.filter(f => plain(f.label) === plain(h)).map(f => `c:${f.id}`)[0] ?? '';
      if (hit) used.add(hit);
      return hit;
    }));
    setRows(parsed);
    setDone(null);
  };
  const run = async () => {
    if (!navigator.onLine) return toast(t('Importing needs a connection.'), 'bad');
    const cell = (row: string[], key: string) => row.filter((_, i) => map[i] === key).join(' ').trim();
    const emails = new Set(contacts.list.map(c => plain(c.email)).filter(Boolean));
    const phones = new Set(contacts.list.map(c => digits(c.phone).slice(-9)).filter(p => p.length >= 7));
    const firms = new Map(companies.list.map(c => [plain(c.name), c.id]));
    const result = { added: 0, skipped: 0, nameless: 0, failed: false };
    let batch = new Changes();
    let inBatch = 0;
    setProgress(0);
    try {
      for (const [i, row] of body.entries()) {
        const name = [cell(row, 'name'), cell(row, 'last')].filter(Boolean).join(' ') || cell(row, 'company') || cell(row, 'email');
        const [email, phone] = [cell(row, 'email'), cell(row, 'phone')];
        const tail = digits(phone).slice(-9);
        if (!name) { result.nameless++; continue; }
        if ((email && emails.has(plain(email))) || (tail.length >= 7 && phones.has(tail))) { result.skipped++; continue; }
        if (email) emails.add(plain(email));
        if (tail.length >= 7) phones.add(tail);
        const firm = cell(row, 'company').slice(0, 200);
        let companyId = firm ? firms.get(plain(firm)) ?? null : null;
        if (firm && !companyId) {
          companyId = batch.create('companies', { name: firm, email: '', phone: '', website: '', address: '', taxId: '', notes: '' });
          firms.set(plain(firm), companyId);
        }
        const source = cell(row, 'source');
        batch.create('contacts', blankContact({
          name: name.slice(0, 200), email: email.slice(0, 200), phone: phone.slice(0, 60), companyId, address: cell(row, 'address').slice(0, 300),
          tags: [...new Set(cell(row, 'tags').split(/[,;]/).map(t => t.trim()).filter(Boolean))].slice(0, 50),
          source: source && (SOURCES.find(s => [s, el[s]].some(x => plain(x) === plain(source))) ?? 'Other'), notes: cell(row, 'notes').slice(0, 10000),
          custom: Object.fromEntries(org.customFields.map(f => [f.id, cell(row, `c:${f.id}`)]).filter(([, v]) => v)),
        }));
        inBatch++;
        if (batch.size >= 400) { await batch.commit(); result.added += inBatch; inBatch = 0; batch = new Changes(); setProgress(i / body.length); }
      }
      if (batch.size) await batch.commit();
      result.added += inBatch;
    } catch { result.failed = true; }
    setProgress(null);
    setDone(result);
    if (!result.failed) setRows([]);
  };

  if (!canEdit) return <p className="empty">{t('Your role can look but not add. Ask the owner to import contacts.')}</p>;
  return (
    <>
      <div className="head"><h1>{t('Import contacts')}</h1></div>
      {done && <p className={`note ${done.failed ? 'err' : ''}`} role="status" style={{ marginBottom: '1rem' }}>
        {[done.failed && t('The import stopped part-way. Run it again: whoever is already in is skipped.'), t('{n} added.', { n: done.added }),
          done.skipped > 0 && t('{n} skipped, because their phone or email is already here.', { n: done.skipped }), done.nameless > 0 && t('{n} had no name.', { n: done.nameless })].filter(Boolean).join(' ')}{' '}
        <Link href="/contacts?sort=new">{t('See contacts')}</Link></p>}
      <div className="panel"><div className="body stack">
        <p>{t('Choose a CSV file with one customer on each row and headings on the first. In Excel: File, Save as, CSV. In Google Sheets: File, Download, CSV.')}</p>
        <div className="row">
          <button type="button" className="btn" onClick={template}><Download size={16} aria-hidden />{t('Download a template')}</button>
          <span className="muted small">{t('An empty sheet with the right headings, your own fields included.')}</span>
        </div>
        <input type="file" accept=".csv,.txt,text/csv" aria-label={t('CSV file')} disabled={progress !== null || !contacts.ready || !companies.ready} onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
      </div></div>
      {rows.length > 0 && <>
        <h2 style={{ margin: '1.25rem 0 .5rem' }}>{t('Check what each column is')}</h2>
        <div className="panel scroll"><table>
          <thead><tr>{head.map((h, i) => <th key={i}><div>{h || t('Column {n}', { n: i + 1 })}</div>
            <select aria-label={t('Column {name} is', { name: h || i + 1 })} value={map[i]} style={{ minWidth: 130 }} onChange={e => setMap(map.map((m, j) => (i === j ? e.target.value : m)))}>
              <option value="">{t('Leave out')}</option>{fields.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></th>)}</tr></thead>
          <tbody>{body.slice(0, 5).map((r, i) => <tr key={i}>{head.map((_, j) => <td key={j} className={map[j] ? '' : 'muted'}>{r[j]}</td>)}</tr>)}</tbody>
        </table></div>
        <div className="row" style={{ marginTop: '1rem' }}>
          <button type="button" className="btn primary" disabled={progress !== null || !map.some(m => ['name', 'company', 'email'].includes(m))} onClick={() => void run()}>
            {progress === null ? tn(body.length, 'Import 1 contact', 'Import {n} contacts') : t('Importing, {n}%', { n: Math.round(progress * 100) })}</button>
          <span className="muted small">{t('Anybody whose phone or email is already here is skipped.')}</span>
        </div>
      </>}
    </>
  );
}
