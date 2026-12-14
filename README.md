# On Purpose website

Serve the repository root with `python3 -m http.server --bind 127.0.0.1` to preview both pages. The homepage reads the hourly GitHub Actions snapshots in `data/` for events, studies and Instagram. Feed credentials stay in Actions.

Tag a caption with `#flyer`, `#announcement` or `#noheader` to keep it in the Instagram gallery but out of the two opening photos. The campfire background is stored separately in `images/design/` so feed rotation cannot remove it.

The calendar uses registration links first, then an event website, then Google Calendar. Long descriptions expand with Read more. The weekly Sabbath School invitation is independent of the calendar. The active study uses the date in Calhoun.

Both pages share `style.css` and the ridge illustration. Keep their footer links in sync.

## Sync troubleshooting

Each feed syncs independently. If one fails, GitHub Actions still commits
successful updates and keeps the failed feed's previous snapshot. The run
remains marked as failed so connection problems stay visible.

An Instagram HTTP 401 or 403 means the feed endpoint rejected authorization.
Reconnect or renew Instagram authorization with the feed provider. If that
produces a new feed URL, update `API_INSTA_URL` under GitHub repository Settings
→ Secrets and variables → Actions. Rerun **Sync Data** using **Run workflow**
to verify the connection. Do not commit tokens or private feed URLs to this repo.

## Quarterly Sabbath School studies

Edit the [published study Sheet](https://docs.google.com/spreadsheets/d/e/2PACX-1vR1SEVnzQVH01qT8E3yKlHLagS7gePJO1ve6qRfERps2G4T7JdC6jpu6Hr51j8dR3Qoh1c0AWGaOwZ4/pubhtml).
Use one row per study with these headers:

`quarter, year, start_date, end_date, title, description, material_url`

Dates accept `YYYY-MM-DD` or `M/D/YYYY`. Both dates are inclusive. Title and
dates are required; the material link and description are optional. Enter
future studies in advance and leave automatic republishing enabled in Google
Sheets. A description-only row continues the preceding valid study, although
keeping the description in one cell is easiest.

The hourly GitHub Action fetches the published CSV and commits
`data/studies.json` automatically. No new secrets or manual code edits are
needed. The homepage selects the active study in the `America/New_York`
timezone. When date ranges overlap, the study with the latest start date wins.
No current study means only the normal weekly Sabbath School invitation shows.
Failed fetches or an entirely invalid set of studies preserve the last
successful snapshot. A valid empty Sheet clears the study list.

The calendar subscription points to the same public calendar identified by
the existing event feed. Event registration and calendar-event actions remain
independent of this subscription link.
The subscription button opens the public iCal feed using `webcal` so a
registered calendar app can handle subscribing. The device/browser controls
which app opens and whether a chooser is shown. Google Calendar on the web
does not universally handle this protocol; it can subscribe to the HTTPS feed
through its "From URL" option. The website does not force an app chooser.
