/**
 * Bo's travel search through Composio's ixigo toolkit (`ixigo_mcp`), EXPERIMENTAL.
 *
 * Off unless BOTH the `bo_travel_ixigo` flag is on (fail-closed: a missing row
 * or a failed flag read is off) AND COMPOSIO_API_KEY is set. Off, this returns
 * no tools and Bo is exactly what it was before. To drop the Composio approach,
 * leave the flag off, or delete this file and its three lines in app/api/bo/route.ts.
 *
 * Search only: ixigo's toolkit finds flights, hotels, flight status and airport
 * cabs and makes ixigo booking links. The user books and pays on ixigo, so
 * nothing here moves money and no approval card is needed. Only the slugs in
 * ALLOWED are exposed, so a booking tool added to the toolkit later stays out
 * until someone lists it here.
 *
 * Instant toolkit: no ixigo account or key; each call is billed to the
 * Composio balance. Whether a paid app may use it commercially is still an
 * open question with Composio (asked 2026-12-16), which is why this is a flag.
 *
 * REST, no SDK: GET /api/v3.1/tools?toolkit_slug=ixigo_mcp for the schemas
 * (cached per warm instance), POST /api/v3.1/tools/execute/{slug} per call.
 * No user id or user data goes to Composio beyond the search the user asked for.
 */

import { jsonSchema, tool, type Tool } from "ai";
import { getServerFlag } from "@/lib/feature-flags-server";
import { sanitizeToolSchema } from "@/lib/mcp/schema";
import { compactToolResult } from "@/lib/bo/trim";
import { addTaskEvent } from "@/lib/bo/tasks";

export const TRAVEL_FLAG = "bo_travel_ixigo";
const API = "https://backend.composio.dev/api/v3.1";
const PREFIX = "IXIGO_MCP_";
const NAMESPACE = "ixigo_travel__";
const TIMEOUT_MS = 20_000;
const SCHEMA_TTL_MS = 60 * 60_000;

/** Read-only ixigo tools Bo may call. Anything else in the toolkit is ignored. */
export const ALLOWED = new Set([
  "IXIGO_MCP_SEARCH_FLIGHTS",
  "IXIGO_MCP_GET_FLIGHT_DETAILS",
  "IXIGO_MCP_COMBINE_ROUNDTRIP_FARE",
  "IXIGO_MCP_SEARCH_HOTELS",
  "IXIGO_MCP_TRACK_FLIGHT",
  "IXIGO_MCP_SEARCH_AIRPORT_CABS",
  "IXIGO_MCP_SHORTEN_IXIGO_URL",
]);

/** "IXIGO_MCP_SEARCH_FLIGHTS" → "ixigo_travel__search_flights". */
export function travelToolName(slug: string): string {
  return NAMESPACE + slug.slice(PREFIX.length).toLowerCase();
}

export function isTravelTool(name: string): boolean {
  return name.startsWith(NAMESPACE);
}

/** Shown to Bo only while the tools are on. */
export const TRAVEL_LINE = `TRAVEL (ixigo). ${NAMESPACE}* tools search live flights, hotels, flight status and airport cabs on ixigo. They only search: you cannot book, hold or pay for travel. Show the best few options with price and times exactly as the result gives them, and send the user to ixigo to book using only a link from a tool result; never write a link yourself. Never say travel is booked.`;

interface ComposioTool {
  slug: string;
  description?: string;
  input_parameters?: unknown;
}

let schemaCache: { at: number; tools: ComposioTool[] } | null = null;

async function composio(path: string, apiKey: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`composio ${res.status}`);
  return res.json();
}

async function listTools(apiKey: string): Promise<ComposioTool[]> {
  if (schemaCache && Date.now() - schemaCache.at < SCHEMA_TTL_MS) return schemaCache.tools;
  const body = (await composio(`/tools?toolkit_slug=ixigo_mcp&toolkit_versions=latest&limit=50`, apiKey)) as { items?: ComposioTool[] };
  const tools = (body.items ?? []).filter((t) => ALLOWED.has(t.slug));
  schemaCache = { at: Date.now(), tools };
  return tools;
}

/**
 * The ixigo tools for this turn, keyed by tool name; empty when the flag is
 * off, the key is missing, or Composio cannot be reached (Bo carries on with
 * food only — travel never blocks an order).
 */
export async function buildTravelTools(ctx: { userId: string; taskId: string }): Promise<Record<string, Tool>> {
  const apiKey = process.env.COMPOSIO_API_KEY ?? "";
  if (!apiKey || !(await getServerFlag(TRAVEL_FLAG))) return {};
  let listed: ComposioTool[];
  try {
    listed = await listTools(apiKey);
  } catch (e) {
    console.error("bo travel: ixigo tool list failed:", e instanceof Error ? e.message : e);
    return {};
  }
  const out: Record<string, Tool> = {};
  for (const t of listed) {
    out[travelToolName(t.slug)] = tool({
      description: `[travel, search only] ${(t.description ?? "").slice(0, 600)}`,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      inputSchema: jsonSchema(sanitizeToolSchema(t.input_parameters ?? { type: "object", properties: {} }) as any),
      execute: async (args: unknown) => {
        try {
          const r = (await composio(`/tools/execute/${t.slug}`, apiKey, {
            method: "POST",
            // A fixed id, not the user's: instant toolkits need no account.
            body: JSON.stringify({ user_id: "meshi-bo", connected_account_id: "instant_account", version: "latest", arguments: args ?? {} }),
          })) as { successful?: boolean; data?: unknown; error?: string | null };
          await addTaskEvent(ctx.userId, ctx.taskId, "tool_result", { tool: `travel.${t.slug.slice(PREFIX.length).toLowerCase()}`, summary: r.successful ? "ok" : "error" });
          if (!r.successful) return { error: "ixigo_search_failed", message: (r.error ?? "ixigo returned no result").slice(0, 300) };
          return compactToolResult({ structuredContent: r.data });
        } catch (e) {
          console.error(`bo travel: ${t.slug} failed:`, e instanceof Error ? e.message : e);
          return { error: "ixigo_unavailable", message: "ixigo search is unavailable right now. Tell the user and carry on." };
        }
      },
    });
  }
  return out;
}
