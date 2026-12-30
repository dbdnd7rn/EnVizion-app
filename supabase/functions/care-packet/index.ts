import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
function jwtSessionId(token: string) {
  try {
    const payload = token.split(".")[1] ?? "";
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const decoded = JSON.parse(atob(padded));
    return String(decoded?.session_id ?? "");
  } catch {
    return "";
  }
}


const ALLOWED_SECTIONS = new Set([
  "profile",
  "emergency_contact",
  "emergency_profile",
  "appointment",
  "medications",
  "medication_reconciliation",
  "medication_history",
  "daily_care_plan",
  "observations",
  "reminders",
  "transition",
  "transition_plan",
  "family_updates",
  "vault_documents",
  "care_contacts",
  "communication_log",
]);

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

async function careAccess(admin: any, userId: string, careRecipientId: string) {
  const { data: recipient, error: recipientError } = await admin
    .from("care_recipients")
    .select("id, owner_id, display_name")
    .eq("id", careRecipientId)
    .maybeSingle();

  if (recipientError) throw recipientError;
  if (!recipient) return null;

  if (recipient.owner_id === userId) {
    return { role: "owner" as const, recipient };
  }

  const { data: member, error: memberError } = await admin
    .from("care_recipient_members")
    .select("role, status")
    .eq("care_recipient_id", careRecipientId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (memberError) throw memberError;
  if (!member) return null;

  return {
    role: member.role as "owner" | "caregiver" | "viewer",
    recipient,
  };
}

async function packetForUser(admin: any, userId: string, packetId: string) {
  const { data, error } = await admin
    .from("care_packet_exports")
    .select("id, care_recipient_id, created_by, packet_type, status")
    .eq("id", packetId)
    .maybeSingle();

  if (error) throw error;
  if (!data || data.created_by !== userId) return null;
  return data;
}

async function writeAudit(
  admin: any,
  input: {
    careRecipientId: string;
    actorUserId: string;
    action: string;
    packetId: string;
    summary: string;
  },
) {
  const { error } = await admin.from("care_audit_events").insert({
    care_recipient_id: input.careRecipientId,
    actor_user_id: input.actorUserId,
    action: input.action,
    entity_type: "care_packet_exports",
    entity_id: input.packetId,
    summary: input.summary,
  });
  if (error) throw error;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Authentication required" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Server configuration unavailable" }, 500);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser(token);

    if (userError || !user) return json({ error: "Invalid session" }, 401);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const sessionId = jwtSessionId(token);
    if (!sessionId) {
      return json({ error: "Session is no longer active" }, 401);
    }

    const { data: sessionActive, error: sessionError } = await admin.rpc(
      "service_session_is_active",
      {
        target_user_id: user.id,
        target_session_id: sessionId,
      },
    );
    if (sessionError || sessionActive !== true) {
      return json({ error: "Session is no longer active" }, 401);
    }

    const payload = await req.json().catch(() => ({}));
    const action = String(payload.action ?? "");

    if (action === "start") {
      const careRecipientId = String(payload.careRecipientId ?? "");
      const packetType = String(payload.packetType ?? "");
      const observationLimit = Number(payload.observationLimit ?? 5);
      const receiverNote = String(payload.receiverNote ?? "").trim();
      const templateVersion = Number(payload.templateVersion ?? 2);
      const sections = Array.isArray(payload.sections)
        ? [...new Set(payload.sections.map((value: unknown) => String(value)))]
        : [];
      const documentIds = Array.isArray(payload.selectedDocumentIds)
        ? [...new Set(payload.selectedDocumentIds.map((value: unknown) => String(value)))]
        : [];
      const contactIds = Array.isArray(payload.selectedContactIds)
        ? [...new Set(payload.selectedContactIds.map((value: unknown) => String(value)))]
        : [];
      const communicationIds = Array.isArray(payload.selectedCommunicationIds)
        ? [...new Set(payload.selectedCommunicationIds.map((value: unknown) => String(value)))]
        : [];

      if (!careRecipientId) {
        return json({ error: "Care profile is required." }, 400);
      }
      if (
        packetType !== "visit" &&
        packetType !== "handoff" &&
        packetType !== "emergency"
      ) {
        return json({ error: "Unsupported packet type." }, 400);
      }
      if (receiverNote.length > 1200) {
        return json({ error: "Receiver note is too long." }, 400);
      }
      if (!Number.isInteger(templateVersion) || templateVersion < 1 || templateVersion > 10) {
        return json({ error: "Unsupported packet template version." }, 400);
      }
      if (
        !Number.isInteger(observationLimit) ||
        observationLimit < 1 ||
        observationLimit > 20
      ) {
        return json({ error: "Observation limit must be between 1 and 20." }, 400);
      }
      if (!sections.length || sections.some((section) => !ALLOWED_SECTIONS.has(section))) {
        return json({ error: "Choose at least one valid packet section." }, 400);
      }
      if (documentIds.length > 20) {
        return json({ error: "Choose no more than 20 vault documents." }, 400);
      }
      if (contactIds.length > 30) {
        return json({ error: "Choose no more than 30 care contacts." }, 400);
      }
      if (communicationIds.length > 30) {
        return json({ error: "Choose no more than 30 communication entries." }, 400);
      }

      const access = await careAccess(admin, user.id, careRecipientId);
      if (!access) return json({ error: "Care profile access denied." }, 403);
      if (access.role === "viewer") {
        return json(
          { error: "Viewer access cannot create portable care packets." },
          403,
        );
      }

      if (documentIds.length) {
        const { data: documents, error: documentsError } = await admin
          .from("care_documents")
          .select("id")
          .eq("care_recipient_id", careRecipientId)
          .eq("status", "ready")
          .in("id", documentIds);

        if (documentsError) throw documentsError;

        const validIds = new Set((documents ?? []).map((row) => row.id));
        if (documentIds.some((id) => !validIds.has(id))) {
          return json(
            { error: "One or more selected vault documents are unavailable." },
            400,
          );
        }
      }

      if (contactIds.length) {
        const { data: contacts, error: contactsError } = await admin
          .from("care_contacts")
          .select("id")
          .eq("care_recipient_id", careRecipientId)
          .in("id", contactIds);

        if (contactsError) throw contactsError;

        const validContactIds = new Set((contacts ?? []).map((row) => row.id));
        if (contactIds.some((id) => !validContactIds.has(id))) {
          return json(
            { error: "One or more selected care contacts are unavailable." },
            400,
          );
        }
      }

      if (communicationIds.length) {
        const { data: communications, error: communicationsError } = await admin
          .from("care_communications")
          .select("id")
          .eq("care_recipient_id", careRecipientId)
          .in("id", communicationIds);

        if (communicationsError) throw communicationsError;

        const validCommunicationIds = new Set(
          (communications ?? []).map((row) => row.id),
        );
        if (communicationIds.some((id) => !validCommunicationIds.has(id))) {
          return json(
            { error: "One or more selected communication entries are unavailable." },
            400,
          );
        }
      }

      const { data: packet, error: insertError } = await admin
        .from("care_packet_exports")
        .insert({
          care_recipient_id: careRecipientId,
          created_by: user.id,
          packet_type: packetType,
          included_sections: sections,
          selected_document_ids: documentIds,
          selected_contact_ids: contactIds,
          selected_communication_ids: communicationIds,
          observation_limit: observationLimit,
          template_version: templateVersion,
          receiver_note: receiverNote || null,
          status: "started",
        })
        .select("id, started_at")
        .single();

      if (insertError) throw insertError;

      await writeAudit(admin, {
        careRecipientId,
        actorUserId: user.id,
        action: "packet_export_started",
        packetId: packet.id,
        summary:
          packetType === "visit"
            ? "Visit packet export started"
            : packetType === "emergency"
              ? "Emergency information packet export started"
              : "Caregiver handoff packet export started",
      });

      return json({ packetId: packet.id, startedAt: packet.started_at });
    }

    if (action === "complete" || action === "fail") {
      const packetId = String(payload.packetId ?? "");
      if (!packetId) return json({ error: "Packet is required." }, 400);

      const packet = await packetForUser(admin, user.id, packetId);
      if (!packet) return json({ error: "Packet export not found." }, 404);

      if (action === "complete") {
        if (packet.status === "completed") return json({ ok: true });

        const { error } = await admin
          .from("care_packet_exports")
          .update({
            status: "completed",
            completed_at: new Date().toISOString(),
            failed_at: null,
          })
          .eq("id", packet.id)
          .eq("created_by", user.id);

        if (error) throw error;

        await writeAudit(admin, {
          careRecipientId: packet.care_recipient_id,
          actorUserId: user.id,
          action: "packet_export_completed",
          packetId: packet.id,
          summary:
            packet.packet_type === "visit"
              ? "Visit packet print/share workflow completed"
              : packet.packet_type === "emergency"
                ? "Emergency information packet print/share workflow completed"
                : "Caregiver handoff packet print/share workflow completed",
        });

        return json({ ok: true });
      }

      if (packet.status === "failed") return json({ ok: true });

      const { error } = await admin
        .from("care_packet_exports")
        .update({
          status: "failed",
          failed_at: new Date().toISOString(),
        })
        .eq("id", packet.id)
        .eq("created_by", user.id);

      if (error) throw error;

      await writeAudit(admin, {
        careRecipientId: packet.care_recipient_id,
        actorUserId: user.id,
        action: "packet_export_failed",
        packetId: packet.id,
        summary:
          packet.packet_type === "visit"
            ? "Visit packet print/share workflow failed"
            : packet.packet_type === "emergency"
              ? "Emergency information packet print/share workflow failed"
              : "Caregiver handoff packet print/share workflow failed",
      });

      return json({ ok: true });
    }

    return json({ error: "Unsupported packet action" }, 400);
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error ? error.message : "Unexpected packet export error",
      },
      500,
    );
  }
});
