// Shared design tokens for every SVG in the profile README.
// Zero dependencies. Fonts are ASCII-subset Geist / Geist Mono, embedded as base64.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

export const THEMES = {
  dark: {
    bg: "#0A0A0B", surface: "#111113", border: "#232327", grid: "#18181B",
    fg: "#EDEDEF", fg2: "#A1A1AA", fg3: "#63636B",
    accent: "#D6B45C", accentSoft: "#3A3122",
    scale: ["#18181B", "#3A3122", "#6E5B2E", "#A8862F", "#D6B45C", "#F1D88E"],
  },
  light: {
    bg: "#FFFFFF", surface: "#FAFAFA", border: "#E4E4E7", grid: "#F1F1F3",
    fg: "#09090B", fg2: "#52525B", fg3: "#8E8E96",
    accent: "#A07A1F", accentSoft: "#F4ECD8",
    scale: ["#F1F1F3", "#EADFC2", "#D9C08A", "#C29D4C", "#A07A1F", "#6F5310"],
  },
};

const font = (family, weight, file) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(join(here, "fonts", file)).toString("base64")}) format('woff2');}`;

const FACES = {
  sans400: () => font("Geist", 400, "geist-sans-latin-400-normal.woff2"),
  sans500: () => font("Geist", 500, "geist-sans-latin-500-normal.woff2"),
  sans600: () => font("Geist", 600, "geist-sans-latin-600-normal.woff2"),
  mono400: () => font("Geist Mono", 400, "geist-mono-latin-400-normal.woff2"),
  mono500: () => font("Geist Mono", 500, "geist-mono-latin-500-normal.woff2"),
};

// Embed only the faces an SVG actually uses, to keep each file small.
function usedFaces(body) {
  const mono = /class="(mono|label)"/.test(body);
  const sansText = /<text(?![^>]*class="(mono|label)")[^>]*>/.test(body);
  const set = new Set();
  if (mono) { set.add("mono400"); if (/class="mono"[^>]*font-weight:500/.test(body)) set.add("mono500"); }
  if (sansText) {
    for (const [, w] of body.matchAll(/<text(?![^>]*class=)[^>]*font-weight:(\d00)/g)) set.add(`sans${w}`);
    if (/<text(?![^>]*class=)(?![^>]*font-weight)[^>]*>/.test(body) || /<tspan/.test(body)) set.add("sans400");
  }
  return [...set].map((k) => FACES[k]()).join("");
}

export const BASE_CSS = (t, fonts = "") => `${fonts}
text{font-family:'Geist',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;fill:${t.fg}}
.mono{font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.label{font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;letter-spacing:1.6px;fill:${t.fg3}}`;

// ---------------------------------------------------------------- text helpers
const METRICS = JSON.parse(readFileSync(join(here, "metrics.json"), "utf8"));
const FACE = { 400: "geist-sans-latin-400-normal", 500: "geist-sans-latin-500-normal", 600: "geist-sans-latin-600-normal", mono: "geist-mono-latin-400-normal" };

export function measure(str, size, weight = 400) {
  const m = METRICS[FACE[weight]];
  let w = 0;
  for (const ch of str) w += m[ch] ?? 0.55;
  return w * size;
}

export function wrap(str, size, maxWidth, weight = 400) {
  const lines = []; let line = "";
  for (const word of str.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next, size, weight) > maxWidth && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function svg(w, h, t, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${BASE_CSS(t, usedFaces(body))}</style>
${body}</svg>`;
}

// Rounded card with hairline border.
export const card = (w, h, t, r = 14) =>
  `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="${t.bg}" stroke="${t.border}"/>`;
