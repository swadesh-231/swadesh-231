// Generates on-brand GitHub stats SVGs (dark + light) for the profile README.
// Zero dependencies (Node 20+). Usage:
//   GITHUB_TOKEN=... node .github/scripts/stats.mjs [--login swadesh-231] [--out assets/stats]
//   node .github/scripts/stats.mjs --mock data.json      (render from a saved GraphQL response)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { THEMES, svg, card, esc, measure } from "./theme.mjs";
import { logo, glyph } from "./brand.mjs";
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

const LANG_LOGO = { TypeScript: "typescript", Java: "java", JavaScript: "javascript", Python: "python", Shell: "bash", Go: "go", Kotlin: "kotlin" };

export function overviewSvg(s, t) {
  // Left: headline numbers. Right: one row per language with its logo and a share bar.
  const W = 1200, X = 44, MID = 540;
  const langs = s.langs.filter(l => l.name !== "Other").slice(0, 5);
  const rowH = 46, LY = 112;
  const H = Math.max(340, LY + langs.length * rowH + 36);

  const cells = [
    ["CONTRIBUTIONS", fmt(s.total), "last 12 months"],
    ["COMMITS", fmt(s.commits), `${fmt(s.prs)} pull requests`],
    ["PUBLIC REPOS", fmt(s.repos), "owned, non-fork"],
    ["LONGEST STREAK", `${s.longest}d`, `current · ${s.current}d`],
  ];
  const nums = cells.map(([label, val, sub], i) => {
    const x = X + (i % 2) * 236, y = 116 + Math.floor(i / 2) * 116;
    return `<text x="${x}" y="${y}" class="label">${label}</text>
<text x="${x}" y="${y + 50}" style="font-size:44px;font-weight:600;letter-spacing:-1.4px">${esc(val)}</text>
<text x="${x}" y="${y + 76}" class="mono" style="font-size:14px;fill:${t.fg3}">${esc(sub)}</text>`;
  }).join("\n");

  const LX = MID + 48, RX = W - X;
  const nameW = 150, pctW = 64, barX = LX + 34 + nameW, barW = RX - pctW - barX;
  const maxPct = Math.max(...langs.map(l => l.pct));
  const rows = langs.map((l, i) => {
    const y = LY + i * rowH;
    const icon = LANG_LOGO[l.name] && logo(LANG_LOGO[l.name], LX, y - 17, 22, t, t.mode);
    const mark = icon || `<rect x="${LX + 6}" y="${y - 11}" width="10" height="10" rx="2.5" fill="${t.fg3}"/>`;
    const fill = Math.max(4, (l.pct / maxPct) * barW);
    return `${mark}
<text x="${LX + 34}" y="${y}" style="font-size:18px;font-weight:500">${esc(l.name)}</text>
<rect x="${barX}" y="${y - 9}" width="${barW}" height="6" rx="3" fill="${t.grid}"/>
<rect x="${barX}" y="${y - 9}" width="${fill.toFixed(1)}" height="6" rx="3" fill="${i === 0 ? t.accent : t.fg2}"/>
<text x="${RX}" y="${y}" class="mono" text-anchor="end" style="font-size:15px;fill:${i === 0 ? t.fg : t.fg3}">${l.pct.toFixed(1)}%</text>`;
  }).join("\n");

  const gh = glyph("github", X, 44, 18, t.fg);
  const head = `${gh}<text x="${X + 28}" y="58" class="label" style="fill:${t.fg2}">GITHUB · LAST 12 MONTHS</text>
<text x="${LX}" y="58" class="label" style="fill:${t.fg2}">LANGUAGES · BY CODE SIZE</text>
<line x1="${MID}" y1="44" x2="${MID}" y2="${H - 44}" stroke="${t.border}"/>
<line x1="${X}" y1="${116 + 96}" x2="${MID - 48}" y2="${116 + 96}" stroke="${t.grid}"/>`;
  return svg(W, H, t, card(W, H, t, 20) + head + nums + rows,
    `GitHub overview: ${s.total} contributions and ${s.commits} commits in the last year, ${s.repos} public repositories, longest streak ${s.longest} days. Languages: ` +
    s.langs.map(l => `${l.name} ${l.pct.toFixed(1)}%`).join(", "));
}

export function placeholder(w, h, label, t) {
  return svg(w, h, t, card(w, h, t, 16) + `<text x="${w / 2}" y="${h / 2}" class="label" text-anchor="middle">${esc(label)}</text>`, label);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true });
  const write = (name, fn) => { for (const [mode, base] of Object.entries(THEMES)) writeFileSync(join(OUT, `${name}${mode === "dark" ? "" : "-light"}.svg`), fn({ ...base, mode })); };
  if (process.argv.includes("--placeholders")) {
    write("overview", t => placeholder(1200, 340, "SYNCING WITH GITHUB", t));
  } else {
    const s = summarize(await load());
    write("overview", t => overviewSvg(s, t));
    console.log(`ok: ${s.total} contributions, streak ${s.current}/${s.longest}, ${s.repos} repos, langs ${s.langs.map(l => l.name).join(",")}`);
  }
}
