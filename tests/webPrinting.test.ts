import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function exportedNames(path: string) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  return [...source.matchAll(/export (?:async )?function (\w+)/g)].map((match) => match[1]).sort();
}

test("the web build offers every print function the shared screens import", () => {
  // The bundler swaps in printing.web.ts, so a missing export only fails when someone taps the button.
  const shared = exportedNames("../src/printing.ts");
  assert.ok(shared.includes("printHtmlResource"));
  assert.deepEqual(exportedNames("../src/printing.web.ts"), shared);
});
