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

export function overviewSvg(s, t) {
  // One card: key numbers on the left, language split on the right.
  const W = 1200, H = 340, X = 44, MID = 560;
  const cells = [
    ["CONTRIBUTIONS", fmt(s.total), "last 12 months"],
    ["COMMITS", fmt(s.commits), `${fmt(s.prs)} pull requests`],
    ["PUBLIC REPOS", fmt(s.repos), "owned, non-fork"],
    ["LONGEST STREAK", `${s.longest}`, `current · ${s.current} ${s.current === 1 ? "day" : "days"}`],
  ];
  const nums = cells.map(([label, val, sub], i) => {
    const x = X + (i % 2) * 250, y = 112 + Math.floor(i / 2) * 118;
    return `<text x="${x}" y="${y}" class="label">${label}</text>
<text x="${x}" y="${y + 50}" style="font-size:44px;font-weight:600;letter-spacing:-1.4px">${esc(val)}</text>
<text x="${x}" y="${y + 76}" class="mono" style="font-size:14px;fill:${t.fg3}">${esc(sub)}</text>`;
  }).join("\n");

  const LX = MID + 48, BW = W - LX - X;
  const colors = [t.accent, t.fg, t.fg2, t.fg3, t.scale[2], t.scale[1]];
  let x = LX, bar = "";
  s.langs.forEach((l, i) => {
    const w = Math.max(3, (l.pct / 100) * BW - 4);
    bar += `<rect x="${x.toFixed(1)}" y="104" width="${w.toFixed(1)}" height="12" rx="3" fill="${colors[i % colors.length]}"/>`;
    x += (l.pct / 100) * BW;
  });
  const legend = s.langs.map((l, i) => {
    const lx = LX + (i % 2) * (BW / 2 + 12), ly = 168 + Math.floor(i / 2) * 52;
    return `<rect x="${lx}" y="${ly - 11}" width="11" height="11" rx="2.5" fill="${colors[i % colors.length]}"/>
<text x="${lx + 24}" y="${ly}" style="font-size:18px;font-weight:500">${esc(l.name)}</text>
<text x="${lx + BW / 2 - 36}" y="${ly}" class="mono" text-anchor="end" style="font-size:15px;fill:${t.fg3}">${l.pct.toFixed(1)}%</text>`;
  }).join("\n");

  const head = `<text x="${X}" y="60" class="label" style="fill:${t.accent}">GITHUB · LAST 12 MONTHS</text>
<text x="${LX}" y="60" class="label" style="fill:${t.accent}">LANGUAGES · BY CODE SIZE</text>
<line x1="${MID}" y1="44" x2="${MID}" y2="${H - 44}" stroke="${t.border}"/>
<line x1="${X}" y1="${112 + 96}" x2="${MID - 48}" y2="${112 + 96}" stroke="${t.grid}"/>`;
  return svg(W, H, t, card(W, H, t, 20) + head + nums + bar + legend,
    `GitHub overview: ${s.total} contributions and ${s.commits} commits in the last year, ${s.repos} public repositories, longest streak ${s.longest} days. Languages: ` +
    s.langs.map(l => `${l.name} ${l.pct.toFixed(1)}%`).join(", "));
}

export function placeholder(w, h, label, t) {
  return svg(w, h, t, card(w, h, t, 16) + `<text x="${w / 2}" y="${h / 2}" class="label" text-anchor="middle">${esc(label)}</text>`, label);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true });
  const write = (name, fn) => { for (const [mode, t] of Object.entries(THEMES)) writeFileSync(join(OUT, `${name}${mode === "dark" ? "" : "-light"}.svg`), fn(t)); };
  if (process.argv.includes("--placeholders")) {
    write("overview", t => placeholder(1200, 340, "SYNCING WITH GITHUB", t));
  } else {
    const s = summarize(await load());
    write("overview", t => overviewSvg(s, t));
    console.log(`ok: ${s.total} contributions, streak ${s.current}/${s.longest}, ${s.repos} repos, langs ${s.langs.map(l => l.name).join(",")}`);
  }
}
