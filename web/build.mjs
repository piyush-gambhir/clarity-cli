import process from "node:process";
import { cp, readFile, access, rm } from "node:fs/promises";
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
const cloudflare = process.argv.includes("--cloudflare");
const output = cloudflare ? ".output/cloudflare/clarity-cli" : ".output";
if (cloudflare)
  await rm(".output/cloudflare", { recursive: true, force: true });
await cp("public", output, { recursive: true });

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
  `${output}/index.html`,
  html.replace("<!-- reference -->", () => entries.join("\n")),
);
