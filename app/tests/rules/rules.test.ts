import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, Timestamp } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest';

let env: RulesTestEnvironment;
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const org = { name: 'Shop', ownerId: 'olga', currency: 'EUR', stages: [], customFields: [], templates: [] };
const contact = () => ({ name: 'Ana', email: '', phone: '', notes: '', tags: [], custom: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
const as = (uid: string, email = `${uid}@x.test`) => env.authenticatedContext(uid, { email }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-easycust-rules',
    firestore: { host, port: Number(port), rules: readFileSync('../firebase/firestore.rules', 'utf8') },
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'orgs/o'), org);
    for (const [id, role] of [['olga', 'owner'], ['sam', 'staff'], ['vic', 'viewer']]) {
      await setDoc(doc(db, `orgs/o/members/${id}`), { name: id, email: `${id}@x.test`, role });
    }
    await setDoc(doc(db, 'orgs/o/contacts/c'), { ...contact(), updatedAt: Timestamp.now() });
    await setDoc(doc(db, 'orgs/o/leads/l'), { name: 'Lee' });
    await setDoc(doc(db, 'orgs/o/invites/i'), { email: 'nina@x.test', role: 'staff', orgName: 'Shop', usedBy: null, createdAt: Timestamp.now() });
    await setDoc(doc(db, 'orgs/o/invites/old'), { email: 'nina@x.test', role: 'staff', orgName: 'Shop', usedBy: null, createdAt: Timestamp.fromMillis(Date.now() - 15 * 864e5) });
    await setDoc(doc(db, 'publicForms/o'), { orgName: 'Shop', enabled: true, intro: '', thanks: '' });
  });
});

describe('who sees a business', () => {
  test('members read, strangers and visitors do not', async () => {
    await assertSucceeds(getDocs(query(collection(as('vic'), 'orgs/o/contacts'), where('updatedAt', '>', new Timestamp(0, 0)))));
    for (const db of [as('eve'), anon()]) {
      for (const path of ['orgs/o', 'orgs/o/contacts/c', 'orgs/o/leads/l', 'orgs/o/members/olga', 'orgs/o/invites/i']) {
        await assertFails(getDoc(doc(db, path)));
      }
      await assertFails(getDocs(collection(db, 'orgs')));
      await assertFails(getDocs(collection(db, 'orgs/o/contacts')));
    }
  });
});

describe('records', () => {
  test('staff write, viewers do not', async () => {
    await assertSucceeds(setDoc(doc(as('sam'), 'orgs/o/contacts/n'), contact()));
    await assertFails(setDoc(doc(as('vic'), 'orgs/o/contacts/n2'), contact()));
    await assertFails(setDoc(doc(as('eve'), 'orgs/o/contacts/n3'), contact()));
  });
  test('updatedAt must be stamped', async () => {
    await assertFails(updateDoc(doc(as('sam'), 'orgs/o/contacts/c'), { name: 'B' }));
    await assertSucceeds(updateDoc(doc(as('sam'), 'orgs/o/contacts/c'), { name: 'B', updatedAt: serverTimestamp() }));
  });
  test('deleted by an empty tombstone only', async () => {
    const ref = doc(as('sam'), 'orgs/o/contacts/c');
    await assertFails(deleteDoc(ref));
    await assertFails(updateDoc(ref, { deleted: true, updatedAt: serverTimestamp() }));
    await assertSucceeds(setDoc(ref, { deleted: true, updatedAt: serverTimestamp() }));
  });
  test('other collections are closed', async () => {
    await assertFails(setDoc(doc(as('sam'), 'orgs/o/anything/x'), contact()));
  });
  test('an appointment must end after it starts', async () => {
    const a = { title: 'Fit', date: '2026-12-14', start: 600, end: 630, status: 'scheduled', updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(as('sam'), 'orgs/o/appointments/a'), a));
    await assertFails(setDoc(doc(as('sam'), 'orgs/o/appointments/b'), { ...a, end: 600 }));
  });
  test('staff add a payment to a notice, viewers do not', async () => {
    const path = 'orgs/o/sales/s';
    const more = { payments: arrayUnion({ id: 'p', date: '2026-12-14', amount: 10 }), updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(as('sam'), path), { kind: 'invoice', number: 'INV-0001', lines: [], total: 50, status: 'unpaid', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(as('sam'), path), more));
    await assertFails(updateDoc(doc(as('vic'), path), more));
    await assertFails(updateDoc(doc(as('sam'), path), { payments: 10, updatedAt: serverTimestamp() }));
  });
  test('an import batch of 400 goes through', async () => {
    const db = as('sam');
    const b = writeBatch(db);
    for (let i = 0; i < 400; i++) b.set(doc(db, `orgs/o/contacts/i${i}`), contact());
    await assertSucceeds(b.commit());
  });
  test('an activity carries its real author', async () => {
    const a = { contactId: 'c', type: 'call', text: '', date: '2026-12-14', byName: 'Sam', createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(as('sam'), 'orgs/o/activities/a'), { ...a, byId: 'sam' }));
    await assertFails(setDoc(doc(as('sam'), 'orgs/o/activities/b'), { ...a, byId: 'olga' }));
  });
  test('document numbers never go back', async () => {
    const ref = doc(as('sam'), 'orgs/o/meta/counters');
    await assertSucceeds(setDoc(ref, { quote: 2, invoice: 5 }));
    await assertFails(setDoc(ref, { quote: 2, invoice: 4 }));
  });
});

describe('founding and joining', () => {
  // The emulator's own project is a demo- one, where anybody may found: these are accounts of a real project.
  const real = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@x.test`, aud: 'easycust' }).firestore();
  const found = (uid: string, role = 'owner', id = 'new', db = real(uid)) => {
    const b = writeBatch(db);
    b.set(doc(db, `orgs/${id}`), { ...org, ownerId: uid });
    b.set(doc(db, `orgs/${id}/members/${uid}`), { name: uid, email: `${uid}@x.test`, role });
    return b.commit();
  };
  test('only somebody let in may start a business, nobody may take one over', async () => {
    await assertFails(found('eve'));
    await assertFails(setDoc(doc(real('eve'), 'founders/eve'), {}));
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'founders/eve'), {}));
    await assertFails(getDoc(doc(real('sam'), 'founders/eve')));
    await assertSucceeds(getDoc(doc(real('eve'), 'founders/eve')));
    await assertSucceeds(found('eve'));
    await assertSucceeds(found('dev', 'owner', 'local', as('dev')));
    await assertFails(found('eve', 'owner', 'o'));
    await assertFails(setDoc(doc(as('eve'), 'orgs/o/members/eve'), { name: 'e', email: 'e', role: 'owner' }));
    await assertFails(setDoc(doc(as('eve'), 'orgs/o/members/eve'), { name: 'e', email: 'e', role: 'staff' }));
  });
  const join = (uid: string, email: string, role = 'staff', invite = 'i') => {
    const db = as(uid, email);
    const b = writeBatch(db);
    b.update(doc(db, `orgs/o/invites/${invite}`), { usedBy: uid });
    b.set(doc(db, `orgs/o/members/${uid}`), { name: uid, email, role, inviteId: invite });
    return b.commit();
  };
  test('an invitation works for its address, its role, once, and for two weeks', async () => {
    await assertFails(join('eve', 'eve@x.test'));
    await assertFails(join('nina', 'nina@x.test', 'owner'));
    await assertFails(join('nina', 'nina@x.test', 'staff', 'old'));
    await assertSucceeds(join('nina', 'Nina@x.test'));
    await assertFails(join('nina2', 'nina@x.test'));
  });
  test('an invitation cannot be joined on without using it up', async () => {
    await assertFails(setDoc(doc(as('nina'), 'orgs/o/members/nina'), { name: 'n', email: 'n', role: 'staff', inviteId: 'i' }));
  });
  test('only the owner changes roles, removes people, invites and edits settings', async () => {
    await assertFails(updateDoc(doc(as('sam'), 'orgs/o/members/sam'), { role: 'owner' }));
    await assertFails(updateDoc(doc(as('sam'), 'orgs/o/members/vic'), { role: 'staff' }));
    await assertFails(deleteDoc(doc(as('sam'), 'orgs/o/members/vic')));
    await assertFails(updateDoc(doc(as('sam'), 'orgs/o'), { name: 'Mine' }));
    await assertFails(updateDoc(doc(as('olga'), 'orgs/o'), { ownerId: 'sam' }));
    await assertSucceeds(updateDoc(doc(as('olga'), 'orgs/o'), { name: 'Shop 2' }));
    await assertSucceeds(updateDoc(doc(as('olga'), 'orgs/o/members/vic'), { role: 'staff' }));
    await assertSucceeds(updateDoc(doc(as('sam'), 'orgs/o/members/sam'), { name: 'Samuel' }));
    await assertSucceeds(deleteDoc(doc(as('olga'), 'orgs/o/members/vic')));
    await assertFails(deleteDoc(doc(as('olga'), 'orgs/o/members/olga')));
    const inv = { email: 'z@x.test', role: 'staff', orgName: 'Shop', usedBy: null, createdAt: serverTimestamp() };
    await assertFails(setDoc(doc(as('sam'), 'orgs/o/invites/z'), inv));
    await assertSucceeds(setDoc(doc(as('olga'), 'orgs/o/invites/z'), inv));
  });
});

describe('the enquiry form', () => {
  const lead = { name: 'Lee', email: 'l@x.test', phone: '', message: 'Hi', createdAt: serverTimestamp() };
  test('a visitor may leave one, and only a clean one', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'publicForms/o')));
    await assertSucceeds(setDoc(doc(anon(), 'orgs/o/leads/n'), lead));
    await assertFails(setDoc(doc(anon(), 'orgs/o/leads/l'), lead)); // over another
    await assertFails(setDoc(doc(anon(), 'orgs/o/leads/b'), { ...lead, admin: true }));
    await assertFails(setDoc(doc(anon(), 'orgs/o/leads/b'), { ...lead, email: '' }));
    await assertFails(setDoc(doc(anon(), 'orgs/o/leads/b'), { ...lead, message: 'x'.repeat(2001) }));
    await assertFails(getDoc(doc(anon(), 'orgs/o/leads/n')));
    await assertFails(setDoc(doc(as('sam'), 'publicForms/o'), { orgName: 'S', enabled: true, intro: '', thanks: '' }));
  });
  test('closed when switched off', async () => {
    await assertSucceeds(updateDoc(doc(as('olga'), 'publicForms/o'), { enabled: false }));
    await assertFails(setDoc(doc(anon(), 'orgs/o/leads/n'), lead));
  });
});
