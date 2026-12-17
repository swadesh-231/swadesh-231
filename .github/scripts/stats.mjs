// Generates on-brand GitHub stats SVGs (dark + light) for the profile README.
// Zero dependencies (Node 20+). Usage:
//   GITHUB_TOKEN=... node .github/scripts/stats.mjs [--login swadesh-231] [--out assets/stats]
//   node .github/scripts/stats.mjs --mock data.json      (render from a saved GraphQL response)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { THEMES, svg, card, esc } from "./theme.mjs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const LOGIN = arg("--login", process.env.GH_LOGIN || "swadesh-231");
const OUT = arg("--out", "assets/stats");
const MOCK = arg("--mock");
const EXCLUDE = new Set(["HTML", "CSS", "SCSS", "Jupyter Notebook", "Makefile", "Batchfile"]);

// ---------------------------------------------------------------- data
const QUERY = `query($login:String!, $cursor:String){
  user(login:$login){
    repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100, after:$cursor){
      totalCount
      pageInfo{ hasNextPage endCursor }
      nodes{ name languages(first:10, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name } } } }
    }
    contributionsCollection{
      totalCommitContributions
      totalPullRequestContributions
      contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount weekday } } }
    }
  }
}`;

async function gql(variables) {
  const token = process.env.STATS_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Set GITHUB_TOKEN (or STATS_TOKEN).");
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-stats" },
    body: JSON.stringify({ query: QUERY, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || json));
  return json.data.user;
}

async function load() {
  if (MOCK) return JSON.parse(readFileSync(MOCK, "utf8"));
  let cursor = null, first = null; const nodes = [];
  do {
    const u = await gql({ login: LOGIN, cursor });
    first ??= u;
    nodes.push(...u.repositories.nodes);
    cursor = u.repositories.pageInfo.hasNextPage ? u.repositories.pageInfo.endCursor : null;
  } while (cursor);
  first.repositories.nodes = nodes;
  return first;
}

export function summarize(user, today = new Date()) {
  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
  const todayIso = today.toISOString().slice(0, 10);
  const past = days.filter(d => d.date <= todayIso);
  let longest = 0, run = 0;
  for (const d of past) { run = d.contributionCount > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
  let current = 0, i = past.length - 1;
  if (i >= 0 && past[i].contributionCount === 0) i--;            // today not counted yet: don't break the streak
  for (; i >= 0 && past[i].contributionCount > 0; i--) current++;

  const bytes = new Map();
  for (const r of user.repositories.nodes)
    for (const e of r.languages.edges)
      if (!EXCLUDE.has(e.node.name)) bytes.set(e.node.name, (bytes.get(e.node.name) || 0) + e.size);
  const total = [...bytes.values()].reduce((a, b) => a + b, 0) || 1;
  let langs = [...bytes.entries()].sort((a, b) => b[1] - a[1]).map(([name, b]) => ({ name, pct: (b / total) * 100 }));
  if (langs.length > 6) {
    const rest = langs.slice(5).reduce((a, l) => a + l.pct, 0);
    langs = [...langs.slice(0, 5), { name: "Other", pct: rest }];
  }
  return {
    total: user.contributionsCollection.contributionCalendar.totalContributions,
    commits: user.contributionsCollection.totalCommitContributions,
    prs: user.contributionsCollection.totalPullRequestContributions,
    repos: user.repositories.totalCount,
    current, longest, langs,
    weeks: user.contributionsCollection.contributionCalendar.weeks,
  };
}

// ---------------------------------------------------------------- svg
const fmt = n => n.toLocaleString("en-US");

export function statsSvg(s, t) {
  const W = 600, H = 320, X = 36;
  const cells = [
    ["CONTRIBUTIONS", fmt(s.total), "last 12 months"],
    ["PUBLIC REPOS", fmt(s.repos), `${fmt(s.commits)} commits · ${fmt(s.prs)} PRs`],
    ["CURRENT STREAK", `${s.current}`, s.current === 1 ? "day" : "days"],
    ["LONGEST STREAK", `${s.longest}`, s.longest === 1 ? "day" : "days"],
  ];
  const body = cells.map(([label, val, sub], i) => {
    const x = X + (i % 2) * 270, y = 92 + Math.floor(i / 2) * 112;
    return `<text x="${x}" y="${y}" class="label">${label}</text>
<text x="${x}" y="${y + 48}" style="font-size:42px;font-weight:600;letter-spacing:-1.2px">${esc(val)}</text>
<text x="${x}" y="${y + 74}" class="mono" style="font-size:14px;fill:${t.fg3}">${esc(sub)}</text>`;
  }).join("\n");
  const head = `<text x="${X}" y="50" class="label" style="fill:${t.accent}">GITHUB · ${esc(LOGIN.toUpperCase())}</text>
<line x1="${X}" y1="${92 + 92}" x2="${W - X}" y2="${92 + 92}" stroke="${t.grid}"/>`;
  return svg(W, H, t, card(W, H, t, 16) + head + body,
    `GitHub stats: ${s.total} contributions in the last year, current streak ${s.current} days, longest streak ${s.longest} days, ${s.repos} public repositories`);
}

export function langsSvg(s, t) {
  const W = 600, H = 320, X = 36, BW = W - X * 2;
  const colors = [t.accent, t.fg, t.fg2, t.fg3, t.scale[2], t.border];
  let x = X, bar = "";
  s.langs.forEach((l, i) => {
    const w = Math.max(2, (l.pct / 100) * BW - 3);
    bar += `<rect x="${x}" y="78" width="${w}" height="10" rx="2" fill="${colors[i % colors.length]}"/>`;
    x += (l.pct / 100) * BW;
  });
  const legend = s.langs.map((l, i) => {
    const lx = X + (i % 2) * 270, ly = 136 + Math.floor(i / 2) * 52;
    return `<rect x="${lx}" y="${ly - 10}" width="10" height="10" rx="2" fill="${colors[i % colors.length]}"/>
<text x="${lx + 22}" y="${ly}" style="font-size:17px;font-weight:500">${esc(l.name)}</text>
<text x="${lx + 240}" y="${ly}" class="mono" text-anchor="end" style="font-size:14px;fill:${t.fg3}">${l.pct.toFixed(1)}%</text>`;
  }).join("\n");
  const head = `<text x="${X}" y="50" class="label" style="fill:${t.accent}">LANGUAGES · BY CODE SIZE</text>`;
  return svg(W, H, t, card(W, H, t, 16) + head + bar + legend,
    "Languages by code size: " + s.langs.map(l => `${l.name} ${l.pct.toFixed(1)}%`).join(", "));
}

export function activitySvg(s, t) {
  // Weekly contributions as a smooth area chart (the calendar already appears on the GitHub profile).
  const W = 1200, H = 360, L = 72, R = 36, T = 96, B = 64;
  const weeks = s.weeks.map(w => ({ date: w.contributionDays[0].date, n: w.contributionDays.reduce((a, d) => a + d.contributionCount, 0) }));
  const max = Math.max(...weeks.map(w => w.n), 1);
  const step = max <= 20 ? 5 : max <= 50 ? 10 : max <= 100 ? 25 : max <= 200 ? 50 : 100;
  const top = Math.ceil(max / step) * step;
  const cw = W - L - R, ch = H - T - B;
  const pts = weeks.map((w, i) => [L + (i / (weeks.length - 1)) * cw, T + ch - (w.n / top) * ch]);
  // Catmull-Rom → cubic Bézier, clamped so the curve never dips below zero.
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c = (v) => Math.min(T + ch, v);
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${c(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)}, ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${c(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const area = `${d} L${pts.at(-1)[0].toFixed(1)} ${T + ch} L${pts[0][0].toFixed(1)} ${T + ch} Z`;
  let grid = "";
  for (let v = 0; v <= top; v += step) {
    const y = T + ch - (v / top) * ch;
    grid += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="${t.grid}"${v ? ` stroke-dasharray="3 5"` : ""}/><text x="${L - 14}" y="${(y + 4).toFixed(1)}" class="label" text-anchor="end">${v}</text>`;
  }
  let months = "", last = -1;
  weeks.forEach((w, i) => {
    const m = new Date(w.date + "T00:00:00Z").getUTCMonth();
    if (m !== last && i < weeks.length - 2 && i > 0) { months += `<text x="${pts[i][0].toFixed(1)}" y="${H - B + 28}" class="label" text-anchor="middle">${"JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ")[m]}</text>`; }
    last = m;
  });
  const peak = weeks.reduce((a, w, i) => (w.n > weeks[a].n ? i : a), 0);
  const [px, py] = pts[peak];
  const peakLabel = `peak · ${weeks[peak].n}/wk`;
  const anchor = px > W - 200 ? "end" : "start";
  const marks = `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="${t.bg}" stroke="${t.accent}" stroke-width="2.5"/>
<text x="${(px + (anchor === "end" ? -12 : 12)).toFixed(1)}" y="${(py - 10).toFixed(1)}" class="mono" text-anchor="${anchor}" style="font-size:13px;fill:${t.fg2}">${peakLabel}</text>
<circle cx="${pts.at(-1)[0].toFixed(1)}" cy="${pts.at(-1)[1].toFixed(1)}" r="4" fill="${t.accent}"/>`;
  const avg = (s.total / weeks.length).toFixed(1);
  const head = `<text x="36" y="50" class="label" style="fill:${t.accent}">CONTRIBUTIONS PER WEEK · LAST 12 MONTHS</text>
<text x="${W - 36}" y="50" class="mono" text-anchor="end" style="font-size:14px;fill:${t.fg3}"><tspan style="fill:${t.fg};font-weight:500">${fmt(s.total)}</tspan> total · <tspan style="fill:${t.fg};font-weight:500">${avg}</tspan> avg/wk</text>`;
  const defs = `<defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.accent}" stop-opacity=".28"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></linearGradient></defs>`;
  return svg(W, H, t, card(W, H, t, 20) + defs + head + grid + months +
    `<path d="${area}" fill="url(#ag)"/><path d="${d}" fill="none" stroke="${t.accent}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` + marks,
    `Weekly contributions over the last year: ${s.total} total, peak ${weeks[peak].n} in one week`);
}

export function placeholder(w, h, label, t) {
  return svg(w, h, t, card(w, h, t, 16) + `<text x="${w / 2}" y="${h / 2}" class="label" text-anchor="middle">${esc(label)}</text>`, label);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true });
  const write = (name, fn) => { for (const [mode, t] of Object.entries(THEMES)) writeFileSync(join(OUT, `${name}${mode === "dark" ? "" : "-light"}.svg`), fn(t)); };
  if (process.argv.includes("--placeholders")) {
    write("stats", t => placeholder(600, 320, "SYNCING WITH GITHUB", t));
    write("languages", t => placeholder(600, 320, "SYNCING WITH GITHUB", t));
  } else {
    const s = summarize(await load());
    write("stats", t => statsSvg(s, t));
    write("languages", t => langsSvg(s, t));
    write("activity", t => activitySvg(s, t));
    console.log(`ok: ${s.total} contributions, streak ${s.current}/${s.longest}, ${s.repos} repos, langs ${s.langs.map(l => l.name).join(",")}`);
  }
}
