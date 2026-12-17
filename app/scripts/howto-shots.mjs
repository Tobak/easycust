// What each picture of the guide shows, and where its numbers go.
// `go` brings the page into the state to photograph. `marks` has one place per step of
// the topic in src/lib/howto.ts, in the same order; null for a step with nothing to point at.
// `L` gives a label of the app in the language of the picture: always use it, never the Greek or English itself.
// The people and their records come from scripts/seed.mjs.

const btn = (p, name) => p.getByRole('button', { name, exact: true }).first();
const nav = (p, name) => p.locator('.rail').getByRole('link', { name });
const card = (p, title) => p.locator('.cal-card').filter({ hasText: title }).first();
const panel = (p, title) => p.locator('section.panel').filter({ has: p.getByRole('heading', { name: title, exact: true }) }).first();
const top = async (p, where) => { await where.evaluate(el => scrollTo(0, el.getBoundingClientRect().top + scrollY - 75)); };

export const SHOTS = {
  start: {
    go: async (p, L) => { await p.goto('/settings'); await btn(p, L('Save business')).waitFor(); },
    marks: (p, L) => [nav(p, L('Settings')), p.getByLabel(L('Usual tax %')), p.getByLabel(L('Gone quiet after (days)')), p.getByLabel(L('Printed under the name on quotes and payment notices')), btn(p, L('Save business'))],
  },
  contacts: {
    go: async p => { await p.goto('/contacts'); await p.locator('tbody tr').nth(8).waitFor(); },
    marks: (p, L) => [btn(p, L('New contact')), p.getByLabel(L('Search contacts')), p.getByLabel(L('Tag'), { exact: true }), p.locator('.filters label').filter({ hasText: L('Gone quiet') }), p.locator('tbody .quiet').first(), nav(p, L('Companies'))],
  },
  import: {
    go: async (p, L) => {
      await p.goto('/import');
      const rows = ['Όνομα;Κινητό;Email;Ετικέτες;Παλιός κωδικός', 'Λευτέρης Μάνος;+30 690 0000031;lefteris@example.com;κουζίνα;A-104', 'Δέσποινα Κωνσταντίνου;+30 690 0000032;despoina@example.com;ντουλάπα;A-105', 'Αλέξανδρος Φωτίου;+30 690 0000033;alexandros@example.com;;A-106'];
      await p.getByLabel(L('CSV file')).setInputFiles({ name: 'πελάτες.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\r\n')) });
      await p.locator('thead select').first().waitFor();
    },
    marks: (p, L) => [btn(p, L('Download a template')), p.getByLabel(L('CSV file')), p.locator('thead select').last(), p.locator('.page .btn.primary')],
  },
  contact: {
    go: async p => { await p.goto('/contact?id=demo-maria'); await p.locator('.time li').nth(2).waitFor(); },
    marks: (p, L) => [null, btn(p, L('Write')), p.getByLabel(L('What happened')), btn(p, L('Plan a follow-up')), btn(p, L('New appointment'))],
  },
  today: {
    go: async p => { await p.goto('/'); await p.locator('.quiet').nth(2).waitFor(); },
    marks: (p, L) => [p.locator('.page .note'), p.locator('.list input[type=checkbox]').first(), panel(p, L('Appointments')).locator('h2'), panel(p, L('Gone quiet')).locator('h2')],
  },
  calendar: {
    go: async p => { await p.goto('/calendar'); await p.locator('.cal-card').nth(8).waitFor(); },
    marks: (p, L) => [btn(p, L('New appointment')), card(p, 'Αυτοψία στα δωμάτια').locator('strong'), { of: card(p, 'Αυτοψία στα δωμάτια'), edge: 'bottom' }, btn(p, L('Day')), p.locator('.legend .chip').nth(1), p.locator('.cal-todo button').first(), btn(p, L('Download these appointments as a calendar file'))],
  },
  appointment: {
    go: async (p, L) => { await p.goto('/calendar'); await card(p, 'Αυτοψία στα δωμάτια').click(); await btn(p, L('Send a reminder')).waitFor(); },
    marks: (p, L) => { const d = p.getByRole('dialog'); return [d.getByRole('combobox', { name: L('Customer'), exact: true }), d.getByLabel(L('Choose a date')), d.getByRole('combobox', { name: L('Status') }), btn(d, L('Send a reminder')), null]; },
  },
  tasks: {
    go: async p => { await p.goto('/tasks'); await p.locator('.list li').nth(4).waitFor(); },
    marks: (p, L) => [btn(p, L('New task')), p.locator('.list input[type=checkbox]').first(), p.locator('.list .link').nth(1), p.locator('.list .repeat').first()],
  },
  deals: {
    go: async p => { await p.goto('/pipeline'); await p.locator('.deal').nth(4).waitFor(); },
    marks: (p, L) => [btn(p, L('New deal')), p.locator('.deal .link').first(), p.locator('.deal select').nth(1), p.locator('.lane header .num').nth(2), null],
  },
  quote: {
    go: async (p, L) => { await p.goto('/sales?kind=quote'); await p.locator('tr', { hasText: 'Μαρία Παππά' }).getByRole('link').click(); await btn(p, L('Accepted, make the payment notice')).waitFor(); },
    marks: (p, L) => [p.locator('fieldset').getByRole('combobox', { name: L('Customer'), exact: true }), p.locator('tbody input').first(), btn(p, L('PDF')), btn(p, L('Email')), btn(p, L('Accepted, make the payment notice'))],
  },
  invoices: {
    go: async p => { await p.goto('/sales'); await p.locator('tbody tr').nth(4).waitFor(); },
    marks: (p, L) => [p.locator('.filters .btns'), p.locator('.filters > span'), p.locator('.tag.red').first(), btn(p, L('Export')), null],
  },
  payments: {
    go: async (p, L) => { await p.goto('/sales'); await p.getByRole('link', { name: 'INV-0005' }).click(); await p.getByLabel(L('Amount paid')).fill('100'); },
    marks: (p, L) => { const box = panel(p, L('Payments')); return [p.getByLabel(L('Amount paid')), box.getByLabel(L('Payment date')).first(), btn(p, L('Record payment')), box.locator('header .num'), box.locator('.list .icon').first(), btn(p, L('Mark paid'))]; },
  },
  official: {
    go: async (p, L) => { await p.goto('/sales'); await p.getByRole('link', { name: 'INV-0005' }).click(); await p.getByLabel(L('Official invoice number')).fill('ΤΠΥ-118'); await p.getByLabel(L('MARK'), { exact: true }).fill('400000000000118'); },
    marks: (p, L) => [null, p.getByLabel(L('Official invoice number')), p.getByLabel(L('MARK'), { exact: true }), btn(p, L('Save official invoice')), nav(p, L('Quotes, notices'))],
  },
  form: {
    go: async (p, L) => {
      await p.goto('/settings'); const on = p.getByLabel(L('Take enquiries. Anyone with the link can send one.')); await on.waitFor(); await on.check(); await top(p, p.locator('#form'));
      // The address of the machine the pictures were taken on would only confuse.
      await p.locator('#form [readonly]').evaluateAll((all, here) => all.forEach(e => { const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set; set.call(e, e.value.replaceAll(here, 'https://easycust.example.com')); }), new URL(p.url()).origin);
    },
    marks: (p, L) => [p.getByLabel(L('Take enquiries. Anyone with the link can send one.')), p.getByLabel(L('Above the form')), btn(p, L('Save form')), p.getByLabel(L('Link to share'))],
  },
  enquiries: {
    go: async p => { await p.goto('/enquiries'); await p.locator('.page section').nth(1).waitFor(); },
    marks: (p, L) => [nav(p, L('Enquiries')), btn(p, L('Save as new contact')), btn(p, L('Delete'))],
  },
  team: {
    go: async (p, L) => { await p.goto('/settings'); const mail = p.getByLabel(L('Email of a colleague')); await p.locator('#form').waitFor(); await mail.fill('nikolas@example.com'); await top(p, panel(p, L('Team'))); },
    marks: (p, L) => [p.getByLabel(L('Email of a colleague')), p.getByLabel(L('What they can do')), btn(p, L('Invite'))],
  },
  numbers: {
    go: async p => { await p.goto('/numbers'); await p.locator('.bar').nth(10).waitFor(); },
    marks: (p, L) => [p.locator('.figures > div').first(), panel(p, L('Open deals by stage')).locator('h2'), panel(p, L('Payments received, by month')).locator('h2'), panel(p, L('How contacts found you')).locator('h2')],
  },
  owed: {
    go: async p => { await p.goto('/owed'); await p.locator('tbody tr').nth(1).waitFor(); },
    marks: (p, L) => [nav(p, L('Who owes you')), p.locator('.figures > div').first(), p.locator('tbody tr').first().getByRole('link').first(), p.locator('tbody tr').first().getByRole('link').nth(1), btn(p, L('Export'))],
  },
  backup: {
    go: async (p, L) => { await p.goto('/settings'); await p.locator('#form').waitFor(); await btn(p, L('Download a copy')).scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); },
    marks: (p, L) => [btn(p, L('Sign out')), btn(p, L('Download a copy')), p.locator('.top .langs')],
  },
};
