import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import { createVacConnector } from "./vac-connector.ts";
import { adminEntryUrl } from "./entry.ts";

// Called only by the VAC portal's server, never by a browser. Deploy with
// verify_jwt=false: every request is checked against VAC_PORTAL_KEY instead,
// and everything is refused until that secret is set.
const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const handle = createVacConnector({
  key: Deno.env.get("VAC_PORTAL_KEY"),
  open: (actor) => adminEntryUrl(admin, actor.email),
});

Deno.serve(handle);
