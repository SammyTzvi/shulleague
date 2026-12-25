// data.js: loads the Google Sheet tabs and turns them into plain lists.

// Turns CSV text into a list of rows, e.g. [{Code: "CSH", Name: "Chabad Short Hills"}, ...].
// Handles quoted values like "JKHA MS, JKHA HS" that contain commas.
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }

  const headers = (rows.shift() || []).map(h => h.trim());
  // Safety net: drop any column that looks like contact details, even if one is published by mistake.
  const blocked = /phone|email|e-mail|cell|mobile|contact/i;
  return rows
    .filter(r => r.some(v => v.trim() !== ""))           // skip blank lines
    .map(r => {
      const obj = {};
      headers.forEach((h, i) => { if (h && !blocked.test(h)) obj[h] = (r[i] || "").trim(); });
      return obj;
    });
}

// Turns "2026-11-22" into a date in local time (avoids off-by-one-day time-zone bugs).
function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Turns a Schedule row into a game object the rest of the app uses.
function toGame(row) {
  const s1 = row.Team1Score, s2 = row.Team2Score;
  const played = s1 !== "" && s2 !== "" && !isNaN(s1) && !isNaN(s2);
  return {
    id: row.GameID,
    date: parseDate(row.Date),
    dateText: row.Date,
    time: row.Time,
    court: row.Court,
    team1: row.Team1,
    team2: row.Team2,
    score1: played ? Number(s1) : null,
    score2: played ? Number(s2) : null,
    played: played,
    stage: row.Stage || "Regular season"
  };
}

// Downloads every tab the app needs, as plain rows: {teams, schedule, settings, stats}.
async function loadSheetRows(config) {
  const get = async url => {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Couldn't load the sheet (" + res.status + ")");
    return parseCSV(await res.text());
  };
  const [teams, schedule, settings, stats] = await Promise.all([
    get(config.sheets.teams), get(config.sheets.schedule), get(config.sheets.settings),
    get(config.sheets.stats).catch(() => null)   // scores and standings still work if player stats can't load
  ]);
  return { teams, schedule, settings, stats };
}

// Turns the rows into the league: {teams, games, settings, stats}.
function buildLeague(teamRows, scheduleRows, settingsRows, statRows) {
  const settings = {};
  settingsRows.forEach(r => { settings[r.Key] = r.Value; });
  return {
    // Color is optional: add a "Color" column to the Teams tab (e.g. #1e88e5) to pick a team's color.
    teams: teamRows.filter(t => t.Code).map(t => ({ code: t.Code, name: t.Name, shul: t.Shul, color: t.Color || "" })),
    games: scheduleRows.filter(r => r.GameID && r.Date).map(toGame),
    settings: settings,
    stats: statRows || []
  };
}

// Lets the test script use these functions too (ignored in the browser).
if (typeof module !== "undefined") module.exports = { parseCSV, toGame, buildLeague };
