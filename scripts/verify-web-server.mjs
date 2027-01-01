import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Start the same server Render starts and load the export through it. A build
// that cannot be served must fail here, so the version already live stays up.
const port = 41873;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [
  path.join("node_modules", "serve", "build", "main.js"), "-s", "dist", "-l", String(port),
], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NO_UPDATE_CHECK: "1" } });
let output = "";
server.stdout.on("data", (chunk) => { output += chunk; });
server.stderr.on("data", (chunk) => { output += chunk; });

function fail(message) {
  server.kill();
  console.error("WEB_SERVER_FAIL:", message, "\n" + output);
  process.exit(1);
}

const load = (url) => fetch(origin + url, { signal: AbortSignal.timeout(10000) });

let page;
for (let attempt = 0; attempt < 60 && !page; attempt++) {
  if (server.exitCode !== null) fail("The web server stopped.");
  page = await load("/").catch(() => null);
  if (!page) await new Promise((resolve) => setTimeout(resolve, 500));
}
if (!page) fail("The web server did not answer.");

try {
  const html = await page.text();
  if (!page.ok || !html.includes('id="root"')) fail("The app page was not served.");
  if (page.headers.get("cache-control") !== "no-store") fail("The app page must never be cached.");
  if (page.headers.get("content-security-policy") !== "frame-ancestors 'self' https://vacsystem.vercel.app") {
    fail("Only the VAC portal may show the app inside another page.");
  }

  const files = fs.readdirSync("dist", { recursive: true }).map((file) => "/" + file.split(path.sep).join("/"));
  for (const [kind, pattern] of [
    ["script", /^\/_expo\/static\/js\/web\/index-.*\.js$/],
    ["screen", /^\/_expo\/static\/js\/web\/MainScreens-.*\.js$/],
    ["font", /\/DMSans_400Regular\..*\.woff2$/],
    ["image", /\/envizion-opening\..*\.webp$/],
  ]) {
    const file = files.find((name) => pattern.test(name));
    if (!file) fail(`The export has no ${kind}.`);
    const response = await load(file);
    await response.arrayBuffer();
    if (!response.ok || !/immutable/.test(response.headers.get("cache-control") ?? "")) {
      fail(`The ${kind} ${file} is not served with long-term caching.`);
    }
  }

  // A page file from an older release gets the app page back. It must not be remembered.
  const old = await load("/_expo/static/js/web/MainScreens-00000000000000000000000000000000.js");
  if (/immutable/.test(old.headers.get("cache-control") ?? "")) fail("A missing file would be cached for a year.");
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

server.kill();
console.log("EnVizion Life web server answers with the current export.");
