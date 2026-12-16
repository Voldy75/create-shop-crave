import { streamText, isStepCount, toUIMessageStream, createUIMessageStreamResponse } from "ai";
import { denyIfRestricted } from "@/lib/auth-guard";
import { getServerModel } from "@/lib/providers";
import { activeProviders } from "@/lib/mcp/registry";
import { connectProvider, closeAll, type OpenServer } from "@/lib/mcp/client";
import { mcpErrorKind } from "@/lib/mcp/errors";
import { callbackUrlFor } from "@/lib/mcp/oauth";
import { ensureFreshConnection } from "@/lib/mcp/connections";
import { readJsonObject, requireBoUser } from "@/lib/bo/guard";
import { getFoodProfile, type FoodProfile } from "@/lib/bo/food-profile";
import { addTaskEvent, createTask, getTask, logId, reserveTaskSteps, resolveBoLimits, settleTaskSteps, updateTask, type BoLimits } from "@/lib/bo/tasks";
import { MAX_OUTPUT_TOKENS } from "@/lib/ai-messages";
import { boModelMessages, lastUserText, rejectedApprovals, lastToolName } from "@/lib/bo/messages";
import { boInstructions, deviceLine } from "@/lib/bo/prompt";
import { buildBoTools } from "@/lib/bo/swiggy-tools";
import { buildCookTools, SHOW_RECIPE } from "@/lib/bo/cook-tools";
import { buildRideTools, SHOW_RIDE } from "@/lib/bo/ride-tools";
import { buildTravelTools, isTravelTool, TRAVEL_LINE } from "@/lib/bo/travel-tools";
import { paymentLine, watchPayment } from "@/lib/bo/follow";
import { after } from "next/server";

// A turn is well under a minute; the rest is for the payment watcher that
// runs after a UPI order (lib/bo/follow.ts), which stops 20 s before this.
export const maxDuration = 300;
const WATCH_BUDGET_MS = (maxDuration - 20) * 1000;

/**
 * Bo, the autonomous food agent (Phase 2). Behind the bo_agent flag: off, this
 * route 404s and chat is plain /api/chat.
 *
 * One request = one turn of one TASK (lib/bo/tasks.ts). The first turn
 * creates the task and spends one unit of the daily task quota; later turns
 * send the X-Bo-Task-Id they were given back as `taskId` and cost nothing
 * more, bounded instead by the per-turn and per-task step caps.
 *
 * Money and bookings: see lib/bo/swiggy-tools.ts. Approvals are HMAC-signed
 * with BO_APPROVAL_SECRET; with it unset Bo can still plan and fill carts but
 * cannot order or book.
 *
 * No BYOK here: a task can spend real money, so it always runs on the
 * server model under the task quota.
 */

const TASK_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILED = "Bo couldn't reach the AI model just now. Please try again in a moment.";

function approvalSecret(): string | null {
  const s = process.env.BO_APPROVAL_SECRET ?? "";
  return s.length >= 32 ? s : null;
}

/** Swiggy failed before Bo could start: say what the user can do about it. */
function swiggyFailure(errs: unknown[], error: string, message: string): Response {
  const kinds = errs.map(mcpErrorKind);
  if (kinds.includes("reconnect")) {
    return Response.json(
      { error: "swiggy_reconnect_required", message: "Your Swiggy login no longer works. In Settings, disconnect Swiggy and connect it again." },
      { status: 412 }
    );
  }
  // Not a 429: the chat screens read that as the user's own daily limit.
  if (kinds.includes("busy")) {
    return Response.json({ error: "swiggy_busy", message: "Swiggy is busy right now. Try again in a minute." }, { status: 502 });
  }
  return Response.json({ error, message }, { status: 502 });
}

export async function POST(req: Request) {
  const guard = await requireBoUser();
  if (guard instanceof Response) return guard;
  const { user, profile: account } = guard;
  const restricted = denyIfRestricted(account);
  if (restricted) return restricted;

  const body = await readJsonObject(req);
  if (!body || !Array.isArray(body.messages)) {
    return Response.json({ error: "missing_messages" }, { status: 400 });
  }
  const messages = await boModelMessages(body.messages);
  if (messages.length === 0) {
    return Response.json({ error: "invalid_messages", message: "That message is empty or too long. Please shorten it." }, { status: 400 });
  }
  const requestedTask = typeof body.taskId === "string" && TASK_ID.test(body.taskId) ? body.taskId : null;
  if (body.taskId !== undefined && body.taskId !== null && !requestedTask) {
    return Response.json({ error: "invalid_task" }, { status: 400 });
  }

  // Only decides which way to pay is offered; the client reports it (lib/bo/device.ts).
  const device = body.device === "phone" || body.device === "desktop" ? body.device : null;

  // Consent decides what Bo may use AND what the task row may keep: without a
  // current consent the profile is not read into the prompt and the intent
  // text is not stored (the row exists only for metering and approvals).
  let foodProfile: FoodProfile | null = null;
  try {
    const { consent, profile } = await getFoodProfile(user.id);
    if (consent.profile && !consent.stale) foodProfile = profile;
  } catch (e) {
    console.error(`bo[${logId(user.id)}] profile read failed:`, e instanceof Error ? e.message : e);
  }

  // Swiggy connection first, so a disconnected user is not charged a task.
  const connected: { providerId: string; accessToken: string }[] = [];
  let sawExpired = false;
  for (const p of await activeProviders()) {
    const result = await ensureFreshConnection(user.id, p, callbackUrlFor(req, p.id));
    if (result.status === "none") continue;
    if (result.status === "expired") {
      sawExpired = true;
      continue;
    }
    connected.push({ providerId: p.id, accessToken: result.connection.accessToken });
  }
  if (connected.length === 0) {
    return Response.json(
      {
        error: "swiggy_reconnect_required",
        message: sawExpired
          ? "Your Swiggy session expired and could not be renewed. Reconnect to keep ordering."
          : "Connect your Swiggy account in Settings → Connections first.",
      },
      { status: 412 }
    );
  }

  // Task: continue the user's own, or start one (spends quota, fails closed).
  const startedAt = Date.now();
  let taskId: string;
  let limits: BoLimits;
  let stepsSoFar = 0;
  let taskPlan: Record<string, unknown> | undefined;
  try {
    if (requestedTask) {
      const task = await getTask(user.id, requestedTask);
      if (!task) return Response.json({ error: "task_not_found" }, { status: 404 });
      taskId = task.id;
      stepsSoFar = task.steps;
      taskPlan = task.plan;
      limits = await resolveBoLimits(user.id);
    } else {
      const created = await createTask(user.id, foodProfile ? lastUserText(body.messages) : "");
      if (!created.ok) {
        return Response.json(
          { error: "task_limit_reached", used: created.used, limit: created.limit, message: "You’ve used today’s Bo tasks. Try again tomorrow." },
          { status: 429 }
        );
      }
      taskId = created.taskId;
      limits = created.limits;
    }
  } catch (e) {
    console.error(`bo[${logId(user.id)}] task start failed:`, e instanceof Error ? e.message : e);
    return Response.json({ error: "task_unavailable", message: "Bo is unavailable right now. Please try again." }, { status: 503 });
  }

  const capReached = () =>
    Response.json(
      { error: "task_step_cap", taskId, message: "This task has run as far as it can. Start a new one with Bo." },
      { status: 429 }
    );
  if (stepsSoFar >= limits.maxStepsPerTask) return capReached();

  const rejected = rejectedApprovals(body.messages);
  for (const r of rejected) {
    await addTaskEvent(user.id, taskId, "approval_rejected", { tool: r.tool ?? undefined, data: { toolCallId: r.toolCallId } });
  }
  // A "Change" tap hands the task back to Bo; it is no longer waiting on the user.
  if (rejected.length) await updateTask(user.id, taskId, { status: "planning" }).catch(() => {});

  const failures: unknown[] = [];
  const open: OpenServer[] = (
    await Promise.all(connected.map((c) => connectProvider(c.providerId, c.accessToken, (e) => failures.push(e))))
  ).flat();
  if (open.length === 0) {
    return swiggyFailure(failures, "swiggy_connect_failed", "Couldn't reach Swiggy. Try again in a moment.");
  }

  let paymentPending = false;
  let built: Awaited<ReturnType<typeof buildBoTools>>;
  try {
    built = await buildBoTools(open, {
      userId: user.id,
      taskId,
      approvalSecret: approvalSecret(),
      device,
      onPaymentPending: () => {
        paymentPending = true;
      },
    });
  } catch (err) {
    await closeAll(open);
    console.error(`bo[${logId(user.id)}] tool discovery failed:`, err instanceof Error ? err.message.slice(0, 300) : err);
    return swiggyFailure([err], "tool_discovery_failed", "Couldn't load Swiggy's tools. Try again.");
  }

  // The turn's steps are taken before the model runs; finish() returns the rest.
  let turnSteps = 0;
  try {
    turnSteps = await reserveTaskSteps(user.id, taskId, limits.maxStepsPerTurn, limits.maxStepsPerTask);
  } catch (e) {
    await closeAll(open);
    console.error(`bo[${logId(user.id)}] step reservation failed:`, e instanceof Error ? e.message : e);
    return Response.json({ error: "task_unavailable", message: "Bo is unavailable right now. Please try again." }, { status: 503 });
  }
  if (turnSteps === 0) {
    await closeAll(open);
    return capReached();
  }

  let steps = 0;
  let toolCalls = 0;
  // Exactly once, from whichever way the turn ends (finish, closed tab, or a
  // stream error such as a forged approval): the spent steps still count.
  let finished = false;
  let turnEnded: () => void = () => {};
  const ended = new Promise<void>((r) => (turnEnded = r));
  const finish = async () => {
    if (finished) return;
    finished = true;
    await settleTaskSteps(user.id, taskId, turnSteps - steps, toolCalls);
    await closeAll(open);
    turnEnded();
  };
  // After the response: if this turn left a UPI payment pending, watch it —
  // this keeps running when the user closes the chat.
  after(async () => {
    await ended;
    if (paymentPending) await watchPayment(user.id, taskId, startedAt + WATCH_BUDGET_MS, (id) => callbackUrlFor(req, id));
  });
  const secret = approvalSecret();
  // The Swiggy service Bo is working in decides which tools a step sees
  // (lib/bo/swiggy-tools.ts activeToolNames): it carries over from earlier
  // turns and follows Bo's latest tool call within this one.
  let focus = built.serviceOf(lastToolName(body.messages) ?? "");
  // "Cook it yourself" and the ride hand-off are always on offer next to the Swiggy tools.
  // Typed as a plain record like the Swiggy set (tool names are only known at runtime).
  // ixigo travel search: empty unless the bo_travel_ixigo flag is on (lib/bo/travel-tools.ts).
  const travel = await buildTravelTools({ userId: user.id, taskId });
  const tools: typeof built.tools = { ...built.tools, ...buildCookTools({ userId: user.id, taskId }), ...buildRideTools({ userId: user.id, taskId }), ...travel };
  const active = () => [...built.activeToolNames(focus), SHOW_RECIPE, SHOW_RIDE, ...Object.keys(travel)];
  let result;
  try {
    result = streamText({
      model: getServerModel(),
      instructions: [boInstructions(foodProfile), deviceLine(device), paymentLine(taskPlan), Object.keys(travel).length ? TRAVEL_LINE : ""].filter(Boolean).join("\n\n"),
      messages,
      tools,
      toolChoice: "auto",
      activeTools: active(),
      prepareStep: ({ steps }) => {
        for (const c of steps.at(-1)?.toolCalls ?? []) focus = built.serviceOf(c.toolName) ?? focus;
        return { activeTools: active() };
      },
      // The recipe and ride cards and ixigo search move no money: they never need the user's approval.
      toolApproval: (o) =>
        o.toolCall.toolName === SHOW_RECIPE || o.toolCall.toolName === SHOW_RIDE || isTravelTool(o.toolCall.toolName) ? undefined : built.toolApproval(o),
      // Without a secret toolApproval denies every approval tool, so the SDK
      // never issues an approval that could not be verified.
      ...(secret ? { experimental_toolApprovalSecret: secret } : {}),
      // Stop pressed or tab closed: end after the current step, never inside an order.
      stopWhen: [isStepCount(turnSteps), () => req.signal.aborted],
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      onStepEnd: async (step) => {
        steps += 1;
        toolCalls += step.toolCalls.length;
        for (const c of step.toolCalls) {
          await addTaskEvent(user.id, taskId, "tool_call", { tool: c.toolName.replace(/^[a-z]+_/, "").replace("__", ".") });
        }
      },
      onError: async ({ error }) => {
        console.error(`bo[${logId(user.id)}] model stream failed:`, error instanceof Error ? error.message.slice(0, 300) : error);
        await finish();
      },
      onEnd: finish,
      onAbort: finish,
    });
  } catch (err) {
    await finish();
    console.error(`bo[${logId(user.id)}] model call failed:`, err instanceof Error ? err.message.slice(0, 300) : err);
    return Response.json({ error: "agent_failed", message: FAILED }, { status: 500 });
  }

  // Read the turn to its end even if the client stops reading, so finish() runs.
  void result.consumeStream();
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream, onError: () => FAILED }),
    headers: { "X-Bo-Task-Id": taskId, "X-Swiggy-Tools": String(built.count) },
  });
}
