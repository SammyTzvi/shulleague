# ShulLeague

A free, phone-friendly web app for the Kiddush Cup synagogue basketball league.
It shows the schedule, results and standings, read straight from the league's Google Sheet.

## How to update the app's data

You never touch the code to update scores. Edit the Google Sheet:

1. Open the league data sheet in Google Sheets.
2. On the **Schedule** tab, type the two scores into `Team1Score` and `Team2Score` for the game.
3. That's it. Google refreshes the published copy within about 5 minutes, and the app shows the new
   result, updated standings included, the next time someone opens it.

Other edits work the same way: change a time or court on the Schedule tab, a team name on the Teams tab,
or the league name or season on the Settings tab.

Rules for the sheet:

- Keep the column headings exactly as they are (`GameID, Date, Day, Time, Court, Team1, Team1Score, Team2, Team2Score, Stage`).
- Dates are written `2027-01-17`.
- Team columns use the team codes from the Teams tab (CSH, WO1, …).
- Only games with `Stage` = `Regular season` count toward the standings.
- Never put phone numbers or emails in a published tab. (As a safety net the app also ignores any column
  whose heading mentions phone, email, cell, mobile or contact.)

## What's in this folder

| File | What it does |
| --- | --- |
| `index.html` | The page itself: header, team picker, tab bar |
| `style.css` | Colors and layout (phone first) |
| `config.js` | The published CSV links for each sheet tab |
| `js/data.js` | Downloads the tabs and turns CSV text into lists |
| `js/standings.js` | Calculates the standings and applies the tie-breakers |
| `js/app.js` | Draws the Schedule, Results and Standings pages |

## Standings rules

1. Winning percentage (a tie counts as half a win).
2. Tied teams: record in games between the tied teams (head-to-head for two, record against the group for more).
   Only used once every tied team has played at least one of the others.
3. Still tied: fewest points against.
4. If a rule splits a tie into smaller ties, the rules start again for each smaller group.

## Hosting

The site is hosted for free on GitHub Pages. Every change pushed to the `main` branch goes live in a minute or two.

## Updating the look or code
Phones keep a saved copy of the CSS and JS files for a few minutes. Whenever you change
`style.css` or any `.js` file, bump the `?v=` number on its line in `index.html`
(e.g. `?v=2` to `?v=3`) so everyone gets the new version together.
