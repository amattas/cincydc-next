# CincyDC — DC513

Chapter site and members area for CincyDC, Cincinnati's DEF CON group.
Public pages (home, schedule, code of conduct, FAQ, join) plus a members
area with verified profiles, board elections, and meeting minutes.

## Stack

- **Frontend:** Vite + React 19 + TypeScript SPA, React Router. Design
  system lives in `src/ds/` (synced from the CincyDC Design System
  Claude project — see `src/ds/README.md` for voice/visual rules).
- **Backend:** Firebase — Auth (email/password + GitHub), Firestore,
  Cloud Functions (2nd gen, `functions/`), Storage (minutes PDFs).
- **Packaging:** multi-stage Docker build → nginx serving the SPA.

## Access model

| Level         | How you get it                                                | What it grants                                            |
| ------------- | ------------------------------------------------------------- | --------------------------------------------------------- |
| Public        | —                                                             | Home, schedule, CoC, FAQ, join                            |
| Member        | Register + profile, then board approval (`role=member` claim) | Profile, elections (vote + history), meeting minutes      |
| Admin / board | `scripts/grant-admin.mjs` (service account, off-app)          | Member approval queue, election/minutes/events management |

Members' handles are the only field ever shown to other members. Legal
name, address, and phone are collected solely to verify real people for
nonprofit board elections; they are visible to the board only.

Each vote is stored against the voter's account at
`elections/{id}/votes/{uid}` — the document key is what makes a second
vote impossible. The app only ever surfaces tallies: a member can read
back their own vote, and no client path (admins included) can read
another member's vote or list votes at all. Results come solely from the
tally published on the election document at close. All voting goes
through the `castVote` Cloud Function; votes and results are never
client-writable.

## Development

```sh
npm install
npm run dev            # public site works with zero env config
```

For the members area, copy `env.example` to `.env.local` and fill in the
Firebase web config, or run against the emulators:

```sh
cp env.example .env.local   # set VITE_USE_EMULATORS=true
./node_modules/.bin/firebase emulators:start
npm run dev
```

## Tests

```sh
npm test               # unit + component tests (no emulator needed)
npm run test:rules     # Firestore/Storage rules matrix (starts emulators; needs Java)
npm run functions:build
npm run lint
```

The 77 rules tests auto-skip when no emulator is running and execute
under `test:rules`.

## Deploy

1. **Firebase project (one-time):** create the project, enable Auth
   providers (Email/Password with email verification, GitHub), Firestore,
   Storage, and attach a billing account (Functions requires the Blaze
   plan; expected cost at chapter scale is ~$0). Update `.firebaserc`.
2. **Backend:** `./node_modules/.bin/firebase deploy --only functions,firestore:rules,firestore:indexes,storage`
3. **Frontend container:**
   ```sh
   docker compose up -d --build   # reads VITE_FIREBASE_* from the environment
   ```
   The web config is public client config, not a secret.
4. **First admin:** `node scripts/grant-admin.mjs --email you@example.org --yes`
   with `GOOGLE_APPLICATION_CREDENTIALS` pointing at a service-account key.
   Admins are granted and removed only via this script, never in-app.

## Repo map

```
src/ds/          design system (tokens, components, ui-kit reference) — do not hand-edit
src/pages/       routes (public + members + admin)
src/components/  site chrome, guards, shared UI
src/lib/         firebase client, typed services, data model
src/content/     code of conduct + FAQ markdown
functions/       Cloud Functions (callables + scheduler)
tests/           backend unit tests + emulator-gated rules matrix
scripts/         grant-admin.mjs (off-app admin bootstrap)
```
