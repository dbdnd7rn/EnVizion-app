import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { specialistNames, specialists } from "../src/content.ts";

const read = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const screens = read("src/screens/DoctorScreens.tsx");
const art = read("src/components/SpecialistArtwork.tsx");
const list = screens.slice(screens.indexOf("export function SpecialistsScreen("), screens.indexOf("export function SpecialistScreen("));
const doctor = screens.slice(screens.indexOf("export function SpecialistScreen("));

test("every doctor has a palette, a drawing, three questions and a plain description", () => {
  assert.equal(specialists.length, 8);
  const titles = [...art.matchAll(/secondary:\s*"#[A-Fa-f0-9]+",\s*title:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(titles, specialists.map((item) => item[0]));
  assert.equal([...art.matchAll(/\{ text: "/g)].length, specialists.length * 3);
  assert.equal(art.match(/const badges = \[([^\]]+)\]/)![1].split(",").length, specialists.length);
  for (const { plain, does } of specialistNames) {
    assert.ok(does.length >= 60 && does.length <= 170, plain);
    // Plain words, and never a dose, a promise or a claim of clinical review.
    assert.doesNotMatch(does, /\d|cure|guarantee|clinically reviewed|ologist/i, plain);
  }
});

test("the list opens each doctor and the name does not clash with the Care team tools", () => {
  assert.match(list, /specialists\.map\(\(\[specialty\], index\)/);
  assert.match(list, /n\.navigate\("Specialist", \{ index \}\)/);
  assert.match(list, /Who’s who: doctors/);
  assert.match(read("src/screens/LearnMoreScreen.tsx"), /title="Who’s who: doctors"/);
  for (const file of ["App.tsx", "src/screens/LearnMoreScreen.tsx", "src/screens/DoctorScreens.tsx"]) assert.doesNotMatch(read(file), /"Your care team"/, file);
});

test("tapping a question saves it, tapping again takes it off, and only one button leaves for the visit", () => {
  assert.match(doctor, /await addAppointmentQuestion\(/);
  assert.match(doctor, /dispatch\(\{ type: "question", text: question, id: result\.questionId, appointmentId: result\.appointmentId \}\)/);
  assert.match(doctor, /await removeAppointmentQuestion\(state\.questionIds\[place\]\)/);
  assert.match(doctor, /dispatch\(\{ type: "remove-question", index: place \}\)/);
  assert.equal((doctor.match(/n\.navigate\("Appointments"\)/g) ?? []).length, 1);
  assert.match(doctor, /accessibilityRole="checkbox"/);
  assert.match(doctor, /accessibilityRole="alert"/);
});

test("people with view-only access cannot change the list", () => {
  assert.match(doctor, /const readOnly = state\.accessRole === "viewer" \|\| state\.accessRole === "patient"/);
  assert.match(doctor, /if \(saving \|\| readOnly\) return;/);
  assert.match(doctor, /disabled=\{readOnly \|\| !!saving\}/);
});

test("the doctor says what they do before anything else on the page", () => {
  assert.ok(doctor.indexOf("{name.does}") < doctor.indexOf("Before the visit"));
  assert.ok(doctor.indexOf("Before the visit") < doctor.indexOf("Questions to ask"));
  assert.ok(doctor.indexOf("Questions to ask") < doctor.indexOf("<TutorEntry"));
});
