import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const screen = readFileSync(
  new URL("../src/screens/StaffClinicalContentScreens.tsx", import.meta.url),
  "utf8",
);
const libraryStart = screen.indexOf("export function StaffClinicalContentScreen(");
const editorStart = screen.indexOf("export function ClinicalContentEditorScreen(");
const library = screen.slice(libraryStart, editorStart);
const editor = screen.slice(editorStart);

test("clinical dashboard uses real content and all four governance stages", () => {
  assert.ok(libraryStart >= 0 && editorStart > libraryStart);
  assert.match(library, /loadManagedClinicalContent\)/);
  assert.match(library, /item\.status === "draft"/);
  assert.match(library, /item\.status === "clinical_review"/);
  assert.match(library, /item\.status === "approved"/);
  assert.match(library, /item\.status === "published"/);
  assert.match(library, /counts\.clinical_review/);
  assert.match(library, /items\.map|visible\.map/);
  assert.match(library, /"ClinicalContentEditor"/);
  assert.match(library, /contentId: item\.uuid/);
});

test("clinical dashboard filters, sorts and refreshes data on return from editor", () => {
  const kit = readFileSync(new URL("../src/components/AdminCalm.tsx", import.meta.url), "utf8");
  // The shared loader refreshes each time a page comes back into view.
  assert.match(library, /useAdminData\(loadManagedClinicalContent\)/);
  assert.match(kit, /useFocusEffect\(useCallback\(\(\) => \{\s*void refresh\(\)/);
  assert.match(library, /<AdminSearch value=\{search\} onChange=\{setSearch\}/);
  assert.match(library, /setFilter/);
  assert.match(library, /new Date\(a\.updatedAt\)/);
  assert.match(library, /ClinicalContentRecord\[\]/);
});

test("realtime updates are cleaned up, nothing claims to be live, and no sample clinical records are injected", () => {
  assert.match(library, /supabase\.channel\("staff-clinical-content-updates"\)/);
  assert.doesNotMatch(library, /Live updates|● Live/);
  assert.match(library, /supabase\.removeChannel/);
  assert.doesNotMatch(library, /Jane M\.|Mr Nsanganiza|faker|sampleItems/);
});

test("versioned editing and role-gated approval remain accessible", () => {
  for (const op of [
    "saveClinicalContent", "submitClinicalContentForReview",
    "approveClinicalContent", "publishClinicalContent",
    "returnClinicalContentToDraft", "loadClinicalContentVersions",
  ]) assert.match(editor, new RegExp(op));
  assert.match(editor, /role === "admin"/);
  assert.match(editor, /Version history/);
  assert.match(editor, /loadClinicalContentItem/);
});

