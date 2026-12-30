import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  inspectNativeReleaseConfiguration,
  validateNativeBuildEnvironment,
} from "../scripts/nativeReleasePreflight.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const getJson = name => JSON.parse(readFileSync(path.join(root,name),"utf8"));
const fixtures = () => ({
  app: getJson("app.json"),
  eas: getJson("eas.json"),
  pkg: getJson("package.json"),
  advisory: getJson("security/advisory-exceptions.json"),
  now: new Date("2026-11-09T12:00:00Z"),
  exists: asset => typeof asset === "string" &&
    asset.startsWith("./") && existsSync(path.resolve(root,asset)),
});

test("current EnVizion app supports internal Android APK and iPhone preview configuration",()=>{
  const input = fixtures();
  const result = inspectNativeReleaseConfiguration(input);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.configuration.appName,"EnVizion Life");
  assert.equal(result.configuration.iosBundleId,"com.envizionlife.caregiver");
  assert.equal(result.configuration.androidPackage,"com.envizionlife.caregiver");
  assert.equal(result.configuration.previewDistribution,"internal");
  assert.equal(result.configuration.previewAndroid,"apk");
  assert.ok(result.configuration.easProjectId);
  assert.match(result.warnings.join(" "),/Expo project owner is/);
  assert.equal(input.advisory.exceptions.length, 0, "release has no security exceptions");
  assert.match(result.manual.join(" "),/paid Apple Developer Program membership/);
});

test("in-app Stripe checkout is on in the payment test APK and off in every store build",()=>{
  const { build } = fixtures().eas;
  assert.equal(build["payments-test"].extends,"preview");
  assert.equal(build["payments-test"].env.EXPO_PUBLIC_BILLING_NATIVE_CHECKOUT,"android");
  for (const [name, profile] of Object.entries(build) as [string, any][])
    if (name !== "payments-test")
      assert.equal(profile.env?.EXPO_PUBLIC_BILLING_NATIVE_CHECKOUT, undefined, name);
});

test("missing native configuration and non-installable preview settings fail before EAS build",()=>{
  const f=fixtures();
  f.app.expo.ios.bundleIdentifier = "com invalid id";
  f.app.expo.android.versionCode = 0;
  f.app.expo.extra.eas.projectId = "not-a-real-id";
  f.app.expo.icon = "./assets/not-real-icon.png";
  f.eas.build.preview.distribution = "store";
  f.eas.build.preview.android.buildType = "app-bundle";
  f.eas.build.preview.ios = { simulator:true };
  const report=inspectNativeReleaseConfiguration(f);
  const issues=report.errors.join(" ");
  assert.match(issues,/Invalid iOS bundle identifier/);
  assert.match(issues,/Android versionCode must be/);
  assert.match(issues,/EAS project ID must be a valid UUID/);
  assert.match(issues,/App icon\/splash image is missing/);
  assert.match(issues,/internal distribution/);
  assert.match(issues,/installable APK/);
  assert.match(issues,/simulator-only/);
});

test("a security advisory exception expires without automatic renewal",()=>{
  const f=fixtures();
  f.advisory = {"schemaVersion":1,"reviewedAt":"2026-11-04","exceptions":[{"id":"GHSA-86w9-cpqp-85rv","package":"node-forge","severity":"high","expiresOn":"2026-11-11","reason":"Re-reviewed 2026-11-04: GitHub Advisory Database still lists no patched node-forge release. Transitive dependency is imported by Expo CLI and @expo/code-signing-certificates build/signing tooling; not used by EnVizion application code for verifying user-controlled RSA signatures. Temporary seven-day exception ONLY for GHSA-86w9-cpqp-85rv. Recheck upstream fix and dependency graph before 2026-11-11; do not extend automatically."},{"id":"GHSA-3g3m-2fjr-6pw4","package":"glob","severity":"moderate","expiresOn":"2026-11-11","reason":"Temporary 7-day build-tool exception: current Expo SDK 54 transitive glob v13 is pinned by @expo/*; affected post-abort traversal applies only to build-time local path walks, not the EnVizion web runtime, which serves static dist. Patch glob >=14.0.2 is outside Expo's declared major range; do not override without native/build validation. Upstream issue expo/expo#52735. Review by 2026-11-11."},{"id":"GHSA-g3hv-75wg-m249","package":"minimatch","severity":"moderate","expiresOn":"2026-11-11","reason":"Temporary 7-day build-tool exception: npm audit flags transitive minimatch in Expo/React Native/Jest and legacy glob build tooling. EnVizion does not process remote/user-controlled glob patterns at runtime; available minimatch >=11.0.1 requires unsupported transitive major updates. Do not force global override that breaks old glob7 callers; revalidate and upgrade SDK/tooling by 2026-11-11."},{"id":"GHSA-gcqx-w48m-w2h4","package":"deepmerge","severity":"low","expiresOn":"2026-11-11","reason":"Temporary 7-day exception: Expo @expo/config consumes deepmerge v4.3.1 from trusted local configuration during build, not end-user objects at runtime. GitHub Advisory Database lists no patched release. Keep trust boundary and review by 2026-11-11."}]};
  f.now = new Date("2026-11-12T00:00:00Z");
  const report=inspectNativeReleaseConfiguration(f);
  assert.match(report.errors.join(" "),/Security exception expired 2026-11-11/);
  assert.ok(report.errors.length>=4);
});

test("EAS build environment check requires only browser-safe Supabase publishable values",()=>{
  assert.deepEqual(validateNativeBuildEnvironment({
    EXPO_PUBLIC_SUPABASE_URL:"https://test-project.supabase.co",
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_demo",
  }),[]);
  assert.match(validateNativeBuildEnvironment({}).join(" "),/EXPO_PUBLIC_SUPABASE_URL/);
  assert.match(validateNativeBuildEnvironment({}).join(" "),/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(validateNativeBuildEnvironment({
    EXPO_PUBLIC_SUPABASE_URL:"http://example.com",
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"test",
  }).join(" "),/must use HTTPS/);
});

test("mobile release preflight does not require private credentials from CI and cannot claim UAT passed",()=>{
  const source = readFileSync(path.join(root,"scripts/verify-native-release.mjs"),"utf8");
  const workflow = readFileSync(path.join(root,".github/workflows/security-quality-gate.yml"),"utf8");
  assert.match(source,/process\.argv\.includes\("--require-env"\)/);
  assert.match(source,/This does not create an installable app or authorize a pilot\/store release/);
  assert.match(workflow,/name: Native release preflight/);
  assert.match(workflow,/npm run preflight:native/);
});
