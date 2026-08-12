# UI kit — cincydc.org (marketing site)

The chapter's public website: the only CincyDC surface that exists today. Built entirely from this design system's primitives; nothing is re-implemented locally.

## Screens
- **HomeScreen.jsx** — grid-plate hero with the Terminal device, next-meetup Card, "three things" grid, archive list.
- **EventsScreen.jsx** — Tabs (Upcoming / CTF / Call for talks), search Input, archive Switch, event Cards with RSVP.
- **JoinScreen.jsx** — sign-up form (Field/Input/Select/Radio/Checkbox/Textarea), conditional under-18 notice, chapter stats Terminal.
- **SiteChrome.jsx** — sticky blurred NavBar, Footer, Section header helper.

## Interactive
Nav switches routes; RSVP opens the Dialog and fires a Toast; the join form's submit button unlocks only after the code-of-conduct Checkbox; the role radio reveals the under-18 notice.

## Notes
No product screenshots or code were provided — the site's structure follows what a DC-group chapter site needs (meetups, CTF, join, code of conduct). Content is placeholder-but-plausible; venue, dates and counts are invented and should be replaced.
