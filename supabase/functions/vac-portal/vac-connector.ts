/**
 * VAC portal connector.
 *
 * Copy this file into a platform you built, describe what the client may
 * manage, and serve it at one address. It uses only web standards, so it runs
 * in Next.js, Supabase Edge Functions, Cloudflare, Deno and Node 18+.
 * See docs/client-portal.md for a full example.
 */

export type Value = string | number | boolean | null;
export type Item = { id: string | number } & Record<string, Value>;
export type Actor = { id: string; email: string; role: "staff" | "client" };

export type Field = {
  key: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "number"
    | "boolean"
    | "select"
    | "date"
    | "url"
    | "email";
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
};

/** Leave out create, update or remove and the portal won't offer it. */
export type Section = {
  label: string;
  description?: string;
  columns: { key: string; label: string }[];
  fields?: Field[];
  list(query: {
    page: number;
    pageSize: number;
    search: string;
  }): Promise<{ items: Item[]; total?: number }>;
  get?(id: string): Promise<Item | null>;
  create?(values: Record<string, Value>, actor: Actor): Promise<unknown>;
  update?(
    id: string,
    values: Record<string, Value>,
    actor: Actor,
  ): Promise<unknown>;
  remove?(id: string, actor: Actor): Promise<unknown>;
};

/** Throw this to show the client a message, such as "That name is taken." */
export class PortalError extends Error {}

const MAX_AGE_SECONDS = 300;
/** Opening the admin signs someone in, so that request expires sooner. */
const OPEN_MAX_AGE_SECONDS = 60;
const encoder = new TextEncoder();

async function signatureIsValid(key: string, message: string, hex: string) {
  if (!/^[0-9a-f]{64}$/.test(hex)) return false;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    "HMAC",
    cryptoKey,
    bytes,
    encoder.encode(message),
  );
}

export function createVacConnector(config: {
  /** VAC_PORTAL_KEY, from Platform settings in the portal. */
  key: string | undefined;
  stats?: () => Promise<{ label: string; value: string | number }[]>;
  sections?: Record<string, Section>;
  /**
   * Opens the platform's own admin. Return an https address that signs this
   * person in once. Look them up by email among the platform's own admins, and
   * throw a PortalError if they aren't one.
   */
  open?: (actor: Actor) => Promise<string>;
}) {
  const sections = config.sections ?? {};
  return async function handle(request: Request): Promise<Response> {
    if (request.method !== "POST") {
      return Response.json({ error: "Use POST." }, { status: 405 });
    }

    const body = await request.text();
    const timestamp = request.headers.get("x-vac-timestamp") ?? "";
    const age = Math.abs(Date.now() / 1000 - Number(timestamp));
    const trusted =
      Boolean(config.key) &&
      /^\d+$/.test(timestamp) &&
      age <= MAX_AGE_SECONDS &&
      (await signatureIsValid(
        config.key as string,
        `${timestamp}.${body}`,
        request.headers.get("x-vac-signature") ?? "",
      ));
    if (!trusted) {
      return Response.json({ error: "Not authorised." }, { status: 401 });
    }

    try {
      const message = JSON.parse(body);

      if (message.action === "manifest") {
        return Response.json({
          opens: Boolean(config.open),
          stats: config.stats ? await config.stats() : [],
          sections: Object.entries(sections).map(([key, section]) => ({
            key,
            label: section.label,
            description: section.description,
            columns: section.columns,
            fields: section.fields ?? [],
            can: {
              create: Boolean(section.create),
              update: Boolean(section.update && section.get),
              delete: Boolean(section.remove && section.get),
            },
          })),
        });
      }

      if (message.action === "open" && config.open) {
        if (age > OPEN_MAX_AGE_SECONDS) {
          throw new PortalError("That took too long. Please try again.");
        }
        return Response.json({ url: await config.open(message.actor) });
      }

      const section = Object.hasOwn(sections, message.section)
        ? sections[message.section]
        : undefined;
      if (!section) throw new PortalError("That section doesn't exist.");

      switch (message.action) {
        case "list":
          return Response.json(
            await section.list({
              page: message.page,
              pageSize: message.pageSize,
              search: message.search,
            }),
          );
        case "get": {
          const item = await section.get?.(message.id);
          if (!item) throw new PortalError("That item no longer exists.");
          return Response.json({ item });
        }
        case "create":
          if (!section.create) break;
          await section.create(message.values, message.actor);
          return Response.json({});
        case "update":
          if (!section.update) break;
          await section.update(message.id, message.values, message.actor);
          return Response.json({});
        case "delete":
          if (!section.remove) break;
          await section.remove(message.id, message.actor);
          return Response.json({});
      }
      throw new PortalError("That isn't allowed here.");
    } catch (error) {
      if (error instanceof PortalError) {
        return Response.json({ error: error.message }, { status: 400 });
      }
      console.error("VAC connector failed", error);
      return Response.json({ error: "Something went wrong." }, { status: 500 });
    }
  };
}
