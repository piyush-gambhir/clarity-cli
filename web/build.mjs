import process from "node:process";
import assert from "node:assert/strict";
import { access, copyFile, cp, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dotsOf, gridFor, RADIUS } from "./public/dots.js";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));

const site = "clarity-cli";
const reference = "../docs/commands.md";
/** The groups a phone shows before "Show all". */
const main = ["export", "analytics", "recordings", "docs", "auth", "commands"];

const html = await readFile("public/index.html", "utf8");
const artwork = JSON.parse(await readFile("artwork.json", "utf8"));
const manual = await readFile(reference, "utf8");
const built = ["#", "https://", "llms.txt"];
for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (ref.startsWith("#"))
    assert(html.includes('id="' + ref.slice(1) + '"'), ref);
  else if (!built.some((start) => ref.startsWith(start)))
    await access("public/" + ref);
}
for (const [, id] of html.matchAll(/(?:aria-controls|data-copy)="([^"]+)"/g))
  assert(html.includes('id="' + id + '"'), id);

const cloudflare = process.argv.includes("--cloudflare");
const output = cloudflare ? `.output/cloudflare/${site}` : ".output";
await rm(cloudflare ? ".output/cloudflare" : ".output", {
  recursive: true,
  force: true,
});
await cp("public", output, { recursive: true });
await copyFile("../docs/llms.txt", `${output}/llms.txt`);

const page = html
  // Browsers may break a line after any dash. A flag has to stay whole.
  .replace(/(?<=>)[^<>]*\s--[a-z][^<>]*(?=<)|(?<=>)--[a-z][^<>]*(?=<)/g, (text) =>
    text.replace(/--[a-z][a-z-]*/g, '<span class="keep">$&</span>'),
  )
  .replace("<!-- dots -->", () => drawing())
  .replace("<!-- reference -->", () => commands())
  .replace("<!-- sisters -->", () => sisters());
assert(!page.includes("<!-- "), "a placeholder was not filled");
await writeFile(`${output}/index.html`, page);

/** The finished drawing. dots.js reads the same dots back out of it and brings them to life. */
function drawing() {
  const grid = gridFor(artwork.height);
  const reach = 160;
  const left = -Math.floor(artwork.width / 2);
  // One pale dot all round the dark outline, like a cut-out sticker, so it stands out.
  const drawn = new Set(
    [artwork.ink, artwork.paper, artwork.accent].flatMap(dotsOf).map(String),
  );
  const rim = new Set();
  for (const [x, y] of dotsOf(artwork.ink))
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1]) {
        const at = `${x + dx},${y + dy}`;
        if (!drawn.has(at)) rim.add(at);
      }
  const paper =
    artwork.paper +
    [...rim].map((at) => `M${at.replace(",", " ")}h0`).join("");
  // Dashes of no length with round ends: one line draws a whole row of dots.
  const rows = (name) =>
    `<g data-layer="${name}" stroke-dasharray="0 1">` +
    grid.rows
      .filter((row) => grid[name](row) > 0.01)
      .map(
        (row) =>
          `<path d="M${-reach} ${row}H${reach}" stroke-width="${(grid[name](row) * 2).toFixed(2)}"/>`,
      )
      .join("") +
    "</g>";
  const layer = (name, d) =>
    `<path data-layer="${name}" d="${d}" stroke-width="${RADIUS * 2}" transform="translate(${left} 0)"/>`;
  const solid = grid.top + grid.fadeFrom;
  return `<div class="dots" aria-hidden="true" data-height="${artwork.height}" data-left="${left}" style="--rows: ${grid.rows.length}; --across: ${artwork.width + 5}">
<svg viewBox="${-reach} ${-grid.top - 0.5} ${reach * 2} ${grid.rows.length}" fill="none" stroke-linecap="round">
<rect x="${-reach}" y="${-grid.top - 1}" width="${reach * 2}" height="${solid + 1}"/>
${rows("cover")}${rows("field")}${layer("paper", paper)}${layer("ink", artwork.ink)}${layer("pop", artwork.accent)}
</svg>
<canvas></canvas>
<span class="field-end" style="top: ${((solid / grid.rows.length) * 100).toFixed(2)}%"></span>
</div>`;
}

/** Every command from the generated reference, one group for each first word. */
function commands() {
  const escape = (text) =>
    text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const [intro, ...sections] = manual.split(/^## /m);
  const arrow =
    '<svg class="icon" aria-hidden="true"><use href="#down"/></svg>';
  const entry = (name, about, blocks) =>
    `<details class="entry"><summary><span><code>${escape(name)}</code>${escape(about)}</span>${arrow}</summary><div class="help">${blocks.join("")}</div></details>`;

  /** Marks a group that a phone folds away. */
  const fold = (html, first) =>
    main.includes(first)
      ? html
      : html.replace(/class="(entry|group)"/, 'class="$1 more"');
  assert(main.every((first) => manual.includes(` ${first}\n`)), "main groups");
  const groups = new Map();
  for (const section of sections) {
    const [name, ...lines] = section.trim().split("\n");
    const first = name.split(" ")[1] ?? name;
    let body = lines.join("\n").trim();
    // The flags every command takes are listed once, under the program's own name.
    if (first !== name)
      body = body.replace(/\nGlobal Flags:\n[\s\S]*?(?=\n```)/, "");
    body = body.replace(/^ *-h, --help.*\n/gm, "").replace(/\nFlags:\n+(?=```)/, "\n");
    // The first sentence says what it does, however the help text wraps it.
    const lead = body
      .replace(/^```.*\n/, "")
      .split(/\n{2,}/)[0]
      .replace(/\s+/g, " ");
    const about = lead.match(/^.*?[^.]\.(?= |$)/)?.[0].slice(0, -1) ?? lead;
    const blocks = body
      .split(/^```.*\n?/m)
      .flatMap((text, index) =>
        index % 2
          ? `<pre class="terminal" tabindex="0"><code>${escape(text.trimEnd())}</code></pre>`
          : text
              .trim()
              .split(/\n{2,}/)
              .filter((part) => part && part !== lead)
              .map((part) => `<p>${escape(part)}</p>`),
      );
    if (!groups.has(first)) groups.set(first, []);
    groups.get(first).push({ name, about, html: entry(name, about, blocks) });
  }
  assert(groups.size > 1, "no commands in the reference");

  const shared = intro.match(/```text\n([\s\S]*?)\n```/)?.[1];
  const flags = shared
    ? fold(entry("Global flags", "Work with every command", [
        `<pre class="terminal" tabindex="0"><code>${escape(shared)}</code></pre>`,
      ]))
    : "";
  return (
    flags +
    [...groups]
      .map(([first, [head, ...rest]]) => {
        if (!rest.length) return fold(head.html, first);
        const many = `${rest.length} command${rest.length === 1 ? "" : "s"}`;
        return fold(`<details class="group"><summary><span><code>${escape(head.name)}</code>${escape(head.about)}</span><b>${many}</b>${arrow}</summary><div class="inside">${head.html}${rest.map(({ html }) => html).join("")}</div></details>`, first);
      })
      .join("\n")
  );
}

/** The sister tools: name, then the lightness, chroma and hue of its site. */
function sisters() {
  return [
    ["linear-cli", "0.72 0.13 282"],
    ["clarity-cli", "0.72 0.14 252"],
    ["whatsapp-cli", "0.77 0.16 160"],
    ["jira-cli", "0.72 0.13 235"],
    ["cubeapm-cli", "0.72 0.14 300"],
    ["es-cli", "0.75 0.12 185"],
    ["grafana-cli", "0.75 0.15 60"],
    ["jenkins-cli", "0.71 0.16 30"],
    ["nginxpm-cli", "0.75 0.15 150"],
    ["bing-webmaster-cli", "0.72 0.15 355"],
    ["gsc-cli", "0.72 0.13 265"],
    ["freshdesk-cli", "0.82 0.18 116"],
    ["reckon", "0.85 0.21 150"],
  ]
    .filter(([name]) => name !== site)
    .map(
      ([name, color]) =>
        `<li><a href="https://projects.piyushgambhir.com/${name}" style="--sister: ${color}">${name}</a></li>`,
    )
    .join("");
}
