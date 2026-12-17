// Fills a business in the LOCAL emulators with made-up Greek customers.
//   npm run seed                  the first account's current business
//   npm run seed -- 2             the second account's
//   npm run seed -- --remove      takes the demo records out again, and nothing else
// Every record it writes has an id starting with "demo-". The phone numbers and
// addresses (@example.com) belong to nobody.
const PROJECT = 'demo-easycust'; // a demo- project exists only on this computer
const AUTH = `http://127.0.0.1:${process.env.AUTH_PORT ?? 9099}`;
const DB = `http://127.0.0.1:${process.env.FIRESTORE_PORT ?? 8080}/v1`;
const ROOT = `projects/${PROJECT}/databases/(default)/documents`;

const args = process.argv.slice(2);
const remove = args.includes('--remove');
const which = Number(args.find(a => /^\d+$/.test(a)) ?? 1);

async function call(url, body) {
  const r = await fetch(url, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
  }).catch(() => { throw new Error('The emulators are not running. Start them with: cd ../firebase && npm start'); });
  if (r.status === 404) return null;
  const json = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(json));
  return json;
}
const pack = v => v === null || v === undefined ? { nullValue: null }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : v instanceof Date ? { timestampValue: v.toISOString() }
  : Array.isArray(v) ? { arrayValue: { values: v.map(pack) } }
  : typeof v === 'object' ? { mapValue: { fields: packAll(v) } } : { stringValue: v };
const packAll = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pack(v)]));
const unpack = v => 'mapValue' in v ? unpackAll(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(unpack)
  : 'integerValue' in v ? Number(v.integerValue) : Object.values(v)[0];
const unpackAll = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, unpack(v)]));
const read = async path => { const d = await call(`${DB}/${ROOT}/${path}`); return d && unpackAll(d.fields); };

// ── Whose ────────────────────────────────────────────────────────────────
const accounts = ((await call(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, {})).userInfo ?? [])
  .sort((a, b) => Number(a.createdAt) - Number(b.createdAt));
const uid = accounts[which - 1]?.localId;
if (!uid) throw new Error(`There is no account number ${which}; there are ${accounts.length}.`);
const org = (await read(`users/${uid}`))?.current;
if (!org) throw new Error('That account has no business yet. Sign in and create one first.');
const business = await read(`orgs/${org}`);
const me = await read(`orgs/${org}/members/${uid}`);

const writes = [];
const SYNCED = ['contacts', 'companies', 'tasks', 'deals', 'appointments', 'sales'];
/** Stamped by the server, so that an open app hears of it at once. */
const put = (col, id, data) => writes.push({
  update: { name: `${ROOT}/orgs/${org}/${col}/demo-${id}`, fields: packAll(data) },
  ...(SYNCED.includes(col) ? { updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }] } : {}),
});
const send = async () => { for (let i = 0; i < writes.length; i += 400) await call(`${DB}/${ROOT}:commit`, { writes: writes.slice(i, i + 400) }); };

const there = {};
for (const col of [...SYNCED, 'activities', 'leads']) {
  there[col] = [];
  for (let page = ''; page !== undefined;) {
    const r = await call(`${DB}/${ROOT}/orgs/${org}/${col}?pageSize=300&pageToken=${page}`);
    there[col].push(...(r?.documents ?? []).filter(d => d.name.split('/').pop().startsWith('demo-') && !d.fields?.deleted));
    page = r?.nextPageToken;
  }
}
const found = Object.values(there).flat().length;

if (remove) {
  for (const [col, docs] of Object.entries(there)) for (const d of docs) {
    // A synced record leaves an empty tombstone, as in the app, so that every device drops it.
    if (SYNCED.includes(col)) put(col, d.name.split('/demo-').pop(), { deleted: true }); else writes.push({ delete: d.name });
  }
  await send();
  console.log(`Removed ${found} demo records from "${business.name}".`);
} else if (found) {
  console.log(`"${business.name}" already has ${found} demo records. Remove them first: npm run seed -- --remove`);
} else {
  await fill();
}

async function fill() {
  // ── When ─────────────────────────────────────────────────────────────────
  const two = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const now = process.env.SEED_NOW ? new Date(process.env.SEED_NOW) : new Date();
  const date = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, 10);
  const day = n => ymd(date(n)); // n days from today
  const monday = -((now.getDay() + 6) % 7);

  // ── Companies and contacts ───────────────────────────────────────────────
  const company = (id, name, phone, website, address, notes = '') => put('companies', id,
    { name, email: `info@${website}`, phone, website, address, taxId: '000000000', notes, createdAt: date(-300) });
  company('aigaio', 'Ξενοδοχείο Αιγαίο', '+30 2810 000001', 'aigaio.example.com', 'Λεωφ. Παραλίας 12, Ηράκλειο', 'Ανακαινίζουν έναν όροφο κάθε χειμώνα.');
  company('fournos', 'Φούρνος Η Γειτονιά', '+30 210 0000002', 'geitonia.example.com', 'Πλατεία Ηρώων 3, Αθήνα');
  company('odonto', 'Οδοντιατρείο Καλλιθέας', '+30 210 0000003', 'odonto.example.com', 'Δαβάκη 41, Καλλιθέα', 'Εργασίες μόνο Σάββατο ή μετά τις 18:00.');
  company('kafe', 'Καφέ Στέκι', '+30 2310 000004', 'steki.example.com', 'Τσιμισκή 88, Θεσσαλονίκη');

  const people = [
    // id, name, company, phone, source, tags, address, notes, added, days since last spoken to
    ['maria', 'Μαρία Παππά', null, 1, 'Referral', ['κουζίνα', 'vip'], 'Αγίου Μελετίου 24, Αθήνα', 'Προτιμά πρωινά ραντεβού.', 210, 2],
    ['nikos', 'Νίκος Βασιλείου', 'aigaio', 2, 'Website', ['επαγγελματίας', 'vip'], '', 'Υπεύθυνος συντήρησης. Εγκρίνει ο ίδιος έως 5.000 €.', 280, 5],
    ['eleni', 'Ελένη Δημητρίου', null, 3, 'Walk-in', ['ντουλάπα'], 'Σολωμού 9, Χαλάνδρι', '', 95, 1],
    ['giorgos', 'Γιώργος Αντωνίου', 'fournos', 4, 'Referral', ['επαγγελματίας'], '', 'Κλειστά κάθε Δευτέρα.', 190, 8],
    ['katerina', 'Κατερίνα Ιωάννου', 'odonto', 5, 'Website', ['επαγγελματίας'], '', '', 120, 12],
    ['dimitris', 'Δημήτρης Οικονόμου', null, 6, 'Social media', ['μπάνιο'], 'Εθνικής Αντιστάσεως 60, Νέα Σμύρνη', '', 70, 4],
    ['sofia', 'Σοφία Μακρή', 'kafe', 7, 'Social media', ['επαγγελματίας'], '', 'Ανοίγει δεύτερο κατάστημα την άνοιξη.', 60, 15],
    ['kostas', 'Κώστας Παπαδόπουλος', null, 8, 'Phone', ['κουζίνα'], 'Κύπρου 17, Γλυφάδα', '', 330, 47],
    ['anna', 'Άννα Γεωργίου', null, 9, 'Referral', ['ντουλάπα', 'vip'], 'Υμηττού 102, Παγκράτι', 'Μας έχει συστήσει σε τρεις πελάτες.', 340, 63],
    ['petros', 'Πέτρος Λάμπρου', null, 10, 'Advert', ['μπάνιο'], 'Θηβών 220, Περιστέρι', '', 250, 88],
    ['ioanna', 'Ιωάννα Σταύρου', null, 11, 'Walk-in', ['κουζίνα'], 'Μεσογείων 310, Αγία Παρασκευή', '', 160, 38],
    ['thanasis', 'Θανάσης Ρήγας', 'aigaio', 12, 'Website', ['επαγγελματίας'], '', 'Λογιστήριο. Σε αυτόν πάνε τα τιμολόγια.', 280, 20],
    ['christina', 'Χριστίνα Αλεξίου', null, 13, 'Social media', [], '', '', 3, null],
    ['stelios', 'Στέλιος Καραγιάννης', null, 14, 'Other', ['ντουλάπα'], 'Πατησίων 155, Αθήνα', '', 45, 25],
  ];
  const nameOf = Object.fromEntries(people.map(p => [p[0], p[1]]));
  for (const [id, name, co, n, source, tags, address, notes, added, spoke] of people) {
    put('contacts', id, {
      name, companyId: co && `demo-${co}`, email: `${id}@example.com`, phone: `+30 690 00000${two(n)}`, address, tags, source, notes, custom: {},
      lastContact: spoke === null ? null : day(-spoke), createdAt: date(-added),
    });
  }

  // ── Timeline ─────────────────────────────────────────────────────────────
  let n = 0;
  const log = (who, ago, type, text) => put('activities', `a${++n}`, { contactId: `demo-${who}`, type, text, date: day(-ago), byId: uid, byName: me.name, createdAt: new Date(+date(-ago) + n * 60000) });
  log('maria', 34, 'meeting', 'Μέτρηση χώρου. Θέλει νησίδα και πάγκο σε ανοιχτό χρώμα.');
  log('maria', 21, 'email', 'Στάλθηκε η προσφορά για την κουζίνα.');
  log('maria', 9, 'call', 'Της άρεσε η προσφορά. Ζήτησε δείγματα για τον πάγκο.');
  log('maria', 2, 'call', 'Διάλεξε πάγκο γρανίτη. Κλείνουμε ημερομηνία τοποθέτησης.');
  log('nikos', 40, 'meeting', 'Αυτοψία στον δεύτερο όροφο, 14 δωμάτια.');
  log('nikos', 16, 'email', 'Στάλθηκαν σχέδια και χρονοδιάγραμμα.');
  log('nikos', 5, 'call', 'Θέλει να ξεκινήσουμε μετά τα Φώτα. Περιμένει έγκριση από τη διοίκηση.');
  log('eleni', 10, 'meeting', 'Ήρθε στο κατάστημα. Εντοιχισμένη ντουλάπα για δύο παιδικά δωμάτια.');
  log('eleni', 1, 'message', 'Καλημέρα σας, επιβεβαιώνουμε το ραντεβού για τη μέτρηση.');
  log('giorgos', 8, 'call', 'Χάλασε ο μεντεσές στη βιτρίνα. Ζητά επίσκεψη μέσα στην εβδομάδα.');
  log('katerina', 12, 'email', 'Στάλθηκε προσφορά για το γραφείο υποδοχής.');
  log('dimitris', 18, 'note', 'Έχει πάρει προσφορά και από άλλον. Τον ενδιαφέρει κυρίως ο χρόνος παράδοσης.');
  log('dimitris', 4, 'call', 'Συζητήσαμε για έπιπλο μπάνιου με δύο νιπτήρες.');
  log('sofia', 15, 'meeting', 'Είδαμε μαζί τον χώρο του νέου καταστήματος.');
  log('kostas', 47, 'call', 'Θα το σκεφτεί και θα μας πάρει μετά τις γιορτές.');
  log('anna', 63, 'call', 'Πολύ ευχαριστημένη από την ντουλάπα. Σκέφτεται και το υπνοδωμάτιο.');
  log('petros', 88, 'email', 'Στάλθηκε η προσφορά για το μπάνιο. Δεν έχει απαντήσει.');
  log('ioanna', 38, 'meeting', 'Παράδοση κουζίνας. Μένει μία ρύθμιση σε συρτάρι.');
  log('thanasis', 20, 'email', 'Στάλθηκε το τιμολόγιο.');
  log('stelios', 25, 'call', 'Προτίμησε έτοιμη ντουλάπα, για λόγους κόστους.');

  // ── Tasks ────────────────────────────────────────────────────────────────
  const task = (title, due, who, done = null, repeat = null) => put('tasks', `t${++n}`, { title, due: day(due), contactId: who && `demo-${who}`, assigneeId: uid, done: done !== null, doneOn: done === null ? null : day(done), repeat, repeatDay: repeat && date(due).getDate(), createdAt: date(Math.min(due, 0) - 6) });
  task('Δείγματα γρανίτη για την κουζίνα', -1, 'maria');
  task('Τηλέφωνο για την έγκριση της διοίκησης', 0, 'nikos');
  task('Παραγγελία μεντεσέδων', 0, 'giorgos', null, 'month');
  task('Τελική προσφορά για το έπιπλο μπάνιου', 1, 'dimitris');
  task('Υπενθύμιση για την προσφορά', 2, 'katerina');
  task('Κάτοψη για το νέο κατάστημα', 4, 'sofia');
  task('Ανανέωση ασφάλειας επαγγελματικού οχήματος', 9, null);
  task('Έλεγχος αποθέματος σε ράγες συρταριών', 16, null);
  task('Αποστολή σχεδίων', -16, 'nikos', -16);
  task('Αποστολή τιμολογίου στο λογιστήριο', -20, 'thanasis', -20);

  // ── Deals ────────────────────────────────────────────────────────────────
  const stages = business.stages.map(s => s.id);
  const stage = i => stages[Math.min(i, stages.length - 1)];
  const deal = (title, who, value, at, close, closed = null, notes = '') => put('deals', `d${++n}`, { title, contactId: `demo-${who}`, value, stage: at, closeDate: day(close), closedOn: closed === null ? null : day(closed), notes, createdAt: date((closed ?? 0) - 30) });
  deal('Κουζίνα με νησίδα', 'maria', 8900, stage(3), 7, null, 'Πάγκος γρανίτη, συρτάρια με φρένο.');
  deal('Ντουλάπες για 14 δωμάτια', 'nikos', 21500, stage(2), 24);
  deal('Παιδικές ντουλάπες', 'eleni', 3200, stage(1), 20);
  deal('Έπιπλο μπάνιου', 'dimitris', 1450, stage(1), 5);
  deal('Γραφείο υποδοχής', 'katerina', 2750, stage(2), -2);
  deal('Εξοπλισμός νέου καταστήματος', 'sofia', 12400, stage(0), 60);
  deal('Γωνιακή βιβλιοθήκη', 'christina', 980, stage(0), 30);
  deal('Κουζίνα σε λευκή λάκα', 'ioanna', 6800, 'won', -38, -44);
  deal('Εντοιχισμένη ντουλάπα', 'anna', 2900, 'won', -70, -72);
  deal('Πάγκοι και ράφια', 'giorgos', 3650, 'won', -120, -118);
  deal('Ντουλάπες πρώτου ορόφου', 'nikos', 17200, 'won', -150, -155);
  deal('Επισκευή επίπλων υποδοχής', 'nikos', 640, 'won', -10, -12);
  deal('Ντουλάπα υπνοδωματίου', 'stelios', 1900, 'lost', -25, -25, 'Προτίμησε έτοιμη λύση.');
  deal('Ανακαίνιση μπάνιου', 'petros', 4300, 'lost', -60, -58);

  // ── Appointments: last week, this week, next week ────────────────────────
  const minute = now.getHours() * 60 + now.getMinutes();
  const meet = (week, weekday, from, length, title, who, location = '', status = null, notes = '') => {
    const at = monday + week * 7 + weekday;
    const [h, m] = from.split(':').map(Number);
    const [start, end] = [h * 60 + m, h * 60 + m + length];
    const over = at < 0 || (at === 0 && end <= minute);
    put('appointments', `m${++n}`, { title, contactId: who && `demo-${who}`, staffId: uid, date: day(at), start, end, location, notes, createdAt: date(Math.min(at, 0) - 5),
      status: over ? status ?? 'completed' : status === 'cancelled' ? status : 'scheduled' });
  };
  const SHOP = 'Στο κατάστημα';
  meet(-1, 0, '10:00', 60, 'Μέτρηση χώρου', 'dimitris', 'Νέα Σμύρνη');
  meet(-1, 1, '12:00', 45, 'Επιλογή υλικών', 'maria', SHOP);
  meet(-1, 2, '17:30', 30, 'Παρουσίαση σχεδίων', 'christina', SHOP, 'no_show');
  meet(-1, 3, '09:30', 90, 'Τοποθέτηση πάγκου', 'giorgos', 'Πλατεία Ηρώων 3');
  meet(-1, 4, '11:00', 60, 'Συνάντηση για τα δωμάτια', 'nikos', 'Ηράκλειο', 'cancelled', 'Μεταφέρθηκε λόγω καιρού.');
  meet(0, 0, '09:00', 60, 'Επιλογή πάγκου', 'maria', SHOP);
  meet(0, 0, '11:30', 45, 'Συζήτηση για γραφείο υποδοχής', 'katerina', SHOP);
  meet(0, 0, '17:00', 60, 'Παρουσίαση σχεδίων', 'dimitris', SHOP);
  meet(0, 1, '10:00', 90, 'Μέτρηση για παιδικές ντουλάπες', 'eleni', 'Χαλάνδρι');
  meet(0, 1, '13:00', 30, 'Επισκευή βιτρίνας', 'giorgos', 'Πλατεία Ηρώων 3');
  meet(0, 2, '09:30', 60, 'Παραλαβή υλικών', null, 'Αποθήκη');
  meet(0, 2, '12:00', 60, 'Σχέδια νέου καταστήματος', 'sofia', 'Βιντεοκλήση');
  meet(0, 3, '10:00', 120, 'Αυτοψία στα δωμάτια', 'nikos', 'Ηράκλειο', null, 'Να πάρουμε μαζί τα δείγματα χρωμάτων.');
  meet(0, 3, '16:00', 45, 'Γνωριμία', 'christina', SHOP);
  meet(0, 4, '09:00', 180, 'Τοποθέτηση ραφιών', 'giorgos', 'Πλατεία Ηρώων 3');
  meet(0, 4, '14:00', 30, 'Προσφορά για έπιπλο μπάνιου', 'dimitris', 'Τηλέφωνο');
  meet(0, 5, '10:30', 60, 'Μέτρηση υποδοχής', 'katerina', 'Δαβάκη 41, Καλλιθέα');
  meet(1, 0, '10:00', 60, 'Υπογραφή συμφωνητικού', 'maria', SHOP);
  meet(1, 1, '09:00', 240, 'Τοποθέτηση κουζίνας', 'maria', 'Αγίου Μελετίου 24');
  meet(1, 2, '12:30', 45, 'Επιλογή χρωμάτων', 'eleni', SHOP);

  // ── Quotes and invoices ──────────────────────────────────────────────────
  const last = { quote: 0, invoice: 0, ...await read(`orgs/${org}/meta/counters`) };
  const sale = (kind, who, when, status, lines, { paid = null, from = null, official = 0, parts = [], notes = '', due = kind === 'quote' ? 30 : 14 } = {}) => {
    const id = `s${++n}`;
    const cents = lines.reduce((sum, [, qty, price]) => sum + Math.round(qty * price * 100), 0);
    const p = people.find(x => x[0] === who);
    const firm = p[2] && writes.find(w => w.update?.name.endsWith(`/companies/demo-${p[2]}`)).update.fields;
    put('sales', id, {
      kind, number: `${kind === 'quote' ? 'Q' : 'INV'}-${String(++last[kind]).padStart(4, '0')}`, contactId: `demo-${who}`,
      billTo: [firm?.name.stringValue, nameOf[who], firm?.address.stringValue || p[6]].filter(Boolean).join('\n'),
      date: day(when), due: day(when + due), lines: lines.map(([text, qty, price]) => ({ text, qty, price })), taxRate: 24,
      total: (cents + Math.round(cents * 0.24)) / 100, status, paidOn: paid === null ? null : day(paid), quoteId: from && `demo-${from}`, notes, ...(parts.length && { payments: parts.map(([on, amount], i) => ({ id: `${id}p${i}`, date: day(on), amount })) }), ...(official && { officialNumber: `ΤΠΥ-${official}`, officialMark: `400000000000${official}` }), createdAt: date(when),
    });
    return id;
  };
  const BANK = 'Πληρωμή με τραπεζική κατάθεση. Ευχαριστούμε για την προτίμηση.';
  sale('invoice', 'nikos', -150, 'paid', [['Ντουλάπες πρώτου ορόφου', 14, 1100], ['Μεταφορά και τοποθέτηση', 1, 1800]], { paid: -138, official: 112, notes: BANK });
  sale('invoice', 'giorgos', -115, 'paid', [['Πάγκος εργασίας από ανοξείδωτο', 2, 1250], ['Ράφια τοίχου', 10, 115]], { paid: -101, official: 113, notes: BANK });
  sale('invoice', 'anna', -70, 'paid', [['Εντοιχισμένη ντουλάπα, 2,80 μ.', 1, 2900]], { paid: -66, official: 114 });
  const accepted = sale('quote', 'ioanna', -60, 'accepted', [['Κουζίνα σε λευκή λάκα', 1, 5900], ['Τοποθέτηση', 1, 900]]);
  sale('invoice', 'ioanna', -40, 'paid', [['Κουζίνα σε λευκή λάκα', 1, 5900], ['Τοποθέτηση', 1, 900]], { paid: -30, official: 115, from: accepted, notes: BANK });
  sale('quote', 'petros', -88, 'declined', [['Έπιπλα μπάνιου', 1, 2700], ['Αποξήλωση και τοποθέτηση', 1, 1600]]);
  sale('invoice', 'thanasis', -20, 'unpaid', [['Τεχνικός έλεγχος και συντήρηση επίπλων', 6.5, 45]], { parts: [[-8, 150]], notes: BANK });
  sale('quote', 'maria', -21, 'sent', [['Κουζίνα με νησίδα', 1, 6400], ['Πάγκος γρανίτη', 4.2, 380], ['Μεταφορά και τοποθέτηση', 1, 904]]);
  sale('quote', 'katerina', -12, 'sent', [['Γραφείο υποδοχής', 1, 2350], ['Φωτισμός LED', 4, 100]]);
  sale('invoice', 'nikos', -9, 'paid', [['Επισκευή επίπλων υποδοχής', 8, 55], ['Υλικά', 1, 200]], { paid: -3, notes: BANK });
  sale('invoice', 'giorgos', -4, 'unpaid', [['Τοποθέτηση πάγκου', 3, 60]], { notes: BANK });
  sale('quote', 'eleni', -1, 'draft', [['Παιδική ντουλάπα, 1,60 μ.', 2, 1450], ['Τοποθέτηση', 1, 300]]);
  writes.push({ update: { name: `${ROOT}/orgs/${org}/meta/counters`, fields: packAll(last) } });

  // ── Enquiries ────────────────────────────────────────────────────────────
  const lead = (id, name, phone, email, message, hours) => put('leads', id, { name, phone, email, message, createdAt: new Date(+now - hours * 3600000) });
  lead('l1', 'Αγγελική Θεοδώρου', '+30 690 0000021', 'angeliki@example.com', 'Καλησπέρα, θα ήθελα προσφορά για κουζίνα περίπου 9 τ.μ. Πότε μπορείτε να έρθετε για μέτρηση;', 3);
  lead('l2', 'Μανώλης Φραγκιαδάκης', '+30 690 0000022', '', 'Ενδιαφέρομαι για δύο συρόμενες ντουλάπες. Εξυπηρετείτε Πειραιά;', 26);

  // A new business made in English keeps English stages: put into Greek the ones nobody has renamed.
  const GREEK = { New: 'Νέα', Talking: 'Σε συζήτηση', Quoted: 'Με προσφορά', 'Agreeing terms': 'Συμφωνία όρων' };
  if (business.stages.some(s => GREEK[s.name])) {
    writes.push({ update: { name: `${ROOT}/orgs/${org}`, fields: packAll({ stages: business.stages.map(s => ({ ...s, name: GREEK[s.name] ?? s.name })) }) }, updateMask: { fieldPaths: ['stages'] } });
  }
  await send();
  const count = {};
  for (const w of writes) { const col = w.update.name.split('/').at(-2); count[col] = (count[col] ?? 0) + 1; }
  console.log(`"${business.name}" now has demo data:`, Object.entries(count).filter(([c]) => !['orgs', 'meta'].includes(c)).map(([c, x]) => `${x} ${c}`).join(', '));
}
