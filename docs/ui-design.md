# UI design

The design direction for the Customer Portal (`frontend/customer`) and the Admin App
(`frontend/admin`). Both apps share one set of tokens, so a ticket looks like the same thing
to the customer who sends it and the support team who works on it.

## Who it is for

- **Customers** are office managers and IT people at small and mid-sized businesses whose
  cloud server, Tally on Cloud or mail account has a problem. They are often in a hurry and
  sometimes on a phone. The form has one job: collect a complete, useful request the first
  time, then tell them clearly what happens next.
- **The support team** at CompWeb Solutions works through tickets all day on a desktop, and
  checks them on a phone when away from the desk. The Admin App has to be calm, dense
  enough to scan, and fast.

## The idea

The product is built around a **ticket**, so the ticket is the one memorable element. When a
customer submits the form, they get a ticket stub: a card with a perforated tear line and
the ticket number set large in the display face, with a Copy button next to it. The admin
ticket header uses the same number treatment. Everything around it stays quiet: one brand
colour, flat surfaces, plain copy.

## Colour

| Token | Light | Dark | Use | Why |
| --- | --- | --- | --- | --- |
| Aubergine | `#491e72` | `#c9a7ef` | Primary actions, links, the hero band, the admin sidebar | CompWeb's brand purple. In dark mode a light tint keeps 8:1+ on dark surfaces. |
| Aubergine deep | `#36155a` | `#dcc6f5` | Hover and pressed states | Darker on light, lighter on dark, so hover always moves away from the background. |
| Lilac surface | `#f6f4f9` | `#15121b` | Page background | A cool, faintly purple grey that ties to the brand without a gradient wash. |
| Paper | `#ffffff` | `#1e1926` | Cards, inputs, dialogs | Plain white keeps form fields obviously fillable. |
| Ink | `#1d1a24` | `#ece8f2` | Body text, headings | 17:1 on white, 14:1 on dark paper. |
| Muted ink | `#5c5668` | `#aca4b8` | Hints, metadata, secondary text | 7:1 on white and 7:1 on dark paper, comfortably past AA for small text. |
| Line | `#e3dfe9` | `#302a3a` | Dividers, card borders | Structure without visual noise. |
| Field border | `#8e8799` | `#7a7286` | Input outlines, the drop zone | 3.4:1 against paper, which WCAG 1.4.11 asks of form-control boundaries. |
| Success | `#1b7a4a` | `#6fd3a0` | Completed sections, the success check, Resolved status | Green that passes AA as text (5.3:1). |
| Error | `#b3261e` | `#ffb4ab` | Field errors, delete actions | 6.5:1 on white. |

Status colours in the Admin App (Open, In progress, Resolved, Closed) keep the tones in
`utils/labels.ts`: blue, amber, green and grey, with a lighter set for dark mode. Each chip pairs its
colour with a text label, so colour is never the only signal.

## Type

- **Bricolage Grotesque** (variable, self-hosted from `@fontsource-variable/bricolage-grotesque`)
  for page titles, section headings and the ticket number. It has a slightly condensed,
  hand-cut grotesque look that gives the portal a voice without hurting legibility.
- **Inter** (variable, from `@fontsource-variable/inter`) for everything else: labels, body,
  tables, buttons. It was built for screens, has tabular figures for ticket numbers, counts
  and dates, and stays readable at 13px in a dense data grid.

Both load from `'self'`, so the Content Security Policy in both `nginx.conf` files is
unchanged. Inter has a fallback face with metric overrides (`size-adjust`,
`ascent-override`) on Arial, so text does not jump when the real font arrives.

Type scale, major third (1.25) on a 16px base:

| Role | Size / line height | Face, weight |
| --- | --- | --- |
| Hero title | `clamp(2rem, 1.4rem + 2.4vw, 2.75rem)` / 1.1 | Bricolage 700, -0.02em |
| Page title (h1) | 1.75rem / 1.2 | Bricolage 650, -0.015em |
| Section title (h2) | 1.25rem / 1.3 | Bricolage 600 |
| Card title (h3) | 1rem / 1.4 | Inter 600 |
| Body | 1rem / 1.6 | Inter 400 |
| Small | 0.875rem / 1.5 | Inter 400 |
| Caption | 0.8125rem / 1.45 | Inter 500 |
| Ticket number | `clamp(1.75rem, 1.3rem + 2vw, 2.5rem)` | Bricolage 700, tabular figures |

Sentence case everywhere, including buttons and table headers. No all-caps labels.

## Spacing and layout

- 4px base unit; MUI's `spacing(1)` is 8px and half steps are allowed. Inside a card:
  24px (phone 20px). Between cards: 24px. Between page sections: 40 to 64px.
- Text columns stay under 75 characters. The form card is 720px wide at most.
- **Customer, desktop (1024px and up):** a 2-column layout. The left rail (280px) shows the
  three form sections as a progress list that sticks while you scroll, plus how to reach
  the support team by phone or email. The form sits on the right.
- **Customer, phone:** one column. The progress list becomes a thin meter in the action
  bar, which sticks to the bottom of the screen, so Submit is always one tap away.
- **Admin, desktop:** a 264px aubergine sidebar with the logo, navigation, theme toggle and
  user menu. Content is up to 1280px wide.
- **Admin, tablet and phone:** a top bar with a menu button that opens the same navigation
  in a drawer. Below 600px the ticket table becomes a list of cards.

```
Customer, desktop                          Customer, phone
+-----------------------------------+      +----------------+
| logo  Cloud Support               |      | logo           |
|###################################|      |################|
|#  Request cloud support          #|      |# Request cloud#|
|#  You get a ticket number ...    #|      |# support      #|
|###################################|      |################|
| 1 Your details  ok  | [ form    ] |      | [ form card  ] |
| 2 Cloud account     | [ card    ] |      |                |
| 3 Request           | [         ] |      |                |
| Need it faster?     | [ Submit  ] |      |================|
| 022 4022 3811       |             |      | 1 of 3  Submit |  <- sticky
+-----------------------------------+      +----------------+
```

## Radius and elevation

- Radius follows hierarchy rather than one value everywhere: 6px for inputs and buttons,
  12px for cards and dialogs, fully round for chips and avatars.
- Surfaces are flat and separated by a 1px line. Only two things are lifted: the customer
  form card, which overlaps the hero band (a soft purple-tinted shadow), and menus and
  dialogs (MUI's default elevation). Flat surfaces keep the dense admin screens calm.

## Motion

- State changes (hover, focus, the usage bar filling, chips appearing) take 150ms, ease-out.
- One orchestrated moment: on success, the ticket stub slides up and the check mark draws
  itself (about 500ms in total).
- Two quiet loops show the product working: on the customer hero a small card moves a
  request from Open to In progress to Resolved (CSS only, 9s), and on the admin dashboard
  the stat numbers count up and a pulsing dot marks the 10 second refresh.
- `prefers-reduced-motion: reduce` turns transitions, the loops and the success animation
  off; the hero card then rests on Resolved and the numbers appear at once.
- Loading states use fixed-size skeletons that match the final layout, so nothing shifts
  when data arrives.

## Components

- **Buttons:** one filled primary action per view. Secondary actions are outlined, quiet
  ones are text. Labels say what happens ("Submit request", "Send reply", "Delete ticket").
  Touch targets are at least 44px tall on phones.
- **Fields:** MUI outlined fields with visible labels, never placeholder-only. Errors show
  on blur and clear as soon as the value is fixed. Required fields are marked with `*`.
- **Focus:** a 2px aubergine (dark mode: lilac) outline with a 2px offset on every
  interactive element. It is never removed.
- **Alerts:** a title that says what happened and a line that says what to do. Network and
  server errors offer "Try again" and keep everything already typed.
- **Empty states:** a short sentence and the action that fills the space.
- **Dialogs:** title as a question or action ("Delete CW-20261210-0007?"), destructive
  buttons in the error colour, Cancel always first.

## Accessibility

- WCAG 2.2 AA: every text colour pairing above is checked, and axe runs on every page in
  unit tests (jsdom) and in a real browser (`frontend/screenshots`).
- Landmarks: one `header`, `nav` and `main` per page, plus a skip link. Headings go
  h1 > h2 > h3 without gaps.
- On a failed submit, focus moves to the first invalid field and a live region reads out
  how many fields need attention.
- Light and dark mode in both apps follow the system setting until the user picks one.
  The choice is saved in `localStorage` (MUI's `mui-mode` key), and the apps still work
  when storage is blocked.

## Screenshots

Taken with `frontend/screenshots` (Playwright) at 390x844, 768x1024 and 1440x900.
Every page was captured in light and dark mode, and axe ran on each one in Chromium with no
violations.

| Page | Phone | Tablet | Desktop |
| --- | --- | --- | --- |
| Customer form | [light](screenshots/customer-form-phone-light.png), [dark](screenshots/customer-form-phone-dark.png) | [light](screenshots/customer-form-tablet-light.png), [dark](screenshots/customer-form-tablet-dark.png) | [light](screenshots/customer-form-desktop-light.png), [dark](screenshots/customer-form-desktop-dark.png) |
| Customer form, filled in | [light](screenshots/customer-form-filled-phone-light.png), [dark](screenshots/customer-form-filled-phone-dark.png) | [light](screenshots/customer-form-filled-tablet-light.png), [dark](screenshots/customer-form-filled-tablet-dark.png) | [light](screenshots/customer-form-filled-desktop-light.png), [dark](screenshots/customer-form-filled-desktop-dark.png) |
| Customer form, errors | [light](screenshots/customer-errors-phone-light.png), [dark](screenshots/customer-errors-phone-dark.png) | [light](screenshots/customer-errors-tablet-light.png), [dark](screenshots/customer-errors-tablet-dark.png) | [light](screenshots/customer-errors-desktop-light.png), [dark](screenshots/customer-errors-desktop-dark.png) |
| Support assistant | [light](screenshots/customer-assistant-phone-light.png), [dark](screenshots/customer-assistant-phone-dark.png) | [light](screenshots/customer-assistant-tablet-light.png), [dark](screenshots/customer-assistant-tablet-dark.png) | [light](screenshots/customer-assistant-desktop-light.png), [dark](screenshots/customer-assistant-desktop-dark.png) |
| Customer success | [light](screenshots/customer-success-phone-light.png), [dark](screenshots/customer-success-phone-dark.png) | [light](screenshots/customer-success-tablet-light.png), [dark](screenshots/customer-success-tablet-dark.png) | [light](screenshots/customer-success-desktop-light.png), [dark](screenshots/customer-success-desktop-dark.png) |
| Customer status page | [light](screenshots/customer-status-phone-light.png), [dark](screenshots/customer-status-phone-dark.png) | [light](screenshots/customer-status-tablet-light.png), [dark](screenshots/customer-status-tablet-dark.png) | [light](screenshots/customer-status-desktop-light.png), [dark](screenshots/customer-status-desktop-dark.png) |
| Admin login | [light](screenshots/admin-login-phone-light.png), [dark](screenshots/admin-login-phone-dark.png) | [light](screenshots/admin-login-tablet-light.png), [dark](screenshots/admin-login-tablet-dark.png) | [light](screenshots/admin-login-desktop-light.png), [dark](screenshots/admin-login-desktop-dark.png) |
| Admin dashboard | [light](screenshots/admin-dashboard-phone-light.png), [dark](screenshots/admin-dashboard-phone-dark.png) | [light](screenshots/admin-dashboard-tablet-light.png), [dark](screenshots/admin-dashboard-tablet-dark.png) | [light](screenshots/admin-dashboard-desktop-light.png), [dark](screenshots/admin-dashboard-desktop-dark.png) |
| Admin tickets | [light](screenshots/admin-tickets-phone-light.png), [dark](screenshots/admin-tickets-phone-dark.png) | [light](screenshots/admin-tickets-tablet-light.png), [dark](screenshots/admin-tickets-tablet-dark.png) | [light](screenshots/admin-tickets-desktop-light.png), [dark](screenshots/admin-tickets-desktop-dark.png) |
| Admin ticket detail | [light](screenshots/admin-ticket-detail-phone-light.png), [dark](screenshots/admin-ticket-detail-phone-dark.png) | [light](screenshots/admin-ticket-detail-tablet-light.png), [dark](screenshots/admin-ticket-detail-tablet-dark.png) | [light](screenshots/admin-ticket-detail-desktop-light.png), [dark](screenshots/admin-ticket-detail-desktop-dark.png) |
| Admin team | [light](screenshots/admin-team-phone-light.png), [dark](screenshots/admin-team-phone-dark.png) | [light](screenshots/admin-team-tablet-light.png), [dark](screenshots/admin-team-tablet-dark.png) | [light](screenshots/admin-team-desktop-light.png), [dark](screenshots/admin-team-desktop-dark.png) |
| Admin account | [light](screenshots/admin-account-phone-light.png), [dark](screenshots/admin-account-phone-dark.png) | [light](screenshots/admin-account-tablet-light.png), [dark](screenshots/admin-account-tablet-dark.png) | [light](screenshots/admin-account-desktop-light.png), [dark](screenshots/admin-account-desktop-dark.png) |
| Admin page not found | [light](screenshots/admin-not-found-phone-light.png), [dark](screenshots/admin-not-found-phone-dark.png) | [light](screenshots/admin-not-found-tablet-light.png), [dark](screenshots/admin-not-found-tablet-dark.png) | [light](screenshots/admin-not-found-desktop-light.png), [dark](screenshots/admin-not-found-desktop-dark.png) |

The screens before the redesign are in [`screenshots/before`](screenshots/before).

## Images and charts

- One photo, used in the customer hero (from 900px up) and on the admin login: "Rear of rack
  at NERSC data center – closeup" by NERSC, from Wikimedia Commons, public domain (CC0). It
  is self-hosted as a WebP with an aubergine duotone, and set as a CSS background inside a
  media query, so phones never download it.
- The dashboard's status breakdown is a plain stacked bar with a legend, built with CSS. A
  chart library would have added more to the bundle than the whole redesign.
