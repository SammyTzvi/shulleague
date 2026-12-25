// app.js: draws the Schedule, Results, Standings and Leaders pages.

const CACHE_KEY = "shulleague-data";    // last downloaded sheet, so the app opens instantly
const MY_TEAM_KEY = "shulleague-my-team"; // "my team", saved on this phone only

let league = null;                                   // {teams, games, settings, stats}
let myTeam = localStorage.getItem(MY_TEAM_KEY) || "";
let filter = myTeam;                                 // team being shown ("" = all)
let showEarlier = false;                             // schedule starts at this week unless asked
let leaderStat = "pts";                              // which list the Leaders page shows
let showAllLeaders = false;                          // Leaders shows the top 20 unless asked
let lastPage = "";                                   // used to play the entrance animation only when the page changes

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

// The round "logo" with the team code. Playoff placeholders get a dashed outline.
function badge(code, size) {
  const t = team(code);
  const label = t ? t.code : code.replace(/^Seed /, "#").replace(/^Winner /, "W");
  return `<span class="badge ${size || ""}${t ? "" : " tbd"}" style="--c:${teamColor(code)}">${esc(label)}</span>`;
}

function niceDate(d) {
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function today() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function daysAway(d) {
  return Math.round((d - today()) / 86400000);
}

// The Sunday that starts the game's week, used to group Sunday + Tuesday games.
function weekStart(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()).getTime();
}

function involves(game, code) {
  return !code || game.team1 === code || game.team2 === code;
}

// A team's regular-season record, e.g. "2-0".
function record(code) {
  let w = 0, l = 0, t = 0;
  league.games.forEach(g => {
    if (!g.played || g.stage !== "Regular season" || !involves(g, code)) return;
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

// ---------- Score ticker (top strip) ----------

function tickerLabel(code) {
  const t = team(code);
  return t ? t.code : code.replace(/^Seed /, "#").replace(/^Winner /, "W-");
}

function renderTicker() {
  // The last 6 finished (or awaiting a score) games, then the next 8 coming up.
  const past = league.games.filter(g => g.played || g.date < today()).slice(-6);
  const next = league.games.filter(g => !g.played && g.date >= today()).slice(0, 8);
  const item = g => {
    const n = daysAway(g.date);
    const st = g.played ? "Final"
      : n < 0 ? "Score TBA"
      : n === 0 ? `Tonight ${g.time}`
      : `${g.date.toLocaleDateString("en-US", { weekday: "short" })} ${g.date.getMonth() + 1}/${g.date.getDate()} · ${g.time}`;
    const line = (code, score, won) => `
      <div class="tk-row${won ? " won" : ""}">${badge(code, "xs")}<span>${esc(tickerLabel(code))}</span><b>${g.played ? score : ""}</b></div>`;
    const mine = myTeam && involves(g, myTeam) ? " mine" : "";
    return `<div class="tk${mine}"><div class="tk-st${g.played ? " final" : ""}">${esc(st)}</div>
      ${line(g.team1, g.score1, g.played && g.score1 > g.score2)}${line(g.team2, g.score2, g.played && g.score2 > g.score1)}</div>`;
  };
  const el = $("#ticker"), keep = el.scrollLeft;
  el.innerHTML = past.map(item).join("") + next.map(item).join("");
  // First time: start with the 2 latest results on the left, the upcoming games after them.
  if (!el.dataset.ready) {
    const start = el.children[Math.max(0, past.length - 2)];
    el.scrollLeft = start ? start.offsetLeft - el.offsetLeft : 0;
    el.dataset.ready = "1";
  } else el.scrollLeft = keep;
}

// ---------- "Next up" hero ----------

function heroCard() {
  const focus = filter || myTeam;
  const next = league.games.find(g => involves(g, focus) && !g.played && g.date >= today());
  if (!next) return "";
  const n = daysAway(next.date);
  const when = n === 0 ? '<span class="when live">Tonight</span>'
    : n === 1 ? '<span class="when">Tomorrow</span>'
    : n < 7 ? `<span class="when">In ${n} days</span>`
    : `<span class="when">${esc(niceDate(next.date))}</span>`;
  const side = code => `
    <div class="side">
      ${badge(code, "lg")}
      <div class="name">${esc(teamName(code))}</div>
      ${team(code) ? `<div class="rec">${record(code)}</div>` : ""}
    </div>`;
  return `
    <section class="hero rise" style="--c1:${teamColor(next.team1)};--c2:${teamColor(next.team2)}">
      <div class="hero-label"><span>${focus ? "Next game" : "Next up"}</span>${when}</div>
      <div class="matchup">${side(next.team1)}<div class="vs">VS</div>${side(next.team2)}</div>
      <div class="hero-meta"><span><b>${esc(niceDate(next.date))}</b></span><span><b>${esc(next.time)}</b></span><span>${esc(next.court)}</span></div>
    </section>`;
}

// ---------- One game card ----------

let cardIndex = 0; // staggers the entrance animation

function gameCard(g) {
  const mine = myTeam && involves(g, myTeam) ? " mine" : "";
  const w1 = g.played && g.score1 > g.score2 ? " winner" : "";
  const w2 = g.played && g.score2 > g.score1 ? " winner" : "";
  const n = daysAway(g.date);
  const status = g.played ? '<span class="status final">Final</span>'
    : n < 0 ? '<span class="status pending">Score not in yet</span>'
    : n === 0 ? '<span class="status today">Tonight</span>'
    : '<span class="status">Upcoming</span>';
  const score = s => g.played ? `<span class="score" data-count="${s}">${s}</span>` : "";
  return `
    <div class="card rise${g.played ? " played" : ""}${mine}" style="--i:${cardIndex++};--c1:${teamColor(g.team1)};--c2:${teamColor(g.team2)}">
      <div class="game-meta"><span>${esc(niceDate(g.date))} · ${esc(g.time)} · ${esc(g.court)}</span>${status}</div>
      <div class="team-line${w1}">${badge(g.team1, "sm")}<span class="nm">${esc(teamName(g.team1))}</span>${score(g.score1)}</div>
      <div class="team-line${w2}">${badge(g.team2, "sm")}<span class="nm">${esc(teamName(g.team2))}</span>${score(g.score2)}</div>
    </div>`;
}

// ---------- Schedule page ----------

function renderSchedule() {
  // Start at the current week; earlier weeks are one tap away (and on the Results page).
  const thisWeek = weekStart(today());
  const earlier = league.games.filter(g => involves(g, filter) && weekStart(g.date) < thisWeek);
  const games = league.games.filter(g => involves(g, filter) && (showEarlier || weekStart(g.date) >= thisWeek));
  let html = heroCard();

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
    <div class="board rise">
      <div class="row head"><span>#</span><span>Team</span><span style="text-align:center">W-L</span><span style="text-align:right">Pct</span><span style="text-align:right">+/-</span></div>`;
  rows.forEach((r, i) => {
    const diff = r.pf - r.pa;
    if (i === 4) html += `<div class="cutline">▲ Top 4 get a first-round bye</div>`;
    html += `<div class="row rise${i < 4 ? " top4" : ""}${r.code === myTeam ? " mine" : ""}" style="--i:${i}">
      <span class="rk">${r.seed}</span>
      <span class="tm">${badge(r.code, "sm")}<div>
        <div class="nm">${esc(r.name)}${tag(r.note)}</div>
        <div class="form">${form(r.code).map(x => `<i class="${x}" title="${x}"></i>`).join("")}</div>
      </div></span>
      <span class="wl">${r.t ? `${r.w}-${r.l}-${r.t}` : `${r.w}-${r.l}`}</span>
      <span class="pct">${r.gp ? r.pct.toFixed(3).replace(/^0/, "") : "–"}</span>
      <span class="diff ${diff > 0 ? "up" : diff < 0 ? "down" : ""}">${r.gp ? (diff > 0 ? "+" : "") + diff : "–"}</span>
    </div>`;
  });
  html += `</div>
    <p class="legend">Ranked by winning percentage (ties count as half a win). Dots show each team's last 5 games
    (green = win, red = loss). +/- is points scored minus points allowed.
    When teams are level: H2H = decided by games between the tied teams, PA = decided by fewest points against,
    TIED = nothing separates them yet.</p>`;
  $("#app").innerHTML = html;
}

// ---------- Leaders page (player stats) ----------

const LEADER_STATS = [
  { id: "pts", label: "Points" },
  { id: "avg", label: "Per game" },
  { id: "threes", label: "3-pointers" },
  { id: "ft", label: "Free throws" },
  { id: "fouls", label: "Fouls" }
];
const LEADERS_SHOWN = 20;
const MIN_GAMES_AVG = 2; // so one big night doesn't top the per-game list

function renderLeaders() {
  const stat = LEADER_STATS.find(s => s.id === leaderStat);
  const ranked = rankPlayers(calculatePlayers(league.stats), stat.id, stat.id === "avg" ? MIN_GAMES_AVG : 1)
    .filter(p => !filter || p.team === filter);
  const list = showAllLeaders ? ranked : ranked.slice(0, LEADERS_SHOWN);

  let html = `<div class="stat-picker" role="group" aria-label="Choose a stat">${LEADER_STATS.map(s =>
    `<button type="button" data-stat="${s.id}" aria-pressed="${s.id === stat.id}">${s.label}</button>`).join("")}</div>`;
  if (!list.length) {
    html += '<p class="muted center">No player stats yet.</p>';
  } else {
    html += `<div class="board rise">
      <div class="row lead head"><span>#</span><span>Player</span><span class="gp">GP</span><span class="val">${stat.id === "avg" ? "PPG" : "Total"}</span></div>
      ${list.map((p, i) => `
      <div class="row lead rise${p.team === myTeam ? " mine" : ""}" style="--i:${i}">
        <span class="rk">${p.rank}</span>
        <span class="tm">${badge(p.team, "sm")}<div><div class="nm">${esc(p.name)}</div><div class="sub">${esc(teamName(p.team))}</div></div></span>
        <span class="gp">${p.gp}</span>
        <span class="val">${p.value}</span>
      </div>`).join("")}
    </div>`;
    if (ranked.length > LEADERS_SHOWN) {
      html += `<button id="all-leaders-btn" type="button" class="link-btn">${showAllLeaders ? `Show top ${LEADERS_SHOWN}` : `Show all ${ranked.length} players`}</button>`;
    }
    html += `<p class="legend">${filter ? "# is the player's rank in the whole league. " : ""}${stat.id === "avg" ? `Players with at least ${MIN_GAMES_AVG} games. ` : ""}GP = games played.
      Stats are read from the handwritten scorebook, so a few players may be off by a basket.
      Names joined by a slash share a number or a line in the book.</p>`;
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

// ---------- Page switching and the team chips ----------

const PAGES = ["schedule", "results", "standings", "leaders"];

function currentPage() {
  const p = location.hash.slice(1);
  return PAGES.includes(p) ? p : "schedule";
}

function render() {
  if (!league) return;
  const page = currentPage();
  const pageChanged = page !== lastPage;
  lastPage = page;
  cardIndex = 0;
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("active", a.dataset.page === page));
  $(".tab-glow").style.transform = `translateX(${PAGES.indexOf(page) * 100}%)`;
  $("#team-bar").classList.toggle("hidden", page === "standings");
  renderTicker();
  fillTeamChips();
  updateStar();
  if (page === "schedule") renderSchedule();
  else if (page === "results") renderResults();
  else if (page === "leaders") renderLeaders();
  else renderStandings();
  if (page === "results" && pageChanged) countUp();
}

function fillTeamChips() {
  const chip = (code, label, extra) =>
    `<button type="button" class="chip${extra || ""}" role="option" data-team="${esc(code)}"
       aria-selected="${filter === code}" style="--c:${code ? teamColor(code) : "var(--accent)"}">${label}</button>`;
  // My team first, then everyone else in sheet order.
  const ordered = league.teams.slice().sort((a, b) => (b.code === myTeam) - (a.code === myTeam));
  $("#team-chips").innerHTML = chip("", "All teams", " all") +
    ordered.map(t => chip(t.code, `${badge(t.code, "sm")}${esc(t.name)}${t.code === myTeam ? ' <span class="fav">★</span>' : ""}`)).join("");
  const sel = $('#team-chips [aria-selected="true"]');
  if (sel && filter) sel.scrollIntoView({ block: "nearest", inline: "center" });
}

function updateStar() {
  const btn = $("#my-team-btn");
  const isMine = filter && filter === myTeam;
  btn.classList.toggle("hidden", !filter);
  btn.textContent = isMine ? "★ My team (tap to clear)" : "☆ Make this my team";
  btn.setAttribute("aria-pressed", isMine ? "true" : "false");
}

$("#team-chips").addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  filter = chip.dataset.team;
  lastPage = ""; // replay the entrance animation for the new team
  render();
});

$("#my-team-btn").addEventListener("click", () => {
  myTeam = myTeam === filter ? "" : filter;  // tap again to clear
  if (myTeam) localStorage.setItem(MY_TEAM_KEY, myTeam);
  else localStorage.removeItem(MY_TEAM_KEY);
  render();
});

window.addEventListener("hashchange", () => { window.scrollTo(0, 0); render(); });

// ---------- Start up ----------

function useRows(rows) {
  league = buildLeague(rows.teams, rows.schedule, rows.settings, rows.stats);
  if (filter && !league.teams.some(t => t.code === filter)) filter = "";
  $("#league-name").textContent = league.settings.LeagueName || "ShulLeague";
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
    if (fresh !== cached) { lastPage = ""; useRows(rows); } // only redraw (and re-animate) if something changed
  } catch (err) {
    if (!league) $("#app").innerHTML = '<p class="muted center">Couldn\'t load the league data. Check your connection and try again.</p>';
  }
}

start();
