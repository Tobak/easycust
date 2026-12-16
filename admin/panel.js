const $ = id => document.getElementById(id);
/** Everything shown goes in as text, never as HTML: names and emails are typed by strangers. */
const h = (tag, props = {}, ...inside) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...inside.filter(x => x));
  return e;
};
const p = (s, className = '') => h('p', { className }, s);
const tick = (name, label, checked = false) => h('label', { className: 'tick' }, h('input', { type: 'checkbox', name, checked }), h('span', {}, label));
const date = s => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never');
const ROLES = { owner: 'Owner', staff: 'Can edit', viewer: 'Can only look' };
let state, users = [];

async function call(what, body) {
  const r = await fetch(`/api/${what}`, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('The admin panel is not running. Start it again with npm start.'); });
  const json = await r.json();
  if (!r.ok) {
    if (r.status === 401 && state?.signedIn) { $('dialog').close(); await open(); }
    throw new Error(json.error);
  }
  return json;
}
const fail = (e, where = $('error')) => { where.textContent = e?.message ?? ''; where.hidden = !e; };
/** Runs something from a button: one at a time, and says what went wrong. */
async function run(button, work, where) {
  fail(null, where);
  button.disabled = true;
  try { await work(); return true; } catch (e) { fail(e, where); return false; } finally { button.disabled = false; }
}

async function open() {
  state = await call('state');
  $('project').textContent = state.local ? 'Local emulators' : `Live: ${state.project}`;
  $('logout').hidden = $('panel').hidden = !state.signedIn;
  $('door').hidden = state.signedIn;
  $('doorTitle').textContent = state.exists ? 'Sign in' : 'Create the administrator’s account';
  $('doorText').textContent = state.exists ? state.admin : `${state.admin} has no Easycust account yet. Choose its password, at least 8 characters.`;
  $('doorButton').textContent = state.exists ? 'Sign in' : 'Create account';
  if (state.signedIn) await load();
  else { users = []; $('rows').replaceChildren(); $('door').password.focus(); }
}
async function load() { users = await call('users'); draw(); }

function draw() {
  const q = $('search').value.trim().toLowerCase();
  const found = users.filter(u => [u.email, u.name, ...u.businesses.map(b => b.name)].some(s => s.toLowerCase().includes(q)));
  $('count').textContent = q ? `${found.length} of ${users.length}` : `${users.length} ${users.length === 1 ? 'user' : 'users'}`;
  $('none').hidden = found.length > 0;
  $('rows').replaceChildren(...found.map(row));
}
function row(u) {
  const act = (label, work, className = '') => {
    const b = h('button', { type: 'button', className, textContent: label });
    b.onclick = () => work(b);
    return b;
  };
  const quick = (label, what, body) => act(label, b => run(b, async () => { await call(what, { uid: u.uid, ...body }); await load(); }));
  return h('tr', {},
    h('td', {}, h('strong', {}, u.email || u.uid), u.name && h('div', { className: 'muted' }, u.name),
      u.admin && h('div', {}, h('span', { className: 'tag' }, 'Administrator')), u.disabled && h('div', {}, h('span', { className: 'tag bad' }, 'Disabled'))),
    h('td', {}, ...u.businesses.map(b => h('div', {}, b.name,
      h('div', { className: 'muted small' }, `${ROLES[b.role] ?? b.role}, ${b.people} ${b.people === 1 ? 'person' : 'people'}`))),
      !u.businesses.length && h('span', { className: 'muted' }, u.founder ? 'None yet, may create one' : 'None')),
    h('td', { className: 'date' }, date(u.created)), h('td', { className: 'date' }, date(u.seen)),
    h('td', {}, h('div', { className: 'acts' },
      !u.admin && !u.disabled && act('Log in as', () => enter(u)),
      u.email && act('Reset password', b => reset(u, b)),
      !u.businesses.length && quick(u.founder ? 'Don’t allow a business' : 'Allow a business', 'founder', { on: !u.founder }),
      !u.admin && (u.disabled ? quick('Enable', 'disable', { on: false }) : act('Disable', () => disable(u))),
      !u.admin && act('Delete', () => remove(u), 'danger'))));
}

/** `work` gets the dialog's fields; the dialog stays open if it fails. Without `work` it only tells something. */
function ask({ title, body, yes, danger, work }) {
  $('dialogTitle').textContent = title;
  $('dialogBody').replaceChildren(...body.filter(x => x));
  $('yes').textContent = yes;
  $('yes').className = danger ? 'danger' : 'primary';
  $('cancel').hidden = !work;
  fail(null, $('dialogError'));
  $('dialog').querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (!work || await run($('yes'), () => work(e.target.elements), $('dialogError'))) $('dialog').close();
  };
  $('dialog').showModal();
}
function create() {
  ask({
    title: 'Create user', yes: 'Create user',
    body: [
      h('label', {}, 'Email', h('input', { name: 'email', type: 'email', required: true, maxLength: 200, autocomplete: 'off' })),
      h('label', {}, 'Name', h('input', { name: 'person', maxLength: 120, autocomplete: 'off' })),
      h('label', {}, 'Password, at least 8 characters', h('input', { name: 'password', type: 'password', required: true, minLength: 8, autocomplete: 'new-password' })),
      tick('founder', 'May create their own business. Untick it for somebody who will join a business by invitation.', true),
      p('No message is sent. Give them the password yourself.', 'muted small')],
    work: async f => {
      await call('create', { email: f.email.value, name: f.person.value, password: f.password.value, founder: f.founder.checked });
      await load();
    },
  });
}
function enter(u) {
  ask({
    title: `Log in as ${u.email || u.uid}?`, yes: 'Open Easycust',
    body: [
      p('Easycust opens in a new tab with this account. You see their customers, and what you change is changed for real, in their name.'),
      p('It replaces the account now signed in to Easycust in this browser. Sign out there when you finish.', 'muted')],
    work: async () => {
      const tab = window.open('about:blank'); // now, while the click still counts; the address comes later
      if (!tab) throw new Error('The browser blocked the new tab. Allow pop-ups for this page.');
      try {
        const { url } = await call('enter', { uid: u.uid });
        tab.opener = null;
        tab.location.replace(url);
      } catch (e) { tab.close(); throw e; }
    },
  });
}
const reset = (u, button) => run(button, async () => {
  const { link } = await call('reset', { uid: u.uid });
  const field = h('input', { readOnly: true, value: link, ariaLabel: 'Link' });
  field.onfocus = () => field.select();
  ask({ title: 'Reset password', yes: 'Close', body: [p(`Send this link to ${u.email}. Whoever opens it can choose a new password, so send it only to them. No message has been sent.`), field] });
});
function disable(u) {
  ask({
    title: `Disable ${u.email || u.uid}?`, yes: 'Disable', danger: true,
    body: [p('They cannot sign in until you enable the account again. A device that is already open may keep working for up to an hour. Nothing is deleted.')],
    work: async () => { await call('disable', { uid: u.uid, on: true }); await load(); },
  });
}
function remove(u) {
  const owned = u.businesses.find(b => b.role === 'owner');
  const others = owned ? owned.people - 1 : 0;
  ask({
    title: `Delete ${u.email || u.uid}?`, yes: 'Delete for good', danger: true,
    body: [
      p('The account is deleted for good. This cannot be undone.'),
      owned && p(`They own “${owned.name}”. If you leave the box unticked, its records stay, but nobody can change its settings or team any more.`, 'note'),
      owned && tick('business', `Also delete “${owned.name}” with all its customers, appointments, deals and invoices.${others ? ` ${others} more ${others === 1 ? 'person loses' : 'people lose'} access.` : ''}`),
      h('label', {}, `Type ${u.email || u.uid} to confirm`, h('input', { name: 'email', required: true, autocomplete: 'off' }))],
    work: async f => {
      await call('delete', { uid: u.uid, email: f.email.value, business: f.business?.checked === true });
      await load();
    },
  });
}

$('door').onsubmit = e => {
  e.preventDefault();
  void run($('doorButton'), async () => {
    await call(state.exists ? 'login' : 'setup', { password: $('door').password.value });
    $('door').reset();
    await open();
  });
};
$('logout').onclick = () => run($('logout'), async () => { await call('logout', {}); await open(); });
$('refresh').onclick = () => run($('refresh'), load);
$('new').onclick = create;
$('cancel').onclick = () => $('dialog').close();
$('dialog').onclose = () => $('dialogBody').replaceChildren(); // passwords and links do not linger
$('search').oninput = draw;
open().catch(e => fail(e));
