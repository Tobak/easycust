# Easycust admin

Manages the accounts of Easycust: list, create, disable, delete, reset a password, log in as somebody.
It runs on this computer only, at http://localhost:4700, and only gostantin@msn.com can sign in to it.

## The first time

1. `npm install`
2. In the [Firebase console](https://console.firebase.google.com/project/_/settings/serviceaccounts/adminsdk) press
   *Generate new private key*, and save the file as `.easycust\service-account.json` in your Windows user folder
   (`C:\Users\<you>\.easycust\service-account.json`).

That file can do anything to the project, whatever the security rules say. Never share it, and never put it in this
folder: XAMPP may serve everything under `htdocs`. If it leaks, delete the key in the Google Cloud console.

## Every time

    npm start

If the administrator has no Easycust account yet, the page asks for a password and creates it.

`npm run local` works on the local emulators instead. `npm test` uses emulators of its own.

## Good to know

- *Log in as* opens the live app, which shows a notice for as long as it lasts. Changes are real, in the user's name.
- Deleting an owner keeps their business unless the box is ticked. Neither can be undone.
- Each time the list is loaded it reads one document per business, member and allowed founder, out of the free
  50,000 a day.
