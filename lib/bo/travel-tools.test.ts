/**
 * The ixigo travel tools stay off unless the flag AND the key are set, and
 * only the allowlisted search tools ever reach Bo.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const state = vi.hoisted(() => ({ flag: false }));
vi.mock("@/lib/feature-flags-server", () => ({ getServerFlag: async () => state.flag }));
vi.mock("@/lib/bo/tasks", () => ({ addTaskEvent: async () => true }));

const { buildTravelTools } = await import("./travel-tools");

const ctx = { userId: "u1", taskId: "t1" };
const listed = {
  items: [
    { slug: "IXIGO_MCP_SEARCH_FLIGHTS", description: "Search flights", input_parameters: { type: "object", properties: { origin: { type: "string" } } } },
    { slug: "IXIGO_MCP_BOOK_FLIGHT", description: "Not allowed", input_parameters: { type: "object", properties: {} } },
  ],
};
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  state.flag = false;
  process.env.COMPOSIO_API_KEY = "test-key";
  fetchMock = vi.fn(async (url: string) =>
    Response.json(url.includes("/execute/") ? { successful: true, data: { flights: [{ price: 4999 }] }, error: null } : listed)
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

test("flag off: no tools and Composio is never called", async () => {
  expect(await buildTravelTools(ctx)).toEqual({});
  expect(fetchMock).not.toHaveBeenCalled();
});

test("flag on but no key: no tools", async () => {
  state.flag = true;
  process.env.COMPOSIO_API_KEY = "";
  expect(await buildTravelTools(ctx)).toEqual({});
  expect(fetchMock).not.toHaveBeenCalled();
});

test("flag on: only allowlisted tools, and a call sends no user id", async () => {
  state.flag = true;
  const tools = await buildTravelTools(ctx);
  expect(Object.keys(tools)).toEqual(["ixigo_travel__search_flights"]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const out = await (tools.ixigo_travel__search_flights as any).execute({ origin: "DEL" }, { messages: [] });
  expect(out).toEqual({ flights: [{ price: 4999 }] });
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  expect(url).toBe("https://backend.composio.dev/api/v3.1/tools/execute/IXIGO_MCP_SEARCH_FLIGHTS");
  expect(JSON.parse(init.body)).toMatchObject({ user_id: "meshi-bo", arguments: { origin: "DEL" } });
  expect(init.body).not.toContain("u1");
});
