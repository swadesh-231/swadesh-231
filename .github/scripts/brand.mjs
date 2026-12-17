// Renders the static brand SVGs for the profile README (header, section labels,
// link buttons, project cards, stack grid) in dark and light variants.
// Zero dependencies (Node 20+). Usage: node .github/scripts/brand.mjs [--out assets/brand]
// Edit the CONTENT block below, then re-run.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { THEMES, svg, card, wrap, measure, esc } from "./theme.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const OUT = arg("--out", "assets/brand");
const ICONS = JSON.parse(readFileSync(join(here, "icons.json"), "utf8"));

// ================================================================ CONTENT
const PERSON = {
  name: "Swadesh Chatterjee",
  role: "BACKEND · DEVOPS · AI ENGINEER",
  tagline: "Full stack when the product needs it.",
  spec: [
    ["backend", "java · spring boot · kafka"],
    ["devops", "docker · kubernetes · aws"],
    ["ai", "spring ai · rag · agents"],
    ["web", "next.js · react · typescript"],
    ["now", "freelance · learning go"],
  ],
};

const SECTIONS = [["01", "ABOUT"], ["02", "SELECTED WORK"], ["03", "STACK"], ["04", "ACTIVITY"]];

const LINKS = [
  { id: "portfolio", label: "swadesh.dev", icon: "avatar" },
  { id: "linkedin", label: "LinkedIn", icon: "linkedin" },
  { id: "x", label: "@Swadesh072", icon: "x" },
  { id: "leetcode", label: "LeetCode", icon: "leetcode" },
  { id: "resume", label: "Resume", icon: "doc" },
];

export const PROJECTS = [
  { id: "devforge", name: "DevForge", kind: "BACKEND · AI", cta: "SOURCE",
    desc: "Backend for an AI app builder. Users chat with an LLM that generates and edits project files, streamed back to the client over SSE.",
    tags: ["Java 21", "Spring Boot 4", "Spring AI", "PostgreSQL", "JWT"] },
  { id: "compilehub", name: "CompileHub", kind: "INFRA", cta: "SOURCE",
    desc: "Self-hosted, Judge0-compatible code execution engine. Runs untrusted code in Firecracker microVMs or Docker, queued through Redis.",
    tags: ["Node.js", "BullMQ", "Redis", "Docker", "Firecracker", "Prometheus"] },
  { id: "zivo", name: "Zivo", kind: "AI AGENTS", cta: "SOURCE",
    desc: "Turns a one-line idea into a six-screen mobile app design. One agent commits to a direction; a second designs inside an E2B sandbox.",
    tags: ["Next.js", "Inngest AgentKit", "E2B", "Drizzle", "Neon"] },
  { id: "flux", name: "Flux", kind: "AI · FULL STACK", cta: "SOURCE",
    desc: "Agentic app builder. Describe an app in a sentence; Flux plans it, writes the code, renders a live preview and hands you the source.",
    tags: ["Next.js 16", "Prisma 7", "Clerk", "Sandpack", "Gemini"] },
  { id: "mergelens", name: "MergeLens", kind: "DEVTOOLS · AI", cta: "LIVE",
    desc: "AI code reviewer for GitHub pull requests. Sign in with GitHub, connect a repo, and get review comments on every PR.",
    tags: ["Next.js", "TypeScript", "Drizzle", "Neon Postgres", "Better Auth"] },
  { id: "postzen", name: "Postzen", kind: "SAAS", cta: "LIVE",
    desc: "Social media scheduler for X, LinkedIn, Instagram, Facebook and Threads, with AI-assisted drafting and background publishing.",
    tags: ["Next.js 16", "Drizzle", "PostgreSQL", "Inngest", "Vercel AI SDK"] },
];

const STACK = [
  ["BACKEND", [["java", "Java"], ["springboot", "Spring Boot"], ["springsecurity", "Spring Security"], ["hibernate", "Hibernate"], ["kafka", "Kafka"], ["nodejs", "Node.js"]]],
  ["DEVOPS", [["docker", "Docker"], ["kubernetes", "Kubernetes"], ["aws", "AWS"], ["linux", "Linux"], ["jenkins", "Jenkins"], ["githubactions", "Actions"]]],
  ["DATA", [["postgresql", "PostgreSQL"], ["redis", "Redis"], ["mysql", "MySQL"], ["mongodb", "MongoDB"], ["prisma", "Prisma"], ["drizzle", "Drizzle"]]],
  ["AI", [["spring", "Spring AI"], ["rag", "RAG pipelines"], ["agent", "Agents"]]],
  ["FRONTEND", [["nextjs", "Next.js"], ["react", "React"], ["typescript", "TypeScript"], ["tailwind", "Tailwind"]]],
  ["EXPLORING", [["go", "Go", "learning"]]],
];

// ================================================================ logos
// Full-colour logos from devicon (MIT, see logos/LICENSE-devicon). Near-black fills are
// swapped for the theme's foreground in dark mode so they stay visible.
const LOGO_DIR = join(here, "logos");
let logoSeq = 0;
function hexLum(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function logo(name, x, y, size, t, mode) {
  let src;
  try { src = readFileSync(join(LOGO_DIR, `${name}.svg`), "utf8"); } catch { return null; }
  const vb = (src.match(/viewBox="([^"]+)"/) || [, "0 0 128 128"])[1];
  let inner = src.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const pre = `l${++logoSeq}_`;
  inner = inner.replace(/id="([^"]+)"/g, `id="${pre}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${pre}$1)`).replace(/(xlink:)?href="#([^"]+)"/g, `href="#${pre}$2"`);
  if (mode === "dark") inner = inner.replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, (c) => (hexLum(c) < 0.2 ? t.fg : c));
  // Paths with no fill default to black.
  if (mode === "dark") inner = inner.replace(/<path(?![^>]*fill=)/g, `<path fill="${t.fg}"`);
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${vb}">${inner}</svg>`;
}

// ================================================================ glyphs
// Brand logo if we have one, else a single-colour glyph.
function mark(name, x, y, size, t, mode, color = t.fg) {
  const map = { springboot: "spring", springsecurity: "spring", spring: "spring", kafka: "apachekafka", nodejs: "nodejs", aws: "amazonwebservices", tailwind: "tailwindcss", nextjs: "nextjs" };
  if (name === "monogram") return monogram(x, y, size, t);
  if (name === "avatar") return `<defs><clipPath id="av${x}"><circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 2}"/></clipPath></defs><image href="data:image/jpeg;base64,${b64("avatar.jpg")}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#av${x})"/>`;
  // Logos that are mostly black/very dark: use a crisp single-colour mark on dark backgrounds.
  const DARK_MONO = new Set(["kafka", "prisma", "mysql", "nextjs"]);
  if (mode === "dark" && DARK_MONO.has(name)) return glyph(name, x, y, size, color);
  return logo(map[name] || name, x, y, size, t, mode) ?? glyph(name, x, y, size, color).replace("var(--inv)", t.bg);
}

// Draws a 24x24 glyph at (x,y) scaled to `size`.
export function glyph(name, x, y, size, color) {
  const s = size / 24;
  const g = (inner) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
  if (ICONS[name]) return g(`<path d="${ICONS[name].path}" fill="${color}"/>`);
  const stroke = `fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  switch (name) {
    case "globe": return g(`<circle cx="12" cy="12" r="9.5" ${stroke}/><path d="M2.5 12h19M12 2.5c2.8 3 2.8 16 0 19M12 2.5c-2.8 3-2.8 16 0 19" ${stroke}/>`);
    case "doc": return g(`<path d="M14 2.5H6.5a1.5 1.5 0 0 0-1.5 1.5v16a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V7.5z" ${stroke}/><path d="M14 2.5v5h5M8.5 13h7M8.5 17h5" ${stroke}/>`);
    case "linkedin": return g(`<rect x="1.5" y="1.5" width="21" height="21" rx="3" fill="${color}"/><text x="12" y="17.6" text-anchor="middle" style="font-weight:600;font-size:14px;fill:var(--inv)">in</text>`);
    case "aws": return g(`<text x="12" y="16" text-anchor="middle" class="mono" style="font-weight:500;font-size:10.5px;fill:${color}">aws</text><path d="M4 18.5c5 3 11 3 16 0" ${stroke}/>`);
    case "rag": return g(`<ellipse cx="12" cy="5.5" rx="7.5" ry="3" ${stroke}/><path d="M4.5 5.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6M4.5 11.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6" ${stroke}/>`);
    case "agent": return g(`<circle cx="12" cy="5" r="2.6" ${stroke}/><circle cx="5" cy="18.5" r="2.6" ${stroke}/><circle cx="19" cy="18.5" r="2.6" ${stroke}/><path d="M10.7 7.3 6.3 16.2M13.3 7.3l4.4 8.9M7.6 18.5h8.8" ${stroke}/>`);
    default: return "";
  }
}

// Monogram: rounded square, lowercase "sc", accent cursor block.
function monogram(x, y, size, t) {
  const s = size / 64;
  return `<g transform="translate(${x} ${y}) scale(${s})">
<rect width="64" height="64" rx="16" fill="${t.fg}"/>
<text x="11" y="41" class="mono" style="font-weight:500;font-size:25px;fill:${t.bg};letter-spacing:-0.5px">sc</text>
<rect x="44" y="23" width="6" height="20" rx="1.5" fill="${t.accent}"/>
</g>`;
}

// Faint dot grid, fading out toward the bottom-left.
function dots(w, h, t, id) {
  return `<defs><pattern id="d${id}" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="${t.border}"/></pattern>
<radialGradient id="f${id}" cx="88%" cy="10%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="m${id}"><rect width="${w}" height="${h}" fill="url(#f${id})"/></mask></defs>
<rect width="${w}" height="${h}" fill="url(#d${id})" mask="url(#m${id})"/>`;
}

// ================================================================ renderers
const b64 = (f) => readFileSync(join(here, f)).toString("base64");

function header(t) {
  const W = 1200, H = 380, X = 64;
  const pw = 400, px = W - pw;                       // portrait panel, flush right, full height
  const fade = 170;                                  // how far the portrait melts into the card

  // Left column: everything stacked and centred vertically against the card.
  const nameY = 0, roleY = 40, tagY = 84, ruleY = 112, specY = 146;
  const rows = Math.ceil(PERSON.spec.length / 2), rowH = 26;
  const top = 84;                                    // label sits 84px above the name baseline
  const blockH = top + specY + (rows - 1) * rowH;
  const oy = Math.round((H - blockH) / 2) + top;
  const colW = 300;
  const spec = PERSON.spec.map(([k, v], i) => {
    const cx = X + (i % 2) * colW, cy = oy + specY + Math.floor(i / 2) * rowH;
    return `<text x="${cx}" y="${cy}" class="mono" style="font-size:12px;letter-spacing:1.2px;fill:${t.fg3}">${esc(k.toUpperCase())}</text>
<text x="${cx + 74}" y="${cy}" class="mono" style="font-size:13px;fill:${t.fg2}">${esc(v)}</text>`;
  }).join("\n");

  const body = `${card(W, H, t, 20)}
<defs>
<clipPath id="hc"><rect width="${W}" height="${H}" rx="20"/></clipPath>
<linearGradient id="pf" x1="0" x2="1" y1="0" y2="0">
  <stop offset="0" stop-color="${t.bg}" stop-opacity="1"/>
  <stop offset="${(fade / pw).toFixed(3)}" stop-color="${t.bg}" stop-opacity="0"/>
</linearGradient>
<linearGradient id="pb" x1="0" x2="0" y1="0" y2="1">
  <stop offset="0.72" stop-color="${t.bg}" stop-opacity="0"/>
  <stop offset="1" stop-color="${t.bg}" stop-opacity="${t.mode === "dark" ? 0.85 : 0.6}"/>
</linearGradient>
</defs>
<g clip-path="url(#hc)">
${dots(px, H, t, "h")}
<image href="data:image/jpeg;base64,${b64("portrait.jpg")}" x="${px}" y="0" width="${pw}" height="${H}" preserveAspectRatio="xMidYMid slice"${t.mode === "dark" ? ` opacity="0.86"` : ""}/>
<rect x="${px}" y="0" width="${pw}" height="${H}" fill="url(#pf)"/>
<rect x="${px}" y="0" width="${pw}" height="${H}" fill="url(#pb)"/>
</g>
<circle cx="${X + 4}" cy="${oy - 80}" r="4" fill="${t.accent}"/>
<text x="${X + 16}" y="${oy - 76}" class="label">~/swadesh  ·  bengaluru, in</text>
<text x="${X - 2}" y="${oy + nameY}" style="font-size:58px;font-weight:600;letter-spacing:-2px">${esc(PERSON.name)}</text>
<text x="${X}" y="${oy + roleY}" class="mono" style="font-size:14px;letter-spacing:3px;fill:${t.accent}">${esc(PERSON.role)}</text>
<text x="${X}" y="${oy + tagY}" style="font-size:19px;fill:${t.fg2}">${esc(PERSON.tagline)}</text>
<line x1="${X}" y1="${oy + ruleY}" x2="${X + colW * 2 - 40}" y2="${oy + ruleY}" stroke="${t.border}"/>
${spec}
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="20" fill="none" stroke="${t.border}"/>`;
  return svg(W, H, t, body, `${PERSON.name} — Backend, DevOps and AI engineer`);
}

function section(t, [num, title]) {
  const W = 1200, H = 56;
  const end = 64 + measure(title, 18, "mono") + title.length * 2.4 + 24;
  const body = `<text x="0" y="34" class="mono" style="font-size:18px;fill:${t.accent}">${num}</text>
<text x="64" y="34" class="mono" style="font-size:18px;letter-spacing:2.4px;fill:${t.fg2}">${esc(title)}</text>
<line x1="${end}" y1="28.5" x2="${W}" y2="28.5" stroke="${t.border}"/>`;
  return svg(W, H, t, body, `${num} ${title}`);
}

function linkButton(t, l) {
  const H = 52, pad = 20, ic = 20;
  const W = Math.ceil(pad + ic + 12 + measure(l.label, 17, 500) + 14 + 12 + pad);
  const inv = `style="--inv:${t.bg}"`;
  const ax = W - pad - 10;
  const body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="${(H - 1) / 2}" fill="${t.surface}" stroke="${t.border}"/>
<g ${inv}>${mark(l.icon, pad, (H - ic) / 2, ic, t, t.mode)}</g>
<text x="${pad + ic + 12}" y="${H / 2 + 6}" style="font-size:17px;font-weight:500">${esc(l.label)}</text>
<path d="M${ax} ${H / 2 + 5} l10 -10 M${ax + 2} ${H / 2 - 5} h8 v8" fill="none" stroke="${t.fg3}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  return svg(W, H, t, body, l.label);
}

function projectCard(t, p, i) {
  const W = 600, H = 320, X = 36;
  const lines = wrap(p.desc, 19, W - X * 2).slice(0, 3);
  const desc = lines.map((ln, k) => `<text x="${X}" y="${150 + k * 29}" style="font-size:19px;fill:${t.fg2}">${esc(ln)}</text>`).join("\n");
  // chips: one row; tags that would overflow are dropped (they stay in the alt text)
  let cx = X, chips = "";
  const y = H - 36 - 30;
  for (const tag of p.tags) {
    const w = measure(tag, 14, "mono") + 22;
    if (cx + w > W - X) break;
    chips += `<rect x="${cx}" y="${y}" width="${w}" height="30" rx="7" fill="${t.surface}" stroke="${t.border}"/>
<text x="${cx + 11}" y="${y + 20}" class="mono" style="font-size:14px;fill:${t.fg2}">${esc(tag)}</text>`;
    cx += w + 8;
  }
  const ctaW = measure(p.cta, 13, "mono") * 1.15;
  const body = `${card(W, H, t, 16)}
<text x="${X}" y="58" class="label" style="fill:${t.accent}">${String(i + 1).padStart(2, "0")}  ${esc(p.kind)}</text>
<text x="${W - X - 16 - ctaW}" y="58" class="label">${p.cta}</text>
<path d="M${W - X - 11} 59 l10 -10 M${W - X - 9} 49 h8 v8" fill="none" stroke="${t.fg3}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
<text x="${X}" y="108" style="font-size:32px;font-weight:600;letter-spacing:-0.8px">${esc(p.name)}</text>
${desc}
${chips}`;
  return svg(W, H, t, body, `${p.name}: ${p.desc} Built with ${p.tags.join(", ")}.`);
}

const TINT = {
  drizzle: (t) => (t.mode === "dark" ? "#C5F74F" : t.fg),
  rag: (t) => t.accent,
  agent: (t) => t.accent,
};

function stack(t) {
  const W = 1200, X = 48, LW = 170, rowH = 64, tileH = 46, gap = 10;
  let y = 44, body = "";
  for (const [label, items] of STACK) {
    body += `<text x="${X}" y="${y + tileH / 2 + 5}" class="label">${label}</text>`;
    let x = X + LW;
    for (const [icon, name, note] of items) {
      const nw = note ? measure(note, 12, "mono") + 26 : 0;
      const w = 16 + 22 + 10 + measure(name, 16, 500) + 18 + nw;
      body += `<rect x="${x}" y="${y}" width="${w}" height="${tileH}" rx="10" fill="${t.surface}" stroke="${t.border}"${note ? ` stroke-dasharray="4 4"` : ""}/>${note ? `<text x="${x + w - nw + 6}" y="${y + tileH / 2 + 4}" class="mono" style="font-size:12px;fill:${t.accent}">${note}</text>` : ""}
${mark(icon, x + 16, y + (tileH - 22) / 2, 22, t, t.mode, TINT[icon]?.(t) ?? t.fg)}
<text x="${x + 16 + 22 + 10}" y="${y + tileH / 2 + 6}" style="font-size:16px;font-weight:500">${esc(name)}</text>`;
      x += w + gap;
    }
    y += rowH;
  }
  const H = y + 44 - (rowH - tileH);
  const rules = STACK.slice(1).map((_, i) => `<line x1="${X}" y1="${44 + (i + 1) * rowH - (rowH - tileH) / 2}" x2="${W - X}" y2="${44 + (i + 1) * rowH - (rowH - tileH) / 2}" stroke="${t.grid}"/>`).join("");
  return svg(W, H, t, `${card(W, H, t, 20)}${rules}${body}`,
    "Tech stack. " + STACK.map(([l, it]) => `${l}: ${it.map((x) => x[1]).join(", ")}`).join(". "));
}

// ================================================================ main
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true });
  let n = 0;
  const put = (name, s) => { writeFileSync(join(OUT, name), s); n++; };
  for (const [mode, base] of Object.entries(THEMES)) {
    const t = { ...base, mode };
    const sfx = mode === "dark" ? "" : "-light";
    put(`hero2${sfx}.svg`, header(t));
    put(`stack${sfx}.svg`, stack(t));
    SECTIONS.forEach((s) => put(`sec-${s[1].toLowerCase().replace(/\s+/g, "-")}${sfx}.svg`, section(t, s)));
    LINKS.forEach((l) => put(`link-${l.id}${sfx}.svg`, linkButton(t, l)));
    PROJECTS.forEach((p, i) => put(`project-${p.id}${sfx}.svg`, projectCard(t, p, i)));
  }
  console.log(`ok: ${n} files → ${OUT}`);
}
