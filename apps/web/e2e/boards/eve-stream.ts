/**
 * Board F1's conversation, as eve's stream delivers it: the shape eve 1.25 recorded for a session that paused on
 * apply_change (NDJSON, one line per commit), with the board's words. The capture serves it in place of the agent,
 * whose stand-in model can only repeat what it is told. No delivery is consumed, so no message of the person shows:
 * the board starts on eve's reading of the price list.
 */
const at = "2026-12-20T09:00:00.000Z";
const delivery = "board-f1";
const turn = { turnId: "turn_0" };
const run = { runId: "run_0", turnId: "turn_0" };

const line = (...facts: { type: string; data: unknown; scope?: unknown }[]) => JSON.stringify({ at, facts });

export function boardConversation(productId: string) {
  const text = (partId: string, value: string) => ({
    type: "content.completed",
    data: { kind: "text", partId, phase: "reply", runId: "run_0", value },
    scope: run,
  });
  const lines = [
    line(
      { type: "session.started", data: { runtime: { agentId: "web", agentName: "web", eveVersion: "1.25.0" } } },
      {
        type: "delivery.admitted",
        data: {
          deliveryId: delivery,
          principal: { id: "board", type: "user" },
          source: { channel: "channel:eve", channelName: "eve" },
        },
      },
    ),
    line({
      type: "turn.started",
      data: { cause: { deliveryId: delivery }, follows: null, turnId: "turn_0" },
      scope: turn,
    }),
    line({ type: "model.requested", data: { owner: turn, runId: "run_0" }, scope: run }),
    line({ type: "model.started", data: { attempt: 0, modelId: "board", runId: "run_0" }, scope: run }),
    line(
      text(
        "run_0.0",
        "Dal listino 2027 vedo che PA-200 ha 3 larghezze standard e un montante aggiuntivo sopra i 4,5 m. Ti propongo il Modulo «Struttura» con questi attributi.",
      ),
    ),
    line({
      type: "call.requested",
      data: {
        callId: "call_1",
        capability: { kind: "tool", name: "apply_change" },
        input: {
          productId,
          command: {
            type: "rule.add",
            rule: {
              id: "r_15",
              label: "Montante centrale",
              when: { k: "cmp", op: ">", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: 4500 } },
              actions: [{ do: "require", attr: "montante_centrale", values: [true] }],
            },
          },
          summary: "Aggiungi Rule R-07 · montante centrale",
        },
        owner: { runId: "run_0" },
      },
      scope: run,
    }),
    line(
      text(
        "run_0.1",
        "Prima di continuare: la profondità massima è 3.500 o 4.000 mm? Il listino dice 4.000, la scheda tecnica 3.500.",
      ),
    ),
    line({
      type: "model.settled",
      data: { finishReason: "tool-calls", outcome: "completed", responseModelId: "board", runId: "run_0" },
      scope: run,
    }),
    line({
      type: "interaction.opened",
      data: {
        interactionId: "approval_1",
        request: {
          allowFreeform: false,
          display: "confirmation",
          kind: "approval",
          options: [
            { id: "approve", label: "Approve", style: "primary" },
            { id: "deny", label: "Deny", style: "danger" },
          ],
          prompt: "Aggiungi Rule R-07 · montante centrale",
        },
        subject: { callId: "call_1" },
      },
      scope: turn,
    }),
    line(
      { type: "turn.paused", data: { awaiting: [{ interactionId: "approval_1" }], turnId: "turn_0" }, scope: turn },
      { type: "delivery.settled", data: { deliveryId: delivery, outcome: "awaiting-input", turnId: "turn_0" } },
    ),
  ];
  return { body: `${lines.join("\n")}\n`, tail: lines.length };
}

/**
 * Board G9's conversation (F4.9): the person's request, eve's line and its proposal of four values, in the shape eve
 * 1.25 recorded for a finished turn that called propose_configuration (the stand-in model's run, with the board's
 * words). The panel reads the proposal with the engine on the page, so the tool's own answer is not shown.
 */
export function boardConfiguration(productId: string) {
  const id = "board-g9";
  const lines = [
    line(
      { type: "session.started", data: { runtime: { agentId: "web", agentName: "web", eveVersion: "1.25.0" } } },
      {
        type: "delivery.admitted",
        data: {
          deliveryId: id,
          principal: { id: "board", type: "user" },
          source: { channel: "channel:eve", channelName: "eve" },
        },
      },
    ),
    line(
      { type: "turn.started", data: { cause: { deliveryId: id }, follows: null, turnId: "turn_0" }, scope: turn },
      {
        type: "delivery.consumed",
        data: {
          deliveryId: id,
          parts: [
            {
              kind: "text",
              text: "Mi serve una pergola per il dehors di un ristorante, 5 metri per 4, antracite, con luci.",
            },
          ],
          turnId: "turn_0",
        },
        scope: turn,
      },
    ),
    line({ type: "model.requested", data: { owner: turn, runId: "run_0" }, scope: run }),
    line({ type: "model.started", data: { attempt: 0, modelId: "board", runId: "run_0" }, scope: run }),
    line({
      type: "content.completed",
      data: {
        kind: "text",
        partId: "run_0.0",
        phase: "reply",
        runId: "run_0",
        value: "Ecco una proposta. Il motore l'ha già controllata.",
      },
      scope: run,
    }),
    line({
      type: "call.requested",
      data: {
        callId: "call_1",
        capability: { kind: "tool", name: "propose_configuration" },
        input: { productId, selections: { larghezza: 5000, profondita: 4000, colore: "ral7016", led: true } },
        owner: { runId: "run_0" },
      },
      scope: run,
    }),
    line({ type: "call.started", data: { callId: "call_1" }, scope: run }),
    line({
      type: "call.settled",
      data: { callId: "call_1", outcome: "completed", output: "<app-data>\n{}\n</app-data>" },
      scope: run,
    }),
    line({
      type: "model.settled",
      data: { finishReason: "stop", outcome: "completed", responseModelId: "board", runId: "run_0" },
      scope: run,
    }),
    line(
      { type: "turn.settled", data: { outcome: "completed", reply: ["run_0.0"], turnId: "turn_0" }, scope: turn },
      { type: "delivery.settled", data: { deliveryId: id, outcome: "handled", turnId: "turn_0" } },
    ),
  ];
  return { body: `${lines.join("\n")}\n`, tail: lines.length };
}
