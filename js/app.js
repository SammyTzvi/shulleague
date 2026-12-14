// app.js: draws the Schedule, Results and Standings pages.

const CACHE_KEY = "shulleague-data";    // last downloaded sheet, so the app opens instantly
const MY_TEAM_KEY = "shulleague-my-team"; // "my team", saved on this phone only

let league = null;                                   // {teams, games, settings}
let myTeam = localStorage.getItem(MY_TEAM_KEY) || "";
let filter = myTeam;                                 // team shown in the picker ("" = all)
let showEarlier = false;                             // schedule starts at this week unless asked

// ---------- Small helpers ----------

const $ = sel => document.querySelector(sel);

// Escapes text from the sheet before putting it on the page.
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function teamName(code) {
  const t = league.teams.find(t => t.code === code);
  return t ? t.name : code; // playoff slots like "Seed 5" show as written
}

function niceDate(d) {
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function today() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

// The Sunday that starts the game's week, used to group Sunday + Tuesday games.
function weekStart(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()).getTime();
}

function involves(game, code) {
  return !code || game.team1 === code || game.team2 === code;
}

// ---------- One game card ----------

function gameCard(g, extraClass) {
  const mine = myTeam && involves(g, myTeam) ? " mine" : "";
  const w1 = g.played && g.score1 > g.score2 ? "winner" : "";
  const w2 = g.played && g.score2 > g.score1 ? "winner" : "";
  const pending = !g.played && g.date < today() ? '<div class="pending">Score not in yet</div>' : "";
  return `
    <div class="card${mine}${extraClass ? " " + extraClass : ""}">
      <div class="game-meta"><span>${esc(niceDate(g.date))} · ${esc(g.time)}</span><span>${esc(g.court)}</span></div>
      <div class="team-line ${w1}"><span>${esc(teamName(g.team1))}</span><span class="score">${g.played ? g.score1 : ""}</span></div>
      <div class="team-line ${w2}"><span>${esc(teamName(g.team2))}</span><span class="score">${g.played ? g.score2 : ""}</span></div>
      ${pending}
    </div>`;
}

// ---------- Schedule page ----------

function renderSchedule() {
  // Start at the current week; earlier weeks are one tap away (and on the Results page).
  const thisWeek = weekStart(today());
  const earlier = league.games.filter(g => involves(g, filter) && weekStart(g.date) < thisWeek);
  const games = league.games.filter(g => involves(g, filter) && (showEarlier || weekStart(g.date) >= thisWeek));
  let html = "";

  // "Next game" card for my team (or for the team being viewed).
  const focus = filter || myTeam;
  if (focus) {
    const next = league.games.find(g => involves(g, focus) && !g.played && g.date >= today());
    if (next) html += `<h2>Next game · ${esc(teamName(focus))}</h2>` + gameCard(next, "next");
  }

  if (earlier.length) {
    html += `<button id="earlier-btn" type="button" class="link-btn">${showEarlier ? "Hide earlier weeks" : "Show earlier weeks"}</button>`;
  }

  // Group games by week. Regular-season weeks are numbered; playoff rounds use their stage name.
  const regularWeeks = [...new Set(league.games.filter(g => g.stage === "Regular season").map(g => weekStart(g.date)))];
  let lastHeading = "";
  games.forEach(g => {
    const wk = weekStart(g.date);
    const heading = g.stage === "Regular season"
      ? `Week ${regularWeeks.indexOf(wk) + 1} · ${niceDate(new Date(wk)).replace(/^\w+, /, "")}`
      : g.stage;
    if (heading !== lastHeading) { html += `<h2>${esc(heading)}</h2>`; lastHeading = heading; }
    html += gameCard(g);
  });

  $("#app").innerHTML = html || '<p class="muted center">No games found.</p>';
  const btn = $("#earlier-btn");
  if (btn) btn.addEventListener("click", () => { showEarlier = !showEarlier; render(); });
}

// ---------- Results page ----------

function renderResults() {
  const games = league.games.filter(g => g.played && involves(g, filter)).reverse(); // newest first
  let html = "", lastDate = "";
  games.forEach(g => {
    if (g.dateText !== lastDate) { html += `<h2>${esc(niceDate(g.date))}</h2>`; lastDate = g.dateText; }
    html += gameCard(g);
  });
  $("#app").innerHTML = html || '<p class="muted center">No results yet.</p>';
}

// ---------- Standings page ----------

function renderStandings() {
  const rows = calculateStandings(league.teams, league.games);
  const tag = note =>
    note.includes("head-to-head") ? '<span class="tag">H2H</span>' :
    note.includes("points against") ? '<span class="tag">PA</span>' :
    note.includes("Still tied") ? '<span class="tag">TIED</span>' : "";

  let html = `<h2>Standings</h2>
    <table>
      <thead><tr><th>#</th><th>Team</th><th>W</th><th>L</th><th>T</th><th>%</th><th>PF</th><th>PA</th></tr></thead>
      <tbody>`;
  rows.forEach(r => {
    html += `<tr class="${r.code === myTeam ? "mine" : ""}">
      <td>${r.seed}</td>
      <td>${esc(r.name)}${tag(r.note)}</td>
      <td>${r.w}</td><td>${r.l}</td><td>${r.t}</td>
      <td>${r.gp ? r.pct.toFixed(3).replace(/^0/, "") : "–"}</td>
      <td>${r.pf}</td><td>${r.pa}</td>
    </tr>`;
  });
  html += `</tbody></table>
    <p class="legend">Ranked by winning percentage (ties count as half a win).
    When teams are level: H2H = decided by games between the tied teams, PA = decided by fewest points against,
    TIED = nothing separates them yet. Top 4 get a first-round bye.</p>`;
  $("#app").innerHTML = html;
}

// ---------- Page switching and the team picker ----------

function currentPage() {
  const p = location.hash.slice(1);
  return ["schedule", "results", "standings"].includes(p) ? p : "schedule";
}

function render() {
  if (!league) return;
  const page = currentPage();
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("active", a.dataset.page === page));
  $("#team-bar").classList.toggle("hidden", page === "standings");
  updateStar();
  if (page === "schedule") renderSchedule();
  else if (page === "results") renderResults();
  else renderStandings();
}

function fillTeamPicker() {
  const sel = $("#team-filter");
  sel.innerHTML = '<option value="">All teams</option>' +
    league.teams.map(t => `<option value="${esc(t.code)}">${esc(t.name)}</option>`).join("");
  sel.value = filter;
}

function updateStar() {
  const btn = $("#my-team-btn");
  const isMine = filter && filter === myTeam;
  btn.textContent = isMine ? "★ My team" : "☆ My team";
  btn.setAttribute("aria-pressed", isMine ? "true" : "false");
  btn.disabled = !filter;
}

$("#team-filter").addEventListener("change", e => { filter = e.target.value; render(); });

$("#my-team-btn").addEventListener("click", () => {
  myTeam = myTeam === filter ? "" : filter;  // tap again to clear
  if (myTeam) localStorage.setItem(MY_TEAM_KEY, myTeam);
  else localStorage.removeItem(MY_TEAM_KEY);
  render();
});

window.addEventListener("hashchange", render);

// ---------- Start up ----------

function useRows(rows) {
  league = buildLeague(rows.teams, rows.schedule, rows.settings);
  if (filter && !league.teams.some(t => t.code === filter)) filter = "";
  $("#league-name").textContent = league.settings.LeagueName || "ShulLeague";
  $("#season").textContent = league.settings.Season ? "Season " + league.settings.Season : "";
  fillTeamPicker();
  render();
}

async function start() {
  // 1. Show the last saved copy straight away, if there is one.
  const cached = localStorage.getItem(CACHE_KEY);
  if (cached) { try { useRows(JSON.parse(cached)); } catch (e) { /* ignore a broken copy */ } }

  // 2. Then download the latest from the Google Sheet.
  try {
    const rows = await loadSheetRows(window.SHULLEAGUE_CONFIG);
    localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
    useRows(rows);
  } catch (err) {
    if (!league) $("#app").innerHTML = '<p class="muted center">Couldn\'t load the league data. Check your connection and try again.</p>';
  }
}

start();
