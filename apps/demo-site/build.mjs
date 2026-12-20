// Writes the demo site to dist/, with the address of the app that serves the widget.
//   CPQ_APP_URL=https://<app> node build.mjs        (default http://localhost:3000)
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const app = (process.env.CPQ_APP_URL || "http://localhost:3000").replace(/\/$/, "");
if (!/^https?:\/\/[^\s"'<>]+$/.test(app)) throw new Error(`CPQ_APP_URL is not a URL: ${app}`);
const src = join(import.meta.dirname, "src");
const dist = join(import.meta.dirname, "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const f of readdirSync(src)) {
  if (f.endsWith(".html"))
    writeFileSync(join(dist, f), readFileSync(join(src, f), "utf8").replaceAll("%CPQ_APP_URL%", app));
  else cpSync(join(src, f), join(dist, f));
}
console.log(`demo site → dist/ (widget from ${app})`);
