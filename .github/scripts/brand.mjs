// Renders the static brand SVGs for the profile README: hero (dark only), link
// buttons and the stack grid (dark and light).
// Zero dependencies (Node 20+). Usage: node .github/scripts/brand.mjs [--out assets/brand]
// Edit the CONTENT block below, then re-run.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { THEMES, svg, card, measure, esc } from "./theme.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const OUT = arg("--out", "assets/brand");
const ICONS = JSON.parse(readFileSync(join(here, "icons.json"), "utf8"));

// ================================================================ CONTENT
const PERSON = {
  name: "Swadesh Chatterjee",
  role: "BACKEND · DEVOPS · AI ENGINEER",
};

const LINKS = [
  { id: "portfolio", label: "swadesh.dev", icon: "avatar" },
  { id: "linkedin", label: "LinkedIn", icon: "linkedin" },
  { id: "x", label: "@Swadesh072", icon: "x" },
  { id: "leetcode", label: "LeetCode", icon: "leetcode" },
  { id: "resume", label: "Resume", icon: "doc" },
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
    case "doc": return g(`<path d="M14 2.5H6.5a1.5 1.5 0 0 0-1.5 1.5v16a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V7.5z" ${stroke}/><path d="M14 2.5v5h5M8.5 13h7M8.5 17h5" ${stroke}/>`);
    case "linkedin": return g(`<rect x="1.5" y="1.5" width="21" height="21" rx="3" fill="${color}"/><text x="12" y="17.6" text-anchor="middle" style="font-weight:600;font-size:14px;fill:var(--inv)">in</text>`);
    case "aws": return g(`<text x="12" y="16" text-anchor="middle" class="mono" style="font-weight:500;font-size:10.5px;fill:${color}">aws</text><path d="M4 18.5c5 3 11 3 16 0" ${stroke}/>`);
    case "rag": return g(`<ellipse cx="12" cy="5.5" rx="7.5" ry="3" ${stroke}/><path d="M4.5 5.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6M4.5 11.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6" ${stroke}/>`);
    case "agent": return g(`<circle cx="12" cy="5" r="2.6" ${stroke}/><circle cx="5" cy="18.5" r="2.6" ${stroke}/><circle cx="19" cy="18.5" r="2.6" ${stroke}/><path d="M10.7 7.3 6.3 16.2M13.3 7.3l4.4 8.9M7.6 18.5h8.8" ${stroke}/>`);
    default: return "";
  }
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
  const W = 1200, H = 340, X = 64;
  const pw = Math.round(H * 980 / 676), px = W - pw;                       // portrait panel, flush right, full height
  const fade = 110;                                  // how far the portrait melts into the card

  // Left column: label, name, role — centred vertically against the card.
  const top = 84, roleY = 46;                        // label 84px above name baseline; role 46px below
  const oy = Math.round((H - (top + roleY)) / 2) + top + 6;

  const body = `${card(W, H, t, 20)}
<defs>
<clipPath id="hc"><rect width="${W}" height="${H}" rx="20"/></clipPath>
<linearGradient id="pf" x1="0" x2="1" y1="0" y2="0">
  <stop offset="0" stop-color="${t.bg}" stop-opacity="1"/>
  <stop offset="${(fade / pw).toFixed(3)}" stop-color="${t.bg}" stop-opacity="0"/>
</linearGradient>
</defs>
<g clip-path="url(#hc)">
${dots(px, H, t, "h")}
<image href="data:image/jpeg;base64,${b64("portrait.jpg")}" x="${px}" y="0" width="${pw}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
<rect x="${px}" y="0" width="${pw}" height="${H}" fill="url(#pf)"/>
</g>
<circle cx="${X + 4}" cy="${oy - 80}" r="4" fill="${t.accent}"/>
<text x="${X + 16}" y="${oy - 76}" class="label">~/swadesh</text>
<text x="${X - 2}" y="${oy}" style="font-size:64px;font-weight:600;letter-spacing:-2px">${esc(PERSON.name)}</text>
<text x="${X}" y="${oy + roleY}" class="mono" style="font-size:15px;letter-spacing:3.2px;fill:${t.accent}">${esc(PERSON.role)}</text>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="20" fill="none" stroke="${t.border}"/>`;
  return svg(W, H, t, body, `${PERSON.name} — Backend, DevOps and AI engineer`);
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
  // Hero is dark in both themes: the night artwork does not sit on a cream card.
  put("hero.svg", header({ ...THEMES.dark, mode: "dark" }));
  for (const [mode, base] of Object.entries(THEMES)) {
    const t = { ...base, mode };
    const sfx = mode === "dark" ? "" : "-light";
    put(`stack${sfx}.svg`, stack(t));
    LINKS.forEach((l) => put(`link-${l.id}${sfx}.svg`, linkButton(t, l)));
  }
  console.log(`ok: ${n} files → ${OUT}`);
}
