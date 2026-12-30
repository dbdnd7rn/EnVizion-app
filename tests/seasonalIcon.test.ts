import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SEASONAL_ICONS, easterSunday, seasonalIconFor, thanksgivingDay } from "../src/seasonalIcon.ts";

const on = (year: number, month: number, day: number) => seasonalIconFor(new Date(year, month - 1, day, 12));
const asset = (path: string) => readFileSync(new URL("../" + path, import.meta.url));

test("moving US holidays land on their real dates", () => {
  const days = (dates: Date[]) => dates.map((d) => `${d.getMonth() + 1}/${d.getDate()}`);
  assert.deepEqual(days([2024, 2025, 2026, 2027, 2028, 2038].map(easterSunday)), ["3/31", "4/20", "4/5", "3/28", "4/16", "4/25"]);
  assert.deepEqual(days([2024, 2025, 2026, 2027, 2028].map(thanksgivingDay)), ["11/28", "11/27", "11/26", "11/25", "11/23"]);
});

test("the icon follows the US calendar through the year", () => {
  const year: [number, number, string][] = [
    [1, 2, "NewYear"], [1, 3, "Winter"], [2, 6, "Winter"], [2, 7, "Valentines"], [2, 14, "Valentines"],
    [2, 15, "Winter"], [3, 9, "Winter"], [3, 10, "StPatricks"], [3, 17, "StPatricks"], [3, 18, "Winter"],
    [3, 20, "Spring"], [3, 21, "Easter"], [3, 28, "Easter"], [3, 29, "Spring"], [6, 19, "Spring"],
    [6, 20, "Summer"], [6, 28, "IndependenceDay"], [7, 4, "IndependenceDay"], [7, 6, "Summer"],
    [9, 21, "Summer"], [9, 22, "Fall"], [10, 15, "Halloween"], [10, 31, "Halloween"], [11, 1, "Fall"],
    [11, 10, "Thanksgiving"], [11, 25, "Thanksgiving"], [11, 26, "Christmas"], [12, 1, "Christmas"],
    [12, 25, "Christmas"], [12, 26, "Christmas"], [12, 27, "NewYear"], [12, 31, "NewYear"],
  ];
  for (const [month, day, icon] of year) assert.equal(on(2027, month, day), icon, `${month}/${day}`);
});

test("every icon appears each year and Thanksgiving hands straight over to Christmas", () => {
  for (let year = 2026; year <= 2040; year++) {
    const seen = new Set<string>();
    for (const d = new Date(year, 0, 1, 12); d.getFullYear() === year; d.setDate(d.getDate() + 1)) seen.add(seasonalIconFor(d));
    assert.deepEqual([...seen].sort(), [...SEASONAL_ICONS].sort(), String(year));
    const turkeyDay = thanksgivingDay(year);
    assert.equal(seasonalIconFor(turkeyDay), "Thanksgiving");
    assert.equal(on(year, 11, turkeyDay.getDate() + 1), "Christmas");
  }
});

test("app.json has artwork for every icon and keeps the official logo as the default", () => {
  const { expo } = JSON.parse(asset("app.json").toString("utf8"));
  const plugin = expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === "expo-alternate-app-icons");
  assert.deepEqual(plugin[1].map((icon: { name: string }) => icon.name), [...SEASONAL_ICONS]);
  assert.equal(expo.icon, "./assets/envizion-app-icon.png");
  for (const icon of plugin[1]) {
    for (const path of [icon.ios, icon.android.foregroundImage]) {
      const png = asset(path.replace("./", ""));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1024, 1024], path);
    }
  }
});
