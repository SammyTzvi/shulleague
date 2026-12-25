// leaders.js: adds up the Stats tab into season totals for each player.

// One entry per player: {key, name, label, team, gp, pts, threes, ft, fouls, avg, log}.
// label is the name with the jersey number in front, e.g. "#18 Schwartz".
// log has one line per game: {date, pts, threes, ft, fouls}.
// A player is the same FirstName + LastName on the same team.
function calculatePlayers(statRows) {
  const players = new Map();
  const num = v => Number(v) || 0;
  statRows.forEach(r => {
    if (!r.Team || !(r.LastName || r.FirstName)) return;
    const key = [r.Team, r.FirstName, r.LastName].join("|").toLowerCase();
    if (!players.has(key)) {
      players.set(key, { key, first: r.FirstName || "", last: r.LastName || r.FirstName, team: r.Team,
                         games: new Set(), pts: 0, threes: 0, ft: 0, fouls: 0, log: [] });
    }
    const p = players.get(key);
    p.games.add(r.Date + "|" + r.GameID);
    const line = { date: r.Date, jersey: r.Jersey || "", pts: num(r.Points), threes: num(r.ThreesMade), ft: num(r.FreeThrowsMade), fouls: num(r.Fouls) };
    p.log.push(line);
    p.pts += line.pts;
    p.threes += line.threes;
    p.ft += line.ft;
    p.fouls += line.fouls;
  });

  const list = [...players.values()];
  const sameLast = {};
  list.forEach(p => { const k = p.last.toLowerCase(); sameLast[k] = (sameLast[k] || 0) + 1; });
  return list.map(p => {
    // Last name only, unless someone else in the league shares it.
    const shared = sameLast[p.last.toLowerCase()] > 1;
    const name = !shared ? p.last : p.first && p.first !== p.last ? `${p.first} ${p.last}` : `${p.last} (${p.team})`;
    const gp = p.games.size;
    const number = usualNumber(p.log);
    const label = number && !name.startsWith("#") ? `#${number} ${name}` : name;
    return { key: p.key, log: p.log, name, label, team: p.team, gp, pts: p.pts, threes: p.threes, ft: p.ft, fouls: p.fouls, avg: p.pts / gp };
  });
}

// The jersey number worn in the most games, or the latest of them if it's a tie. "" if none was written down.
function usualNumber(log) {
  const worn = log.filter(x => x.jersey).sort((a, b) => b.date.localeCompare(a.date)).map(x => x.jersey);
  const times = n => worn.filter(x => x === n).length;
  return worn.reduce((best, n) => times(n) > times(best) ? n : best, worn[0] || "");
}

// Players ranked by one stat, best first. Equal numbers share a rank (1, 2, 2, 4).
function rankPlayers(players, stat, minGames) {
  const shown = p => stat === "avg" ? p.avg.toFixed(1) : String(p[stat]);
  const list = players
    .filter(p => p[stat] > 0 && p.gp >= (minGames || 1))
    .sort((a, b) => Number(shown(b)) - Number(shown(a)) || a.gp - b.gp || a.name.localeCompare(b.name));
  let rank = 0;
  return list.map((p, i) => {
    if (!i || shown(p) !== shown(list[i - 1])) rank = i + 1;
    return Object.assign({}, p, { rank, value: shown(p) });
  });
}

// Lets the test script use these functions too (ignored in the browser).
if (typeof module !== "undefined") module.exports = { calculatePlayers, rankPlayers };
