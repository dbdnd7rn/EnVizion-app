import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { carePeople, caringFor, firstNameOf } from "../src/onboardingPeople.ts";

const pages = fs.readFileSync("src/components/OnboardingWelcomeStep.tsx", "utf8");
const screen = fs.readFileSync("src/screens/SupportScreens.tsx", "utf8")
  .split("export function OnboardingScreen")[1].split("const guideStages")[0];

test("the first page is the sky photo with one button and its photo credit", () => {
  const sky = pages.split("function HeartFriend")[0];
  assert.match(sky, /welcome-sky\.jpg/);
  assert.match(sky, /Take a breath, \$\{firstName\}\./);
  assert.match(sky, /Get started/);
  assert.match(sky, /Darren Moloney, CC BY 2\.0/);
  assert.equal(sky.match(/accessibilityRole="button"/g)?.length, 1);
});

test("the pages run in order: sky, who, names", () => {
  assert.match(screen, /step === 0[\s\S]*<OnboardingWelcomeStep[\s\S]*setStep\(1\)/);
  assert.match(screen, /<OnboardingPersonStep[\s\S]*setStep\(0\)[\s\S]*setStep\(2\)/);
  assert.match(screen, /<OnboardingNameStep[\s\S]*finish\(\)/);
});

test("the heart offers the five people to choose from", () => {
  assert.deepEqual(carePeople.map((option) => option.label), ["Mum", "Dad", "My partner", "Someone else", "Me"]);
});

test("only the self choice saves the relationship that marks a self-care account", () => {
  assert.deepEqual(carePeople.filter((option) => option.relationship === "Myself").map((option) => option.id), ["self"]);
  assert.match(screen, /careMode: self \? "self" : "advocate"/);
  assert.match(screen, /careName: self \? name : careName/);
});

test("the greeting uses a first name when the account has one", () => {
  assert.equal(firstNameOf({ full_name: "  Grace Banda " }), "Grace");
  assert.equal(firstNameOf({ name: "Tom" }), "Tom");
  assert.equal(firstNameOf({ full_name: "" }), "");
  assert.equal(firstNameOf(undefined), "");
});

test("the account page reads naturally for new and older relationships", () => {
  assert.equal(caringFor("My mum"), "your mum");
  assert.equal(caringFor("A parent"), "a parent");
});

test("the medical disclaimer stays on the last page", () => {
  assert.match(pages, /does not diagnose, watch for emergencies or replace a doctor/);
});
