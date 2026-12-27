// app.js: draws every page: Home, Scores, Schedule, Standings, Stats, Teams, and one page per team, game and player.

const CACHE_KEY = "shulleague-data";    // last downloaded sheet, so the app opens instantly
const MY_TEAM_KEY = "shulleague-my-team"; // "my team", saved on this phone only

let league = null;                                   // {teams, games, settings, stats}
let myTeam = localStorage.getItem(MY_TEAM_KEY) || "";
let leaderStat = "pts";                              // which list the Stats page shows
let showAllLeaders = false;                          // Stats shows the top 20 unless asked
let lastPage = "";                                   // scores count up only when the page changes

// Colors handed out to teams in the order they appear on the Teams tab.
// A "Color" column on the Teams tab overrides these.
const PALETTE = ["#2563eb", "#dc2626", "#16a34a", "#9333ea", "#ea580c", "#0891b2",
                 "#db2777", "#ca8a04", "#4f46e5", "#059669", "#b91c1c", "#0d9488"];

// ---------- Small helpers ----------

const $ = sel => document.querySelector(sel);

// Escapes text from the sheet before putting it on the page.
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function team(code) {
  return league.teams.find(t => t.code === code);
}

function teamName(code) {
  const t = team(code);
  return t ? t.name : code; // playoff slots like "Seed 5" show as written
}

function teamColor(code) {
  const i = league.teams.findIndex(t => t.code === code);
  if (i < 0) return "#3a4660";
  const own = league.teams[i].color;
  return /^#[0-9a-f]{3,8}$/i.test(own) ? own : PALETTE[i % PALETTE.length];
}

// Wraps some HTML in a link to that team's page. Playoff slots like "Seed 5" have no page.
function teamLink(code, cls, html, attrs) {
  return team(code)
    ? `<a class="${cls}" href="#team/${encodeURIComponent(code)}" ${attrs || ""}>${html}</a>`
    : `<span class="${cls}">${html}</span>`;
}

// The address of a player's page.
function playerHref(p) {
  return "#player/" + encodeURIComponent(p.key);
}

// The team's logo from config.js. Without one, a colored circle with the team code.
// Playoff placeholders get a dashed outline.
function badge(code, size) {
  const logo = window.SHULLEAGUE_CONFIG.logos[code];
  if (logo) {
    const number = code.match(/\d+$/); // ST2 -> 2
    return `<span class="logo ${size || ""}"><img src="${logo}" alt="">${number ? `<i>${number[0]}</i>` : ""}</span>`;
  }
  const t = team(code);
  const label = t ? t.code : code.replace(/^Seed /, "#").replace(/^Winner /, "W");
  return `<span class="badge ${size || ""}${t ? "" : " tbd"}" style="--c:${teamColor(code)}">${esc(label)}</span>`;
}

function niceDate(d) {
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

// "Sunday, January 3, 2027", with the round first in the playoffs.
function gameDayHeading(g) {
  return (g.stage === "Regular season" ? "" : g.stage + " · ")
    + g.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

// A white rounded box with a heading. link ({href, text}) and id are optional.
function panel(title, body, link, id) {
  return `<section class="panel"${id ? ` id="${id}"` : ""}><h2>${title}${link ? `<a href="${link.href}">${esc(link.text)}</a>` : ""}</h2>${body}</section>`;
}

function today() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function involves(game, code) {
  return game.team1 === code || game.team2 === code;
}

// A team's regular-season record, e.g. "2-0". Give a date to get the record through that night.
function record(code, through) {
  let w = 0, l = 0, t = 0;
  league.games.forEach(g => {
    if (!g.played || g.stage !== "Regular season" || !involves(g, code) || (through && g.date > through)) return;
    const mine = g.team1 === code ? g.score1 : g.score2;
    const theirs = g.team1 === code ? g.score2 : g.score1;
    if (mine > theirs) w++; else if (mine < theirs) l++; else t++;
  });
  return t ? `${w}-${l}-${t}` : `${w}-${l}`;
}

// Last 5 results for a team, oldest first, e.g. ["W", "W", "L"].
function form(code) {
  return league.games
    .filter(g => g.played && g.stage === "Regular season" && involves(g, code))
    .slice(-5)
    .map(g => {
      const mine = g.team1 === code ? g.score1 : g.score2;
      const theirs = g.team1 === code ? g.score2 : g.score1;
      return mine > theirs ? "W" : mine < theirs ? "L" : "T";
    });
}

// ---------- One game ----------

// Each team links to its page. A finished game has a button to its box score.
function gameCard(g) {
  const mine = myTeam && involves(g, myTeam) ? " mine" : "";
  const line = (code, points, won) => `
    <div class="team-line${won ? " winner" : ""}">
      ${teamLink(code, "who", `${badge(code)}<span><span class="nm">${esc(teamName(code))}</span>${
        team(code) ? `<small>(${record(code, g.played ? g.date : null)})</small>` : ""}</span>`)}
      ${g.played ? `<span class="score" data-count="${points}">${points}</span>` : ""}
    </div>`;
  const status = g.played ? "<b>Final</b>"
    : g.date < today() ? "<b>No score yet</b>"
    : `<b>${esc(g.time)}</b> - ${esc(g.court)}`;
  return `
    <div class="card${g.played ? " played" : ""}${mine}">
      <div class="status">${status}</div>
      <div class="teams">${line(g.team1, g.score1, g.score1 > g.score2)}${line(g.team2, g.score2, g.score2 > g.score1)}</div>
      ${g.played ? `<a class="pill" href="#game/${encodeURIComponent(g.id)}">Box score</a>` : ""}
    </div>`;
}

// ---------- "My team" ----------

// Saves the team on this phone ("" clears it) and redraws the page.
function setMyTeam(code) {
  myTeam = code;
  if (code) localStorage.setItem(MY_TEAM_KEY, code);
  else localStorage.removeItem(MY_TEAM_KEY);
  render();
}

// All teams by name, with my team first.
function teamsMineFirst() {
  return league.teams.slice().sort((a, b) =>
    (b.code === myTeam) - (a.code === myTeam) || a.name.localeCompare(b.name));
}

// A menu of all teams. firstOptions is the HTML for the entries above the teams.
function teamMenu(id, label, firstOptions) {
  const teams = league.teams.slice().sort((a, b) => a.name.localeCompare(b.name));
  return `<select id="${id}" class="pick-team" aria-label="${label}">
    ${firstOptions}${teams.map(t => `<option value="${esc(t.code)}">${esc(t.name)}</option>`).join("")}
  </select>`;
}

// ---------- Home page: leads with my team if one is picked, then the league ----------

function renderHome() {
  const mine = team(myTeam);
  $("#app").innerHTML = (mine ? myTeamPanels(mine.code) : `
    <section class="panel follow">
      <div><h2>Follow your team</h2><p>Pick it once and this page will lead with it.</p></div>
      ${teamMenu("home-team", "Pick your team", '<option value="">Pick a team</option>')}
    </section>`) + leaguePanels(mine);

  $("#home-team").addEventListener("change", e => {
    setMyTeam(e.target.value === "none" ? "" : e.target.value);
    window.scrollTo(0, 0);
  });
}

// My team's place, next game, latest result and top scorers.
function myTeamPanels(code) {
  const games = league.games.filter(g => involves(g, code));
  const next = games.find(isUpcoming);
  const last = games.filter(g => g.played).pop();
  const place = calculateStandings(league.teams, league.games).find(r => r.code === code);
  const top = calculatePlayers(league.stats).filter(p => p.team === code && p.pts > 0)
    .sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name)).slice(0, 3);
  const teamPage = "#team/" + encodeURIComponent(code);

  return `<div class="my-team">
    <section class="panel page-top">
      <div class="my-head"><span>★ My team</span>
        ${teamMenu("home-team", "Change my team", '<option value="">Change</option><option value="none">No team (whole league)</option>')}</div>
      <a class="who" href="${teamPage}">${badge(code, "lg")}<div>
        <h2>${esc(teamName(code))}</h2>
        <p>${place.gp ? `${record(code)} · #${place.seed} in the standings` : "No games played yet"}</p>
      </div></a>
    </section>
    ${next ? panel(`Next game ${tonightTag(next) || `<small>${esc(niceDate(next.date))}</small>`}`, gameCard(next),
      { href: teamPage + "/schedule", text: "Team schedule" }) : ""}
    ${last ? panel(`Latest result <small>${esc(niceDate(last.date))}</small>`, gameCard(last),
      { href: teamPage, text: "Team scores" }) : ""}
    ${top.length ? panel("Top scorers", `<div class="row lead head"><span></span><span>Player</span><span class="gp">PPG</span><span class="val">Points</span></div>
      ${top.map((p, i) => `<a class="row lead" href="${playerHref(p)}">
        <span class="rk">${i + 1}</span><span class="nm">${esc(p.label)}</span><span class="gp">${p.avg.toFixed(1)}</span><span class="val">${p.pts}</span></a>`).join("")}`,
      { href: teamPage + "/stats", text: "Team stats" }) : ""}</div>`;
}

// Latest scores, next games and the top of the standings. Shorter rows when my team leads the page.
function leaguePanels(mine) {
  let html = mine ? '<h2 class="section-title">Around the league</h2>' : "";
  const list = games => games.map(mine ? scheduleRow : gameCard).join("");

  const played = league.games.filter(g => g.played);
  if (played.length) {
    const latest = played.map(g => g.dateText).sort().pop();
    html += panel(`Latest scores <small>${esc(niceDate(parseDate(latest)))}</small>`,
      list(played.filter(g => g.dateText === latest)), { href: "#scores", text: "All scores" });
  }

  const next = league.games.find(isUpcoming);
  if (next) {
    html += panel(`Next games ${tonightTag(next) || `<small>${esc(niceDate(next.date))}</small>`}`,
      list(league.games.filter(g => isUpcoming(g) && g.dateText === next.dateText)),
      { href: "#schedule", text: "Full schedule" });
  }

  // The top 4, plus my team if it's lower down.
  const top = calculateStandings(league.teams, league.games).filter(r => r.seed <= 4 || r.code === myTeam);
  return html + panel("Standings", top.map(r => teamLink(r.code, "row pick" + (r.code === myTeam ? " mine" : ""), `
      <span class="rk">${r.seed}</span>
      <span class="tm">${badge(r.code, "sm")}<span class="nm">${esc(r.name)}</span></span>
      <span class="wl">${record(r.code)}</span>`)).join(""),
    { href: "#standings", text: "Full standings" });
}

// ---------- Teams page: every team, my team first ----------

function renderTeams() {
  $("#app").innerHTML = `<section class="panel"><h2 class="title">Teams</h2>
    ${teamsMineFirst().map(t => teamLink(t.code, "row team" + (t.code === myTeam ? " mine" : ""), `
      <span class="tm">${badge(t.code)}<span class="nm">${esc(t.name)}${t.code === myTeam ? ' <span class="fav">★</span>' : ""}</span></span>
      <span class="wl">${record(t.code)}</span><span class="go" aria-hidden="true">›</span>`)).join("")}</section>
    <p class="legend">Tap a team for its scores, schedule and player stats.</p>`;
}

// ---------- Date strip: every game night of the season (Scores and Schedule) ----------

// All game dates, oldest first, e.g. ["2026-11-22", "2026-11-24", ...].
function gameDates() {
  return [...new Set(league.games.map(g => g.dateText))].sort();
}

// page is "scores" or "schedule". Arrows step to the game night before or after.
function dateStrip(page, picked) {
  const dates = gameDates(), at = dates.indexOf(picked);
  const arrow = (d, sign, label) => d
    ? `<a class="arrow" href="#${page}/${esc(d)}" aria-label="${label}">${sign}</a>`
    : `<span class="arrow" aria-hidden="true">${sign}</span>`;
  return `
    <div class="date-bar">
      ${arrow(dates[at - 1], "‹", "Earlier date")}
      <div class="dates" role="group" aria-label="Choose a date">${dates.map(d => {
        const day = parseDate(d);
        return `<a href="#${page}/${esc(d)}"${d === picked ? ' aria-current="true"' : ""}>
          <span>${day.toLocaleDateString("en-US", { weekday: "short" })}</span>${day.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</a>`;
      }).join("")}</div>
      ${arrow(dates[at + 1], "›", "Later date")}
    </div>`;
}

// Slides the strip so the picked date is in the middle.
function centerDateStrip() {
  const strip = $(".dates"), sel = $(".dates [aria-current]");
  strip.scrollLeft = sel.offsetLeft - (strip.clientWidth - sel.offsetWidth) / 2;
}

// ---------- Scores page: pick a date, past or upcoming, to see that night's games ----------

function renderScores(dateText) {
  const dates = gameDates();
  if (!dates.length) {
    $("#app").innerHTML = '<p class="muted center">No games yet.</p>';
    return;
  }
  // Opens on tonight if there are games, otherwise on the latest night with a score.
  const tonight = league.games.find(g => g.date.getTime() === today().getTime());
  const latest = league.games.filter(g => g.played).map(g => g.dateText).sort().pop();
  const picked = dates.includes(dateText) ? dateText : tonight ? tonight.dateText : latest || dates[0];
  const games = league.games.filter(g => g.dateText === picked);

  $("#app").innerHTML = `
    <section class="panel"><h2 class="title">Scoreboard</h2>${dateStrip("scores", picked)}</section>
    ${panel(esc(gameDayHeading(games[0])) + tonightTag(games[0]), games.map(gameCard).join(""))}`;
  centerDateStrip();
}

// One row of the schedule table: both teams, then the time (or result) and court.
function scheduleRow(g, i) {
  const side = code => teamLink(code, "tm", `${badge(code, "sm")}<span class="nm">${esc(teamName(code))}</span>`);
  const time = g.played ? `<a href="#game/${encodeURIComponent(g.id)}">${g.score1}-${g.score2}</a>`
    : g.date < today() ? "No score yet" : esc(g.time);
  return `<div class="row match${i % 2 ? " shade" : ""}${myTeam && involves(g, myTeam) ? " mine" : ""}">
    <div class="matchup">${side(g.team1)}<span class="vs">vs</span>${side(g.team2)}</div>
    <span>${time}</span><span>${esc(g.court)}</span></div>`;
}

// ---------- Schedule page: a table of games from the picked date on ----------

function renderSchedule(dateText) {
  const dates = gameDates();
  if (!dates.length) {
    $("#app").innerHTML = '<p class="muted center">No games yet.</p>';
    return;
  }
  // Opens on the next game night, or the last one once the season is over.
  const next = league.games.filter(isUpcoming).map(g => g.dateText).sort()[0];
  const picked = dates.includes(dateText) ? dateText : next || dates[dates.length - 1];

  const days = dates.filter(d => d >= picked).map(d => {
    const games = league.games.filter(g => g.dateText === d);
    return `<h2 class="day-title">${esc(gameDayHeading(games[0]))}${tonightTag(games[0])}</h2>
      <div class="row match head"><span>Matchup</span><span>${games.every(g => g.played) ? "Result" : "Time"}</span><span>Court</span></div>
      ${games.map(scheduleRow).join("")}`;
  });

  $("#app").innerHTML = `
    <section class="panel">
      <h2 class="title">Schedule
        ${teamMenu("team-schedules", "Team schedules", '<option value="">Team schedules</option>')}
      </h2>
      ${dateStrip("schedule", picked)}
      ${days.join("")}
    </section>`;
  centerDateStrip();
  $("#team-schedules").addEventListener("change", e => {
    if (!e.target.value) return;
    linkTapped = true;
    location.hash = `#team/${encodeURIComponent(e.target.value)}/schedule`;
  });
}

function isUpcoming(g) {
  return !g.played && g.date >= today();
}

function tonightTag(g) {
  return g.date.getTime() === today().getTime() ? ' <span class="tonight">Tonight</span>' : "";
}

// ---------- One team's page: record, scores, schedule and player stats ----------

function renderTeam(code) {
  const games = league.games.filter(g => involves(g, code));
  const played = games.filter(g => g.played); // oldest first, so it runs on into the schedule
  const upcoming = games.filter(isUpcoming);
  const next = upcoming[0];
  const place = calculateStandings(league.teams, league.games).find(r => r.code === code);
  const perGame = points => (points / place.gp).toFixed(1);
  const opponent = g => g.team1 === code ? g.team2 : g.team1;
  const isMine = code === myTeam;

  // One line per game, seen from this team's side.
  const gameRow = (g, right) => `
    <span class="day">${esc(niceDate(g.date))}</span>
    <span class="tm">${badge(opponent(g), "sm")}<span class="nm">${esc(teamName(opponent(g)))}</span></span>
    <span class="right">${right}</span>`;
  const result = g => {
    const [us, them] = g.team1 === code ? [g.score1, g.score2] : [g.score2, g.score1];
    const r = us > them ? "W" : us < them ? "L" : "T";
    return `<b class="${r}">${r}</b> ${us}-${them}`;
  };

  const players = calculatePlayers(league.stats).filter(p => p.team === code)
    .sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));

  $("#app").innerHTML = `
    <section class="panel page-top">
      <a class="back" href="#teams">‹ All teams</a>
      <div class="who">${badge(code, "lg")}<div>
        <h2>${esc(teamName(code))}</h2>
        <p>${place.gp ? `${record(code)} · #${place.seed} in the standings` : "No games played yet"}</p>
      </div></div>
      ${place.gp ? `<p class="nums"><span><b>${perGame(place.pf)}</b> points per game</span><span><b>${perGame(place.pa)}</b> allowed per game</span></p>` : ""}
      ${next ? `<p class="next"><b>Next game</b> ${esc(niceDate(next.date))}, ${esc(next.time)} vs ${esc(teamName(opponent(next)))}</p>` : ""}
      <button id="my-team-btn" type="button" class="pill" aria-pressed="${isMine}">${isMine ? "★ My team" : "☆ Make this my team"}</button>
    </section>

    ${panel("Scores", played.map(g => `<a class="row game" href="#game/${encodeURIComponent(g.id)}">${gameRow(g, result(g) + " ›")}</a>`).join("") || '<p class="muted center">No scores yet.</p>')}
    ${panel("Schedule", upcoming.map(g => teamLink(opponent(g), "row game", gameRow(g, `${esc(g.time)}<small>${esc(g.court)}</small>`))).join("") || '<p class="muted center">No upcoming games.</p>', null, "team-schedule")}
    ${panel("Player stats", players.length ? `<table class="players">
      <thead><tr><th scope="col">Player</th><th scope="col">GP</th><th scope="col">PTS</th><th scope="col">PPG</th><th scope="col">3PT</th><th scope="col">FT</th><th scope="col">PF</th></tr></thead>
      <tbody>${players.map(p => `<tr><th scope="row"><a href="${playerHref(p)}">${esc(p.label)}</a></th><td>${p.gp}</td><td><b>${p.pts}</b></td><td>${p.avg.toFixed(1)}</td><td>${p.threes}</td><td>${p.ft}</td><td>${p.fouls}</td></tr>`).join("")}</tbody>
    </table>` : '<p class="muted center">No player stats yet.</p>', null, "team-stats")}
    <p class="legend">GP = games played, PTS = total points, PPG = points per game, 3PT = 3-pointers made,
      FT = free throws made, PF = fouls. ${STATS_NOTE}</p>`;

  $("#my-team-btn").addEventListener("click", () => setMyTeam(isMine ? "" : code)); // tap again to clear
}

// ---------- One game's page: the final score and who scored ----------

function renderGame(g) {
  const all = calculatePlayers(league.stats);
  // A team plays once a night, so date + team finds its players even if game IDs are renumbered.
  const boxScore = code => {
    const lines = all.filter(p => p.team === code)
      .flatMap(p => p.log.filter(x => x.date === g.dateText).map(x => ({ p, x })))
      .sort((a, b) => b.x.pts - a.x.pts || a.p.name.localeCompare(b.p.name));
    return panel(esc(teamName(code)), lines.length ? `<table class="players">
      <thead><tr><th scope="col">Player</th><th scope="col">PTS</th><th scope="col">3PT</th><th scope="col">FT</th><th scope="col">PF</th></tr></thead>
      <tbody>${lines.map(({ p, x }) => `<tr><th scope="row"><a href="${playerHref(p)}">${esc(p.label)}</a></th><td><b>${x.pts}</b></td><td>${x.threes}</td><td>${x.ft}</td><td>${x.fouls}</td></tr>`).join("")}</tbody>
    </table>` : '<p class="muted center">No player stats for this game yet.</p>');
  };
  const side = (code, score, other) => teamLink(code, "side" + (score > other ? " won" : ""),
    `${badge(code, "lg")}<span>${esc(teamName(code))}</span><b>${score}</b>`);

  $("#app").innerHTML = `
    <section class="panel page-top">
      <a class="back" href="#scores/${esc(g.dateText)}">‹ ${esc(niceDate(g.date))} scores</a>
      <div class="final">${side(g.team1, g.score1, g.score2)}<span class="mid">Final</span>${side(g.team2, g.score2, g.score1)}</div>
      <p class="center-line">${esc(gameDayHeading(g))}, ${esc(g.time)}, ${esc(g.court)}</p>
    </section>
    ${boxScore(g.team1)}${boxScore(g.team2)}
    <p class="legend">PTS = points, 3PT = 3-pointers made, FT = free throws made, PF = fouls.
      Player points may not add up exactly to the final score. ${STATS_NOTE}</p>`;
}

// ---------- One player's page: season totals and each game ----------

function renderPlayer(p) {
  const tile = (value, label) => `<div><b>${value}</b>${label}</div>`;
  const rows = p.log.slice().sort((a, b) => b.date.localeCompare(a.date)).map(x => {
    const g = league.games.find(g => g.dateText === x.date && involves(g, p.team));
    const day = esc(niceDate(parseDate(x.date)).replace(/^\w+, /, ""));
    const opponent = g ? `${esc(teamName(g.team1 === p.team ? g.team2 : g.team1))}` : "";
    return `<tr><th scope="row">${g && g.played ? `<a href="#game/${encodeURIComponent(g.id)}">${opponent}</a>` : opponent}<small>${day}</small></th>
      <td><b>${x.pts}</b></td><td>${x.threes}</td><td>${x.ft}</td><td>${x.fouls}</td></tr>`;
  });
  $("#app").innerHTML = `
    <section class="panel page-top">
      <a class="back" href="#team/${encodeURIComponent(p.team)}">‹ ${esc(teamName(p.team))}</a>
      <div class="who">${badge(p.team, "lg")}<div><h2>${esc(p.label)}</h2><p>${esc(teamName(p.team))}</p></div></div>
    </section>
    ${panel("Season totals", `<div class="tiles">${tile(p.pts, "Points")}${tile(p.avg.toFixed(1), "Per game")}${tile(p.gp, "Games")}${tile(p.threes, "3-pointers")}${tile(p.ft, "Free throws")}${tile(p.fouls, "Fouls")}</div>`)}
    ${panel("Game by game", `<table class="players">
      <thead><tr><th scope="col">Opponent</th><th scope="col">PTS</th><th scope="col">3PT</th><th scope="col">FT</th><th scope="col">PF</th></tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table>`)}
    <p class="legend">PTS = points, 3PT = 3-pointers made, FT = free throws made, PF = fouls. ${STATS_NOTE}</p>`;
}

// ---------- Standings page ----------

function renderStandings() {
  const rows = calculateStandings(league.teams, league.games);
  const tag = note =>
    note.includes("head-to-head") ? '<span class="tag">H2H</span>' :
    note.includes("points against") ? '<span class="tag">PA</span>' :
    note.includes("Still tied") ? '<span class="tag">TIED</span>' : "";

  let html = `<section class="panel"><h2 class="title">Standings</h2>
      <div class="row stand head"><span>#</span><span>Team</span><span style="text-align:center">W-L</span><span style="text-align:right">Pct</span><span style="text-align:right">PF</span><span style="text-align:right">PA</span></div>`;
  rows.forEach((r, i) => {
    if (i === 4) html += `<div class="cutline">Top 4 get a first-round bye</div>`;
    html += teamLink(r.code, "row stand" + (r.code === myTeam ? " mine" : ""), `
      <span class="rk">${r.seed}</span>
      <span class="tm">${badge(r.code, "sm")}<div>
        <div class="nm">${esc(r.name)}</div>
        <div class="form">${form(r.code).map(x => `<i class="${x}" title="${x}"></i>`).join("")}${tag(r.note)}</div>
      </div></span>
      <span class="wl">${r.t ? `${r.w}-${r.l}-${r.t}` : `${r.w}-${r.l}`}</span>
      <span class="pct">${r.gp ? r.pct.toFixed(3).replace(/^0/, "") : "–"}</span>
      <span class="pf">${r.gp ? r.pf : "–"}</span>
      <span class="pa">${r.gp ? r.pa : "–"}</span>`);
  });
  html += `</section>
    <p class="legend">Tap a team for its page. Ranked by winning percentage (ties count as half a win). Dots show each team's last 5 games
    (green = win, red = loss). PF = points for (scored), PA = points against (allowed).
    Teams with the same record are ranked by head-to-head, then by fewest points against.
    The tag under a team shows which one decided it: H2H or PA (TIED = nothing separates them yet).</p>`;
  $("#app").innerHTML = html;
}

// ---------- Stats page (league leaders) ----------

const LEADER_STATS = [
  { id: "pts", label: "Points" },
  { id: "avg", label: "Per game" },
  { id: "threes", label: "3-pointers" },
  { id: "ft", label: "Free throws" },
  { id: "fouls", label: "Fouls" }
];
const LEADERS_SHOWN = 20;
const STATS_NOTE = `Stats are read from the handwritten scorebook, so a few players may be off by a basket.
      Names joined by a slash share a number or a line in the book.`;
const MIN_GAMES_AVG = 2; // so one big night doesn't top the per-game list

function renderStats() {
  const stat = LEADER_STATS.find(s => s.id === leaderStat);
  const ranked = rankPlayers(calculatePlayers(league.stats), stat.id, stat.id === "avg" ? MIN_GAMES_AVG : 1);
  const list = showAllLeaders ? ranked : ranked.slice(0, LEADERS_SHOWN);

  let html = `<section class="panel"><h2 class="title">League leaders</h2><div class="stat-picker" role="group" aria-label="Choose a stat">${LEADER_STATS.map(s =>
    `<button type="button" data-stat="${s.id}" aria-pressed="${s.id === stat.id}">${s.label}</button>`).join("")}</div>`;
  if (!list.length) {
    html += '<p class="muted center">No player stats yet.</p></section>';
  } else {
    html += `
      <div class="row lead head"><span>#</span><span>Player</span><span class="gp">GP</span><span class="val">${stat.id === "avg" ? "PPG" : "Total"}</span></div>
      ${list.map(p => `<a class="row lead${p.team === myTeam ? " mine" : ""}" href="${playerHref(p)}">
        <span class="rk">${p.rank}</span>
        <span class="tm">${badge(p.team, "sm")}<div><div class="nm">${esc(p.label)}</div><div class="sub">${esc(teamName(p.team))}</div></div></span>
        <span class="gp">${p.gp}</span>
        <span class="val">${p.value}</span></a>`).join("")}
    </section>`;
    if (ranked.length > LEADERS_SHOWN) {
      html += `<button id="all-leaders-btn" type="button" class="pill wide">${showAllLeaders ? `Show top ${LEADERS_SHOWN}` : `Show all ${ranked.length} players`}</button>`;
    }
    html += `<p class="legend">Tap a player for each game. ${stat.id === "avg" ? `Players with at least ${MIN_GAMES_AVG} games. ` : ""}GP = games played. ${STATS_NOTE}</p>`;
  }
  $("#app").innerHTML = html;

  document.querySelectorAll(".stat-picker button").forEach(b =>
    b.addEventListener("click", () => { leaderStat = b.dataset.stat; showAllLeaders = false; render(); }));
  const all = $("#all-leaders-btn");
  if (all) all.addEventListener("click", () => { showAllLeaders = !showAllLeaders; render(); });
}

// ---------- Scores count up when the page opens ----------

function countUp() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll("[data-count]").forEach((el, i) => {
    const end = Number(el.dataset.count), start = performance.now() + i * 25, dur = 700;
    el.textContent = "0";
    const step = now => {
      const p = Math.min(1, Math.max(0, (now - start) / dur));
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ---------- Page switching ----------

// The part of the address after "#" says what to show, e.g. "scores", "scores/2026-12-20", "team/CSH", "game/G24".
// "team/CSH/schedule" and "team/CSH/stats" open the team page at that section.
const PAGES = ["home", "scores", "schedule", "standings", "stats", "teams"];
const OLD_NAMES = { results: "scores", leaders: "stats" }; // links shared before the pages were renamed
const TAB_FOR = { game: "scores", player: "stats", team: "teams" }; // tab that stays lit on the deeper pages

function render() {
  if (!league) return;
  let [page, detail] = location.hash.slice(1).split("/");
  try { detail = decodeURIComponent(detail || ""); } catch (e) { detail = ""; }
  page = OLD_NAMES[page] || page;

  // Team, game and player pages need something to show. Anything unknown goes to the home page.
  const game = page === "game" && league.games.find(g => g.id === detail && g.played);
  const player = page === "player" && calculatePlayers(league.stats).find(p => p.key === detail);
  const found = PAGES.includes(page) || (page === "team" && team(detail)) || game || player;
  if (!found) page = "home";

  const pageChanged = page !== lastPage;
  lastPage = page;
  document.querySelectorAll(".tabs a").forEach(a => {
    if (a.dataset.page === (TAB_FOR[page] || page)) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  if (page === "home") renderHome();
  else if (page === "scores") renderScores(detail);
  else if (page === "schedule") renderSchedule(detail);
  else if (page === "standings") renderStandings();
  else if (page === "stats") renderStats();
  else if (page === "teams") renderTeams();
  else if (page === "team") renderTeam(detail);
  else if (page === "game") renderGame(game);
  else renderPlayer(player);
  if (pageChanged && (page === "home" || page === "scores")) countUp();
}

// A tapped link opens at the top. The Back button returns to where you were on the page.
history.scrollRestoration = "manual";
const scrollSpots = {};
let shownHash = location.hash, linkTapped = false;
window.addEventListener("scroll", () => { scrollSpots[shownHash] = window.scrollY; }, { passive: true });
document.addEventListener("click", e => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  if (link.hash === location.hash) window.scrollTo(0, 0); // already on this page: just go to the top
  else linkTapped = true;
});
window.addEventListener("hashchange", () => {
  shownHash = location.hash;
  const spot = linkTapped ? 0 : scrollSpots[shownHash] || 0;
  const section = linkTapped && shownHash.match(/^#team\/.*\/(schedule|stats)$/);
  linkTapped = false;
  render();
  window.scrollTo(0, spot);
  if (section && $("#team-" + section[1])) $("#team-" + section[1]).scrollIntoView();
});

// ---------- Start up ----------

function useRows(rows) {
  league = buildLeague(rows.teams, rows.schedule, rows.settings, rows.stats);
  $("#league-logo").alt = league.settings.LeagueName || "Kiddush Cup"; // read aloud by screen readers
  $("#season").textContent = league.settings.Season ? "Season " + league.settings.Season : "";
  render();
}

async function start() {
  // 1. Show the last saved copy straight away, if there is one.
  const cached = localStorage.getItem(CACHE_KEY);
  if (cached) { try { useRows(JSON.parse(cached)); } catch (e) { /* ignore a broken copy */ } }

  // 2. Then download the latest from the Google Sheet.
  try {
    const rows = await loadSheetRows(window.SHULLEAGUE_CONFIG);
    // If only the player stats failed to load, keep the last saved ones.
    if (!rows.stats) { try { rows.stats = JSON.parse(cached).stats || null; } catch (e) { /* nothing saved yet */ } }
    const fresh = JSON.stringify(rows);
    localStorage.setItem(CACHE_KEY, fresh);
    if (fresh !== cached) { useRows(rows); } // only redraw if something changed
  } catch (err) {
    if (!league) $("#app").innerHTML = '<p class="muted center">Couldn\'t load the league data. Check your connection and try again.</p>';
  }
}

start();
