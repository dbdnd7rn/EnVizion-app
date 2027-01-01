import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("the spiritual encouragement switch decides whether Home shows a verse", () => {
  const screens = read("src/screens/MainScreens.tsx");
  const home = screens.slice(screens.indexOf("export function HomeScreen()"), screens.indexOf("\n}\n", screens.indexOf("export function HomeScreen()")));
  assert.match(home, /\{state\.faith && \(\s*<HomeReveal[^>]*>\s*<HomeVerseCard onPress=\{\(\) => n\.navigate\("Wellness"\)\} \/>/);
  assert.equal(home.match(/<HomeVerseCard/g)?.length, 1);
  const profile = read("src/screens/ProfileDashboardScreen.tsx");
  assert.match(profile, /value=\{state\.faith\}/);
  assert.match(profile, /updateFaithPreference\(faith\)/);
});

test("both switches promise only what Home shows", () => {
  for (const file of ["src/screens/ProfileDashboardScreen.tsx", "src/components/OnboardingWelcomeStep.tsx"]) {
    assert.match(read(file), /See a Bible verse on your home page/, file);
    assert.doesNotMatch(read(file), /prayers/i, file);
  }
});

test("Home and Spiritual wellness always show the same verse", () => {
  assert.match(read("src/components/HomeVerseCard.tsx"), /useFaithVerse\(\)/);
  assert.match(read("src/screens/WellnessScreen.tsx"), /useFaithVerse\(\)/);
});
