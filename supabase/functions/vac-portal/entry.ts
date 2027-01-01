import { PortalError } from "./vac-connector.ts";

export const APP_URL = "https://envizion-life-caregiver.onrender.com";

type AuthUser = {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  banned_until?: string | null;
};

// The few parts of the Supabase client this needs, so it can be tested alone.
type AdminClient = {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
  auth: {
    admin: {
      getUserById(id: string): Promise<{ data: { user: AuthUser | null }; error: unknown }>;
      generateLink(input: { type: "magiclink"; email: string }): Promise<{
        data: { user: AuthUser | null; properties: { hashed_token: string } | null };
        error: unknown;
      }>;
    };
  };
};

/**
 * A one-time address that opens the staff workspace for this person.
 * Only someone who is already active EnVizion staff gets one. It never creates
 * an account or changes a role, and the app's own rules still decide what
 * they can see once they are in.
 */
export async function adminEntryUrl(
  admin: AdminClient,
  rawEmail: unknown,
  appUrl = APP_URL,
): Promise<string> {
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  const refused = new PortalError(
    `There's no EnVizion Life admin login for ${email || "this email"}. Ask VAC to add one.`,
  );
  if (!email) throw refused;

  const { data: staff, error } = await admin
    .from("staff_members")
    .select("user_id")
    .eq("active", true);
  if (error) throw error;

  let match: AuthUser | null = null;
  for (const member of staff ?? []) {
    const { data, error: userError } = await admin.auth.admin.getUserById(member.user_id);
    if (userError) throw userError;
    if (data.user?.email?.toLowerCase() === email) {
      match = data.user;
      break;
    }
  }
  const banned = match?.banned_until && new Date(match.banned_until).getTime() > Date.now();
  if (!match?.email || !match.email_confirmed_at || banned) throw refused;

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: match.email,
  });
  if (linkError) throw linkError;
  if (link.user?.id !== match.id || !link.properties?.hashed_token) {
    throw new Error("The sign-in did not match the staff account.");
  }
  // After the # it stays in the browser and never reaches a server log.
  return `${appUrl}/#vac-portal=${encodeURIComponent(link.properties.hashed_token)}`;
}
