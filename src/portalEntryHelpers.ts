/** The only website allowed to show this app inside its own page. serve.json enforces it. */
export const PORTAL_ORIGIN = "https://vacsystem.vercel.app";

const KEY = "vac-portal";

/**
 * Reads `#vac-portal=<one-time code>`. The bare `#vac-portal` is what stays
 * after the code is used, so a reload inside the portal is still recognised.
 */
export function readPortalHash(hash: string, framed: boolean): { active: boolean; token: string | null } {
  const text = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!framed || (text !== KEY && !text.startsWith(KEY + "="))) return { active: false, token: null };
  let token = "";
  try {
    token = decodeURIComponent(text.slice(KEY.length + 1));
  } catch {
    // A damaged code is the same as no code.
  }
  return { active: true, token: /^[A-Za-z0-9_-]{16,256}$/.test(token) ? token : null };
}
