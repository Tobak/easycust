---
name: update-how-to
description: Keeps the in-app guide (/howto) and its screenshots in step with the app. Use at the end of EVERY change to what users can see or do in Easycust - a page, button, dialog, field, label, step, rule, role or limit added, changed, moved or removed - before calling the work finished. Also when asked to update the how-to, guide, help, οδηγίες or screenshots.
---

# Update the how-to

The guide at `/howto` tells customers how to use the app, in Greek and English, with numbered screenshots.
A change that users can notice is not finished until the guide matches it.

Skip it only when nothing changes for a user: a refactor, a test, a build script, a fix that makes the app do
what the guide already says. If you skip, say so in one line.

## Where things are

| What | Where |
|---|---|
| Text of each topic, Greek and English | `src/lib/howto.ts` |
| What each picture shows and where its numbers go | `scripts/howto-shots.mjs` |
| The pictures, made by the script and never by hand | `public/howto/el/*.webp`, `public/howto/en/*.webp` |
| Customers shown in the pictures | `scripts/seed.mjs` |
| The page itself | `src/app/(app)/howto/page.tsx` |

## Steps

1. **Find the topics affected.** Search `src/lib/howto.ts` for the page (`pages:`) and for the labels you changed.
   Look beyond the page itself: a changed menu or header is in every picture.
2. **Change the text.** In both languages.
   - One step, one action, in the order people do them. Say what happens, not how it is built.
   - Write a button or field as `[[Its key in el.ts]]`, never as plain text. It then follows the label by itself.
     In Greek, check that the sentence still reads well with the label in it.
   - Mention what surprises people: a limit, something that cannot be undone, something that needs a connection.
   - A new page needs a topic, or a place in an existing one's `pages`. A removed feature takes its steps with it.
3. **Change the picture's recipe** if steps or the page changed: `marks` has exactly one entry per step, in the same
   order, `null` where there is nothing to point at. Find things with `L('key')`, so that both languages work. If a
   feature needs data to be worth showing, add it to `scripts/seed.mjs`.
4. **Take the pictures again**, only those affected:

       npm run howto -- calendar deals

   With no names it takes all of them. It uses its own emulators and demo data, and ends with a normal build.
5. **Look at every new picture**, in both languages, with the Read tool: each number sits on the thing its step
   describes, nothing is covered or cut off, no error message or half-loaded page. Take it again if not.
6. **Check:** `npm run typecheck` and `npm test`. The tests fail if a page has no topic, a label does not exist, or
   a picture is missing or left over. They cannot tell whether the text is *true*: read the steps against the app.
7. **Report** which topics changed, or that none needed to.

## When it goes wrong

- *Step N is not in the picture*: scroll to it in `go`, or use `null`.
- *Port taken*: an earlier run was cut short and left its emulator behind. The ports are in `../firebase/howto.json`.
  Stop the process only if its command line shows those ports; others are the user's own emulators.
- Interrupted half-way: run `npm run build`. `out/` may hold a site made for the picture emulators.
- Never put real customers, real accounts or a real Firebase project in a picture.
