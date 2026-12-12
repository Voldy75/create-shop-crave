/** What a failed MCP call means for the user: renew the login, wait, or neither. */
export type McpErrorKind = "reconnect" | "busy" | "error";

export function mcpErrorKind(err: unknown): McpErrorKind {
  const msg = err instanceof Error ? err.message : "";
  // HTTP failures carry the status in `code`; the text need not contain it.
  const code = (err as { code?: unknown } | null)?.code;
  if (code === 401 || code === 419) return "reconnect";
  if (code === 429) return "busy";
  // The SDK uses -32001 / -32000 for its own timeouts and dropped connections;
  // from Swiggy the same codes mean a bad login / too many requests.
  if (/timed out|timeout|connection closed|cancelled|AbortError/i.test(msg)) return "error";
  if (code === -32001) return "reconnect";
  if (code === -32000) return "busy";
  if (/\b(401|419)\b|unauthori[sz]ed|unauthenticated|invalid_token|revoked|(token|session|login)\b.{0,20}\bexpired/i.test(msg)) return "reconnect";
  if (/\b429\b|too many requests|rate.?limit/i.test(msg)) return "busy";
  return "error";
}
