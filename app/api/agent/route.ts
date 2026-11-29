/**
 * Retired: the pre-Bo Swiggy agent. Ordering goes only through /api/bo, where
 * the user approves each order and booking on a signed Approval card.
 *
 * Answers 410 rather than being deleted so a tab opened before the deploy
 * shows a sentence instead of a 404 page. Do not restore the old handler.
 */
export function POST() {
  return Response.json(
    { error: "agent_retired", message: "Ordering has moved. Reload this page to continue with Bo." },
    { status: 410 },
  );
}
