# ShulLeague

A free, phone-friendly web app for the Kiddush Cup synagogue basketball league.
It shows scores, the schedule, standings, player stats and a page for every team, game and player, read straight from the league's Google Sheet.

## How to update the app's data

You never touch the code to update scores. Edit the Google Sheet:

1. Open the league data sheet in Google Sheets.
2. On the **Schedule** tab, type the two scores into `Team1Score` and `Team2Score` for the game.
3. That's it. Google refreshes the published copy within about 5 minutes, and the app shows the new
   result, updated standings included, the next time someone opens it.

Player stats go on the **Stats** tab, one row per player per game: game ID, date, team code, jersey, last name,
fouls, 3-pointers made, total points, 2-pointers made and free throws made. Fill in `FirstName` only when two
players in the league share a last name. Spell a name the same way every time, or the app counts it as two players.
The jersey number shown is the one a player wore most often, or the latest one if it's a tie.
`Q1` to `OT` can stay empty, because the scorebook doesn't record quarters reliably.

Other edits work the same way: change a time or court on the Schedule tab, a team name on the Teams tab,
or the season on the Settings tab. (The league name at the top is the logo, a picture in `logos/`.)

Rules for the sheet:

- Keep the column headings exactly as they are (`GameID, Date, Day, Time, Court, Team1, Team1Score, Team2, Team2Score, Stage`).
- Dates are written `2027-01-17`.
- Team columns use the team codes from the Teams tab (CSH, WO1, …).
- Only games with `Stage` = `Regular season` count toward the standings.
- Never put phone numbers or emails in a published tab. (As a safety net the app also ignores any column
  whose heading mentions phone, email, cell, mobile or contact.)

## Pages

| Page | What it shows |
| --- | --- |
| Home (tap the logo) | Latest scores, next games and the top 4 in the standings. If you pick a team, it leads with that team: next game, latest result and top scorers |
| Scores | Pick any date of the season to see that night's games. Opens on tonight's games, or the latest scores |
| Schedule | A table of games from the picked date on. Opens on the next game night. The menu jumps to one team's schedule |
| Standings | The table, worked out from the scores |
| Stats | League leaders in points, 3-pointers, free throws and fouls |
| Teams | Every team. Tap one for its page |
| Team page (tap a team's name) | Its scores, schedule and player stats |
| Game page (tap a score) | The final score and what each player scored |
| Player page (tap a player) | Season totals and each game |

Each page has its own link to share, e.g. `#scores/2026-12-20` or `#team/CSH` at the end of the site's address.

## What's in this folder

| File | What it does |
| --- | --- |
| `index.html` | The page itself: header and main menu |
| `style.css` | Colors and layout (phone first) |
| `config.js` | The published CSV links for each sheet tab, and the list of team logos |
| `logos/` | One logo per shul (`config.js` says which team uses which file), the Kiddush Cup logo (`kiddush-cup.svg`) and the cup icon (`icon.svg`, `icon-180.png`) |
| `js/data.js` | Downloads the tabs and turns CSV text into lists |
| `js/standings.js` | Calculates the standings and applies the tie-breakers |
| `js/leaders.js` | Adds up the Stats tab into season totals per player |
| `js/app.js` | Draws every page: Home, the five tabs, and the team, game and player pages |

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
