import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const src = new URL("../src/", import.meta.url);
const files = (readdirSync(src, { recursive: true }) as string[]).filter((file) => file.endsWith(".tsx"));

/** The full <TextInput …> tag starting at `start`, allowing for nested braces and arrow functions. */
function tagAt(source: string, start: number): string {
  let depth = 0;
  for (let at = start; at < source.length; at++) {
    if (source[at] === "{") depth++;
    else if (source[at] === "}") depth--;
    else if (source[at] === ">" && depth === 0 && source[at - 1] !== "=") return source.slice(start, at + 1);
  }
  return source.slice(start);
}

test("every text field is at least 16px, so iPhone browsers never zoom the page into it", () => {
  const shared = readFileSync(new URL("ui.tsx", src), "utf8").match(/\n  input: \{[\s\S]*?fontSize: ([\d.]+)/);
  assert.ok(Number(shared?.[1]) >= 16, "S.input");
  let checked = 0;
  for (const file of files) {
    const source = readFileSync(new URL(file, src), "utf8");
    for (const match of source.matchAll(/<TextInput(?=\s)/g)) {
      const tag = tagAt(source, match.index);
      const where = `${file}:${source.slice(0, match.index).split("\n").length}`;
      const sizes = [...tag.matchAll(/fontSize:\s*([\d.]+)/g)].map((size) => Number(size[1]));
      assert.ok(sizes.length > 0 || /S\.input|inputStyle/.test(tag), `${where} sets no text size`);
      for (const size of sizes) assert.ok(size >= 16, `${where} uses ${size}`);
      checked++;
    }
  }
  assert.ok(checked > 30);
});

test("the web app replaces the browser's blue field outline without hiding focus", () => {
  const head = readFileSync(new URL("../scripts/prepare-iphone-pwa.mjs", import.meta.url), "utf8");
  assert.match(head, /:where\(input,textarea,select\):where\(:focus\)\{outline:2px solid #8A4FB0/);
});
