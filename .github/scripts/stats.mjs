// Generates on-brand GitHub stats SVGs for the profile README.
// Zero dependencies (Node 20+). Usage:
//   GITHUB_TOKEN=... node .github/scripts/stats.mjs [--login swadesh-231] [--out assets/stats]
//   node .github/scripts/stats.mjs --mock data.json      (render from a saved GraphQL response)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const LOGIN = arg("--login", process.env.GH_LOGIN || "swadesh-231");
const OUT = arg("--out", "assets/stats");
const MOCK = arg("--mock");
const EXCLUDE = new Set(["HTML", "CSS", "SCSS", "Jupyter Notebook", "Makefile", "Batchfile"]);

const P = {
  void: "#06070B", night: "#0B0D14", line: "#342C1C", slate: "#6F7286", ivory: "#EFE5D0", ivory2: "#B7AC95",
  gold: "#A8822F", gold2: "#D6B45C", gold3: "#F1D88E", saffron: "#D2792A", crimson2: "#AE3A3F",
  indigo: "#231F5E", indigo2: "#352F86", peacock: "#0E6A82", peacock2: "#1A9BAE", glow: "#5FD3D0", emerald: "#14715A",
};
const LANG_COLORS = [P.gold2, P.peacock2, P.saffron, P.crimson2, P.emerald, P.indigo2, P.slate];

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
const font = (file, weight) =>
  `@font-face{font-family:'Silk';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(join(here, file)).toString("base64")}) format('woff2');}`;
const FONTS = font("silkscreen-latin-400-normal.woff2", 400) + font("silkscreen-latin-700-normal.woff2", 700);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = n => n.toLocaleString("en-US");

function frame(w, h, body, title) {
  const corner = (x, y) => `<rect x="${x}" y="${y}" width="12" height="12" fill="${P.gold2}"/><rect x="${x + 4}" y="${y + 4}" width="4" height="4" fill="${P.night}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${FONTS}
text{font-family:'Silk',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}
.k{font-size:16px;letter-spacing:3px;fill:${P.slate}}
.l{font-size:18px;letter-spacing:2px;fill:${P.ivory2}}
</style>
<defs><radialGradient id="neb" cx="85%" cy="0%" r="80%"><stop offset="0" stop-color="${P.indigo}" stop-opacity=".55"/><stop offset="1" stop-color="${P.indigo}" stop-opacity="0"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="${P.night}"/><rect width="${w}" height="${h}" fill="url(#neb)"/>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="${P.line}" stroke-width="2"/>
${corner(0, 0)}${corner(w - 12, 0)}${corner(0, h - 12)}${corner(w - 12, h - 12)}
${body}</svg>`;
}

export function statsSvg(s) {
  const cells = [
    ["CONTRIBUTIONS", fmt(s.total), "LAST 12 MONTHS"],
    ["CURRENT STREAK", `${s.current}`, s.current === 1 ? "DAY" : "DAYS"],
    ["LONGEST STREAK", `${s.longest}`, s.longest === 1 ? "DAY" : "DAYS"],
    ["PUBLIC REPOS", fmt(s.repos), `${fmt(s.commits)} COMMITS · ${fmt(s.prs)} PRS`],
  ];
  const body = cells.map(([label, val, sub], i) => {
    const x = 48 + (i % 2) * 368, y = 92 + Math.floor(i / 2) * 150;
    return `<rect x="${x}" y="${y - 4}" width="10" height="10" fill="${P.saffron}"/>
<text x="${x + 22}" y="${y + 6}" class="k" style="fill:${P.gold2}">${label}</text>
<text x="${x}" y="${y + 70}" style="font-size:52px;font-weight:700;fill:${P.ivory}">${esc(val)}</text>
<text x="${x}" y="${y + 100}" class="k">${esc(sub)}</text>`;
  }).join("\n");
  const head = `<text x="48" y="52" class="k">GITHUB · ${esc(LOGIN.toUpperCase())}</text>
<rect x="48" y="226" width="704" height="2" fill="${P.line}"/>`;
  return frame(800, 400, head + body, `GitHub stats: ${s.total} contributions in the last year, current streak ${s.current} days, longest streak ${s.longest} days, ${s.repos} public repositories`);
}

export function langsSvg(s) {
  // mosaic bar: 32 x 3 squares, allocated by share (largest remainder)
  const N = 32, raw = s.langs.map(l => (l.pct / 100) * N);
  const alloc = raw.map(Math.floor);
  let left = N - alloc.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) alloc[i]++; });
  let col = 0, squares = "";
  alloc.forEach((n, li) => { for (let k = 0; k < n; k++, col++) for (let r = 0; r < 3; r++)
    squares += `<rect x="${48 + col * 22}" y="${84 + r * 22}" width="18" height="18" fill="${LANG_COLORS[li % LANG_COLORS.length]}" opacity="${r === 1 ? 1 : 0.82}"/>`; });
  const legend = s.langs.map((l, i) => {
    const x = 48 + (i % 2) * 368, y = 186 + Math.floor(i / 2) * 64;
    return `<rect x="${x}" y="${y}" width="18" height="18" fill="${LANG_COLORS[i % LANG_COLORS.length]}"/>
<text x="${x + 32}" y="${y + 16}" class="l" style="fill:${P.ivory}">${esc(l.name.toUpperCase())}</text>
<text x="${x + 330}" y="${y + 16}" class="l" text-anchor="end">${l.pct.toFixed(1)}%</text>`;
  }).join("\n");
  const head = `<text x="48" y="52" class="k">LANGUAGES · BY CODE SIZE</text>`;
  return frame(800, 400, head + squares + legend, "Languages by code size: " + s.langs.map(l => `${l.name} ${l.pct.toFixed(1)}%`).join(", "));
}

export function activitySvg(s) {
  const counts = s.weeks.flatMap(w => w.contributionDays.map(d => d.contributionCount)).filter(c => c > 0).sort((a, b) => a - b);
  const q = p => counts.length ? counts[Math.min(counts.length - 1, Math.floor(p * counts.length))] : 1;
  const th = [q(0.25), q(0.5), q(0.75), q(0.95)];
  const scale = [P.void, P.indigo, P.peacock, P.peacock2, P.glow, P.gold2];
  const level = c => c === 0 ? 0 : c <= th[0] ? 1 : c <= th[1] ? 2 : c <= th[2] ? 3 : c <= th[3] ? 4 : 5;
  const S = 22, G = 4, X0 = 96, Y0 = 92;
  let cells = "", months = "", lastMonth = -1;
  s.weeks.forEach((w, wi) => {
    w.contributionDays.forEach(d => {
      const L = level(d.contributionCount);
      cells += `<rect x="${X0 + wi * (S + G)}" y="${Y0 + d.weekday * (S + G)}" width="${S}" height="${S}" fill="${scale[L]}"${L === 0 ? ` stroke="#161925" stroke-width="2"` : ""}><title>${d.date}: ${d.contributionCount}</title></rect>`;
    });
    const m = new Date(w.contributionDays[0].date + "T00:00:00Z").getUTCMonth();
    if (m !== lastMonth && wi < s.weeks.length - 2) {
      months += `<text x="${X0 + wi * (S + G)}" y="${Y0 - 14}" class="k">${"JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ")[m]}</text>`;
      lastMonth = m;
    }
  });
  const days = ["MON", "WED", "FRI"].map((t, i) => `<text x="48" y="${Y0 + (1 + i * 2) * (S + G) + 16}" class="k">${t}</text>`).join("");
  const W = X0 + s.weeks.length * (S + G) - G + 48, H = 360;
  const LX = W - 48 - 64;
  const legend = scale.map((c, i) => `<rect x="${LX - (scale.length - i) * 30}" y="${H - 52}" width="22" height="22" fill="${c}"${i === 0 ? ` stroke="#161925" stroke-width="2"` : ""}/>`).join("");
  const foot = `<text x="48" y="${H - 34}" class="l"><tspan style="fill:${P.gold2}">${fmt(s.total)}</tspan> CONTRIBUTIONS IN THE LAST YEAR</text>
<text x="${LX - scale.length * 30 - 16}" y="${H - 34}" class="k" text-anchor="end">LESS</text>${legend}<text x="${W - 48}" y="${H - 34}" class="k" text-anchor="end">MORE</text>
<text x="48" y="44" class="k">CONTRIBUTION MOSAIC · ${esc(LOGIN.toUpperCase())}</text>`;
  return frame(W, H, months + days + cells + foot, `Contribution calendar: ${s.total} contributions in the last year`);
}

export function placeholder(w, h, label) {
  return frame(w, h, `<text x="${w / 2}" y="${h / 2}" class="k" text-anchor="middle" style="fill:${P.gold2}">${esc(label)}</text>
<text x="${w / 2}" y="${h / 2 + 32}" class="k" text-anchor="middle">GENERATED BY THE PROFILE-STATS WORKFLOW</text>`, label);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true });
  if (process.argv.includes("--placeholders")) {
    writeFileSync(join(OUT, "stats.svg"), placeholder(800, 400, "SYNCING WITH GITHUB"));
    writeFileSync(join(OUT, "languages.svg"), placeholder(800, 400, "SYNCING WITH GITHUB"));
    writeFileSync(join(OUT, "activity.svg"), placeholder(1522, 360, "SYNCING WITH GITHUB"));
  } else {
    const s = summarize(await load());
    writeFileSync(join(OUT, "stats.svg"), statsSvg(s));
    writeFileSync(join(OUT, "languages.svg"), langsSvg(s));
    writeFileSync(join(OUT, "activity.svg"), activitySvg(s));
    console.log(`ok: ${s.total} contributions, streak ${s.current}/${s.longest}, ${s.repos} repos, langs ${s.langs.map(l => l.name).join(",")}`);
  }
}
