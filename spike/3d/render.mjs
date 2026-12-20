// Renders each scene of dist/scenes.json with headless Chromium (WebGL through SwiftShader) to dist/*.png.
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const dist = new URL("./dist/", import.meta.url);
const types = { html: "text/html", js: "text/javascript", json: "application/json" };
const server = createServer((req, res) => {
  const f = req.url.split(/[?#]/)[0].slice(1) || "page.html";
  try { res.writeHead(200, { "content-type": types[f.split(".").pop()] }); res.end(readFileSync(new URL(f, dist))); }
  catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;
const shots = process.argv.slice(2).length ? process.argv.slice(2) : ["bioclimatica", "bioclimatica_corten&highlight=bioclimatica", "pergola_tenda", "tenda_bracci", "in_corso"];
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
page.on("pageerror", (e) => console.log("pageerror:", e.message));
for (const s of shots) {
  await page.goto(`http://localhost:${port}/page.html#${s}`);
  await page.reload();
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  const png = await page.evaluate(() => window.__snapshot());
  const file = s.replace(/[&=]/g, "-") + ".png";
  writeFileSync(new URL(file, dist), Buffer.from(png.split(",")[1], "base64"));
  console.log("wrote", file);
}
await browser.close(); server.close();
