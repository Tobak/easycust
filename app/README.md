# Easycust

A CRM for small businesses that runs on Firebase's free (Spark) plan: contacts, timeline, tasks,
calendar, deals, quotes and invoices, an enquiry form, and teams with roles.

Next.js exported as static files (`app/`), Firebase Auth, Firestore and Hosting (`../firebase/`).
There is no server: `../firebase/firestore.rules` is what protects the data.

## Run it here

    cd ../firebase && npm start      # emulators, needs Java
    cd ../app && npm run dev         # http://localhost:3000

Without `.env.local` the app uses the emulators (project `demo-easycust`). There, anybody can
create an account on the sign-in page.

    npm run seed                     # made-up Greek customers for the first local account
    npm run seed -- --remove         # takes them out again

## Tests

    npm test                         # calendar layout, CSV, money, dates
    npm run test:rules               # security rules, on the running Firestore emulator
                                     # (its own project id, so local data is left alone)

## The guide

`/howto` explains the app to its users, with screenshots. Its text is in `src/lib/howto.ts`.

    npm run howto                    # takes every picture again, in both languages
    npm run howto -- calendar        # only this topic

`.claude/skills/update-how-to/SKILL.md` tells Claude Code to keep it up to date with every change.

## Languages

Greek is the default; the switch at the top right changes to English and is remembered on that device.
Texts are written in English in the code, as `t('Save changes')`, and translated in `src/lib/el.ts`.
A text missing there does not compile. Every page calls `useLang()` so that it follows the switch.

## Put it online

1. In the Firebase console create a project, a web app, and a Firestore database (Standard edition). Under
   Authentication turn on Email/Password.
2. Copy `.env.example` to `.env.production.local` and fill it in (builds read it; `npm run dev` stays on the emulators). Put the project id in `../firebase/.firebaserc` too.
3. `npm run deploy`. It builds, copies the site to `../firebase/public`, and sends rules, indexes and site.
   Storage is left out on purpose: it needs the paid plan.

Online, visitors cannot create accounts: the sign-in page only signs in, and colleagues get theirs through an invitation
link. To let in a new business owner, in the Firebase console add a user under Authentication, then in Firestore
add an empty document to the collection `founders` with that user's UID as its id. They sign in and name the business.

Before sharing the enquiry form, set `NEXT_PUBLIC_RECAPTCHA_KEY` and enforce App Check for Firestore in the
console: without it, a script could use up the day's free writes.

## How it stays inside the free plan

`src/lib/store.ts`. Each device keeps a full copy of its business's records and asks only for what changed
since (`updatedAt`). So every write must stamp `updatedAt`, and deleting leaves an empty tombstone; the rules
insist on both. Search, filters, totals and the calendar work on the copy, offline too.

The quotas (50K reads, 20K writes a day) are shared by every business in the project.
