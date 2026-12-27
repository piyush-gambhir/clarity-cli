import process from "node:process";
import { cp, readFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const html = await readFile("public/index.html", "utf8");
for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (ref.startsWith("#"))
    assert(html.includes('id="' + ref.slice(1) + '"'), ref);
  else if (!ref.startsWith("https://")) await access("public/" + ref);
}
for (const [, id] of html.matchAll(/aria-controls="([^"]+)"/g))
  assert(html.includes('id="' + id + '"'), id);
await cp("public", ".output", { recursive: true });

import { writeFile } from "node:fs/promises";
const reference = await readFile("../docs/commands.md", "utf8");
const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const entries = reference
  .split(/^## /m)
  .slice(1)
  .map((section) => {
    const [name, ...body] = section.split("\n");
    const help = body
      .filter((line) => !line.startsWith("```"))
      .join("\n")
      .trim();
    return `<details><summary>${escape(name)}</summary><pre><code>${escape(help)}</code></pre></details>`;
  });
assert(entries.length > 0);
await writeFile(
  ".output/index.html",
  html.replace("<!-- reference -->", () => entries.join("\n")),
);
