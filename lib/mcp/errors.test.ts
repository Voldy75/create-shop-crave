import { expect, test } from "vitest";
import { StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpError } from "@modelcontextprotocol/sdk/types.js";
import { mcpErrorKind } from "./errors";

test.each([
  // Swiggy's real answer to a bad token, and the same status with no useful text.
  [new StreamableHTTPError(401, 'Error POSTing to endpoint: {"error": "invalid_token"}'), "reconnect"],
  [new StreamableHTTPError(401, "Error POSTing to endpoint: "), "reconnect"],
  [new StreamableHTTPError(401, "Error POSTing to endpoint: session timeout"), "reconnect"],
  [new StreamableHTTPError(419, "Error POSTing to endpoint: "), "reconnect"],
  [new McpError(-32001, "Session invalid"), "reconnect"],
  [new Error("Your session has expired"), "reconnect"],
  [new StreamableHTTPError(429, "Error POSTing to endpoint: "), "busy"],
  [new McpError(-32000, "Slow down"), "busy"],
  // The SDK's own failures share Swiggy's codes.
  [new McpError(-32001, "Request timed out"), "error"],
  [new McpError(-32000, "Connection closed"), "error"],
  // Digits and words that only look like a login or limit problem.
  [new McpError(-32603, "Restaurant 24018 not found, total 4290"), "error"],
  [new McpError(-32603, "Coupon expired"), "error"],
  [new StreamableHTTPError(500, "Error POSTing to endpoint: "), "error"],
  [null, "error"],
])("%s is %s", (err, kind) => {
  expect(mcpErrorKind(err)).toBe(kind);
});
