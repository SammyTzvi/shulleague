// standings.js: works out the standings from the regular-season scores.
//
// The league's rules during the regular season, in order:
//   1. Best winning percentage (a tie counts as half a win).
//   2. If teams are tied: fewest points against.
//   3. Still tied (rare): alphabetical by team code, marked with a note.
//
// The commissioner only uses head-to-head at playoff time. For playoff seeding, call
// calculateStandings(teams, games, { headToHead: true }), which adds a step before points against:
// the tied teams' record in games against each other. Whenever it splits a big tie into smaller
// ties, the rules start again for each smaller group. It is only used when every tied team has
// played at least one game against the others in the group, otherwise it is skipped.

function calculateStandings(teams, games, { headToHead = false } = {}) {
  const results = games.filter(g => g.played && g.stage === "Regular season");

  // 1. Add up each team's record.
  const table = {};
  teams.forEach(t => {
    table[t.code] = { code: t.code, name: t.name, gp: 0, w: 0, l: 0, t: 0, pf: 0, pa: 0, note: "" };
  });
  results.forEach(g => {
    const a = table[g.team1], b = table[g.team2];
    if (!a || !b) return; // unknown team code in the sheet: ignore that game
    a.gp++; b.gp++;
    a.pf += g.score1; a.pa += g.score2;
    b.pf += g.score2; b.pa += g.score1;
    if (g.score1 > g.score2) { a.w++; b.l++; }
    else if (g.score1 < g.score2) { b.w++; a.l++; }
    else { a.t++; b.t++; }
  });
  const rows = Object.values(table);
  rows.forEach(r => { r.pct = pct(r.w, r.t, r.gp); });

  // 2. Sort: group by winning percentage, then break ties within each group.
  const ordered = [];
  splitBy(rows, r => r.pct, true).forEach(group => ordered.push(...breakTie(group, results, headToHead)));
  ordered.forEach((r, i) => { r.seed = i + 1; });
  return ordered;
}

// Winning percentage, with ties worth half a win. A team with no games counts as 0.
function pct(w, t, gp) {
  return gp ? (w + t / 2) / gp : 0;
}

// Puts tied teams in order using the tie-breakers.
function breakTie(group, results, headToHead) {
  if (group.length === 1) return group;
  const codes = new Set(group.map(r => r.code));

  // Playoff seeding only: record in games between the tied teams.
  const h2h = {};
  group.forEach(r => { h2h[r.code] = { w: 0, t: 0, gp: 0 }; });
  results.forEach(g => {
    if (!codes.has(g.team1) || !codes.has(g.team2)) return;
    h2h[g.team1].gp++; h2h[g.team2].gp++;
    if (g.score1 > g.score2) h2h[g.team1].w++;
    else if (g.score1 < g.score2) h2h[g.team2].w++;
    else { h2h[g.team1].t++; h2h[g.team2].t++; }
  });
  const everyonePlayed = group.every(r => h2h[r.code].gp > 0);
  if (headToHead && everyonePlayed) {
    const parts = splitBy(group, r => pct(h2h[r.code].w, h2h[r.code].t, h2h[r.code].gp), true);
    if (parts.length > 1) {
      group.forEach(r => { r.note = "Tie-breaker: head-to-head"; });
      return parts.flatMap(p => breakTie(p, results, headToHead));
    }
  }

  // Fewest points against.
  const parts = splitBy(group, r => r.pa, false);
  if (parts.length > 1) {
    group.forEach(r => { r.note = "Tie-breaker: points against"; });
    return parts.flatMap(p => breakTie(p, results, headToHead));
  }

  // Nothing separates them.
  group.forEach(r => { r.note = "Still tied after tie-breakers"; });
  return group.slice().sort((a, b) => a.code.localeCompare(b.code));
}

// Sorts rows by a number and groups equal values together.
// highFirst = true puts the biggest number first.
function splitBy(rows, valueOf, highFirst) {
  const sorted = rows.slice().sort((a, b) => highFirst ? valueOf(b) - valueOf(a) : valueOf(a) - valueOf(b));
  const groups = [];
  sorted.forEach(r => {
    const last = groups[groups.length - 1];
    if (last && Math.abs(valueOf(last[0]) - valueOf(r)) < 1e-9) last.push(r);
    else groups.push([r]);
  });
  return groups;
}

if (typeof module !== "undefined") module.exports = { calculateStandings };
