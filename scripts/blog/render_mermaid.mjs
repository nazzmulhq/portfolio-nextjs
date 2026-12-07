/**
 * Renders the Mermaid diagrams the blog importer found (mermaid-todo.json)
 * to static SVG, once for the light and once for the dark theme, and stores
 * them in mermaid-cache.json, which import_fastapi_bd.py reads. The blog then
 * ships no Mermaid JavaScript.
 *
 *   node scripts/blog/render_mermaid.mjs path/to/mermaid.min.js
 *
 * Needs Playwright with a Chromium build, and Mermaid's browser bundle
 * (npm i mermaid in any folder: node_modules/mermaid/dist/mermaid.min.js).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = path.dirname(fileURLToPath(import.meta.url));
const todoFile = path.join(here, "mermaid-todo.json");
const cacheFile = path.join(here, "mermaid-cache.json");
const bundle = process.argv[2];
if (!bundle || !fs.existsSync(bundle)) {
    throw new Error("Pass the path to mermaid.min.js");
}

const todo = JSON.parse(fs.readFileSync(todoFile, "utf8"));
const cache = fs.existsSync(cacheFile)
    ? JSON.parse(fs.readFileSync(cacheFile, "utf8"))
    : {};

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<!doctype html><html><body></body></html>");
await page.addScriptTag({ path: bundle });

for (const [key, src] of Object.entries(todo)) {
    const out = [];
    for (const theme of ["default", "dark"]) {
        const svg = await page.evaluate(
            async ({ src, theme, id }) => {
                // eslint-disable-next-line no-undef
                mermaid.initialize({
                    startOnLoad: false,
                    theme,
                    securityLevel: "strict",
                    fontFamily:
                        "'Noto Sans Bengali', 'Inter', system-ui, sans-serif",
                });
                // eslint-disable-next-line no-undef
                const r = await mermaid.render(id, src);
                return r.svg;
            },
            { src, theme, id: `mm-${key}-${theme === "dark" ? "d" : "l"}` },
        );
        out.push(
            `<div class="mm-${theme === "dark" ? "dark" : "light"}">${svg}</div>`,
        );
    }
    cache[key] = out.join("");
    console.log("rendered", key);
}
await browser.close();
fs.writeFileSync(cacheFile, `${JSON.stringify(cache, null, 1)}\n`);
