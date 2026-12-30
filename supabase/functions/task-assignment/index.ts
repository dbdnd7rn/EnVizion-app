import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.116.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "Authentication required" }, 401);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Server configuration unavailable" }, 500);
    }

    const token = authHeader.replace("Bearer ", "");
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser(token);

    if (userError || !user) return json({ error: "Invalid session" }, 401);

    const payload = await req.json().catch(() => ({}));
    const assignmentId = String(payload.assignmentId ?? "");
    const response = String(payload.response ?? "");
    const note = String(payload.note ?? "").trim().slice(0, 1000);

    if (!assignmentId) {
      return json({ error: "Task assignment is required." }, 400);
    }
    if (response !== "accepted" && response !== "declined") {
      return json({ error: "Choose accept or decline." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await admin.rpc(
      "respond_care_task_assignment_server",
      {
        p_assignment_id: assignmentId,
        p_user_id: user.id,
        p_response: response,
        p_note: note || null,
      },
    );

    if (error) throw error;

    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.assignment_id) {
      return json({ error: "Task assignment response was not recorded." }, 409);
    }

    return json({
      ok: true,
      assignmentId: row.assignment_id,
      taskId: row.task_id,
      status: row.response_status,
    });
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected task assignment response error",
      },
      500,
    );
  }
});
