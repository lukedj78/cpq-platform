/**
 * The ui-sdk agent bridge over this design system's components (ADR 0019). An agent reads the page's components
 * (`snapshot`, `query`) and acts on them (`act`) as a person would. A control marked `data-agent-confirm` waits for
 * the person: with no `allow` given here, an agent that tries it is told to ask them.
 *
 * Two things on top of ui-sdk's own bridge:
 * - **Facts.** What the page states that no component holds, like the price of what is being configured, set with
 *   `setAgentFact` and listed at the end of `snapshot` (and after each `act`) as `{ component: "fact" }` entries with a
 *   structured value, so an agent reads `432.61 EUR`, not text from the page.
 * - **Steps.** A field on another step of a stepper is not on the page until that step opens, and ui-sdk looks behind
 *   tabs and closed sections but not a stepper's steps. When a step of `act` finds nothing (or only the stepper, whose
 *   step bears the same name as the field), the bridge opens each step in turn and tries again from there.
 *
 * Created once per page, in the browser, and kept on `window.cpqAgent` so a console can reach it.
 *
 * Inside the app the bridge belongs to one page (`startPageAgentBridge`): it goes on with the page and off with it, and the
 * app's frame around it (menu, organization, account) is marked `data-agent-hidden`, which no agent sees or reaches.
 */
import type { AgentComponent, AgentStep, createAgent } from '@ui-sdk/react/agent'

type RawAgent = ReturnType<typeof createAgent>
type ActResult = Awaited<ReturnType<RawAgent['act']>>

/** A fact the page states, by name: its words and its value, as structured data. */
export interface AgentFact {
  label: string
  value: unknown
}

export interface AgentBridge {
  snapshot: () => AgentComponent[]
  query: RawAgent['query']
  act: (input: { steps: AgentStep[] }, options?: { signal?: AbortSignal }) => Promise<ActResult & { facts: Record<string, AgentFact> }>
  subscribe: RawAgent['subscribe']
  tools: { name: string; description: string; inputSchema: unknown }[]
}

declare global {
  interface Window {
    cpqAgent?: AgentBridge
  }
}

const facts = new Map<string, AgentFact>()

/** Sets what the page states under `name` (null removes it). The next snapshot and act report it. */
export function setAgentFact(name: string, fact: AgentFact | null): void {
  if (fact) facts.set(name, fact)
  else facts.delete(name)
}

const factEntries = (): AgentComponent[] =>
  [...facts].map(([name, f]) => ({ ref: `fact:${name}`, component: 'fact', label: f.label, value: f.value, actions: [] }))

/** After a change, React renders and the page sets its facts in an effect: two frames are enough for both. */
const settled = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))

/** A step whose component is not on this step of the page (or is only the stepper, named like the field). */
const notHere = (r: ActResult) => /^No |takes no /.test(r.error?.message ?? '')

/** A step that a person must do, or on what no agent may touch, stays theirs: never look for another way round it. */
const needsPerson = (r: ActResult) => /needs a person|available to agents/i.test(r.error?.message ?? '')

/**
 * Opens a stepper's step: straight there, or, for a step a linear stepper won't jump to until the ones before it are
 * done, one step forward at a time, as a person pressing Next would.
 */
async function openStep(raw: RawAgent, ref: string, value: unknown, options: { signal?: AbortSignal } | undefined) {
  if ((await raw.act({ steps: [{ ref, action: 'goTo', args: [value] }] }, options)).ok) return true
  for (let i = 0; i < 20; i++) {
    if (!(await raw.act({ steps: [{ ref, action: 'next' }] }, options)).ok) return false
    if (raw.snapshot().find((c) => c.ref === ref)?.value === value) return true
  }
  return false
}

/** Shifts a result's step numbers by `by`, as when its steps were the tail of a longer call. */
const shifted = (r: ActResult, by: number) => ({
  steps: r.steps.map((s) => ({ ...s, step: s.step + by })),
  error: r.error ? { ...r.error, step: r.error.step + by } : undefined,
})

/**
 * Runs the steps; where one finds nothing, opens each step of the page's steppers in turn and runs the rest from
 * there. While looking (`looking`), a step that still finds nothing is not looked for again: the caller tries the next
 * step of the stepper. Once a step is found, the steps after it start over, so they can be on yet another step.
 */
async function actAcrossSteps(
  raw: RawAgent,
  steps: AgentStep[],
  options: { signal?: AbortSignal } | undefined,
  looking = false,
): Promise<ActResult> {
  const first = await raw.act({ steps }, options)
  if (first.ok || !first.error || needsPerson(first) || looking) return first
  const at = first.error.step
  const rest = steps.slice(at)
  const steppers = raw.snapshot().filter((c) => c.component === 'stepper' && c.actions.includes('goTo'))
  for (const stepper of steppers) {
    const start = stepper.value
    for (const item of stepper.items ?? []) {
      if (item.value === start) continue
      const moved = await openStep(raw, stepper.ref, item.value, options)
      if (!moved) continue
      const found = await actAcrossSteps(raw, rest, options, true)
      if (!found.ok && found.error?.step === 0 && notHere(found)) continue
      // Found there. The steps after a later failure start over, on whichever step they are.
      const done = found.ok || !found.error ? 0 : found.error.step
      const tail =
        // Failed at once for a reason of its own (two of that name): the same again would never end.
        found.ok || !found.error || done === 0 || needsPerson(found) ? found : await actAcrossSteps(raw, rest.slice(done), options)
      const steps2 = [
        ...first.steps,
        ...shifted({ ...found, steps: found.steps.filter((s) => s.step < (found.ok ? Infinity : done)) }, at).steps,
        ...(tail === found ? [] : shifted(tail, at + done).steps),
      ]
      return { ...tail, steps: steps2, error: shifted(tail, tail === found ? at : at + done).error }
    }
    await raw.act({ steps: [{ ref: stepper.ref, action: 'goTo', args: [start] }] }, options)
  }
  return first
}

const FACTS_NOTE = ' Facts the page states, like the price, come last as { "component": "fact" } entries with a structured value.'

let started: Promise<AgentBridge> | undefined

export function startAgentBridge(): Promise<AgentBridge> {
  started ??= import('@ui-sdk/react/agent').then(({ createAgent, agentTools }) => {
    const raw = createAgent()
    const agent: AgentBridge = {
      snapshot: () => [...raw.snapshot(), ...factEntries()],
      query: raw.query,
      act: async (input, options) => {
        const result = await actAcrossSteps(raw, input.steps, options)
        await settled()
        return { ...result, facts: Object.fromEntries(facts) }
      },
      subscribe: raw.subscribe,
      tools: agentTools.map(({ name, description, inputSchema }) => ({
        name,
        description: name === 'snapshot' || name === 'act' ? description + FACTS_NOTE : description,
        inputSchema,
      })),
    }
    window.cpqAgent = agent
    return agent
  })
  return started
}

/** WebMCP, where the browser has it: `document.modelContext`. */
type ModelContext = {
  registerTool?: (tool: object, options: { signal: AbortSignal }) => Promise<unknown> | undefined
}

const OFF = 'The bridge is off: its page is closed.'

/** What left the page (a field of a page seen before) is not this page's to tell. */
const onThisPage = (list: AgentComponent[]) => list.filter((c) => !c.offPage)

/**
 * The bridge for one page of the app, on `window.cpqAgent` and through WebMCP, until the function it returns is called:
 * then it leaves both, a call under way stops at its next step, and a bridge someone kept hold of answers no more. A
 * step marked `data-agent-confirm` needs a person here as in the widget.
 */
export function startPageAgentBridge(): () => void {
  const life = new AbortController()
  void startAgentBridge().then((whole) => {
    if (life.signal.aborted) {
      if (window.cpqAgent === whole) delete window.cpqAgent
      return
    }
    const live = () => {
      if (life.signal.aborted) throw new Error(OFF)
    }
    const agent: AgentBridge = {
      snapshot: () => {
        live()
        return onThisPage(whole.snapshot())
      },
      query: async (input) => {
        live()
        const found = await whole.query(input)
        return Array.isArray(found) ? onThisPage(found) : found
      },
      act: async (input, options) => {
        live()
        const signal = options?.signal ? AbortSignal.any([life.signal, options.signal]) : life.signal
        return whole.act(input, { signal })
      },
      subscribe: whole.subscribe,
      tools: whole.tools,
    }
    window.cpqAgent = agent
    life.signal.addEventListener('abort', () => {
      if (window.cpqAgent === agent) delete window.cpqAgent
    })
    const context = (document as Document & { modelContext?: ModelContext }).modelContext
    for (const tool of agent.tools)
      context
        ?.registerTool?.(
          {
            ...tool,
            annotations: { readOnlyHint: tool.name === 'snapshot', untrustedContentHint: true, consequentialHint: tool.name === 'act' },
            execute: async (input: unknown) => {
              try {
                if (tool.name === 'snapshot') return agent.snapshot()
                if (tool.name === 'query') return await agent.query((input ?? {}) as Parameters<AgentBridge['query']>[0])
                return await agent.act(input as Parameters<AgentBridge['act']>[0])
              } catch (thrown) {
                const message = thrown instanceof Error ? thrown.message : String(thrown)
                return tool.name === 'act' ? { ok: false, error: { step: 0, message } } : { error: message }
              }
            },
          },
          { signal: life.signal },
        )
        ?.catch(() => {})
  })
  return () => {
    life.abort()
    facts.clear()
  }
}

/** The messages between a framed page and the page around it (`widget.js`). */
export const AGENT_MESSAGES = { ready: 'cpq-agent:ready', call: 'cpq-agent:call', result: 'cpq-agent:result' } as const

/**
 * When the page is framed, offers the bridge to the page around it: announces the tools (their names, descriptions
 * and schemas are public) and answers each call from the parent window with the bridge's result, sent back to that
 * call's origin only. The frame's own Content-Security-Policy already limits which sites may frame it. No `allow`:
 * a step marked `data-agent-confirm` still fails with "Needs a person".
 */
export async function offerAgentBridgeToParent(): Promise<void> {
  if (window.parent === window) return
  const agent = await startAgentBridge()
  window.addEventListener('message', async (event) => {
    const data = event.data as { type?: string; id?: unknown; tool?: unknown; input?: unknown } | null
    if (event.source !== window.parent || data?.type !== AGENT_MESSAGES.call || typeof data.id !== 'string') return
    let result: unknown
    try {
      if (data.tool === 'snapshot') result = agent.snapshot()
      else if (data.tool === 'query') result = await agent.query((data.input ?? {}) as Parameters<AgentBridge['query']>[0])
      else if (data.tool === 'act') result = await agent.act(data.input as Parameters<AgentBridge['act']>[0])
      else result = { error: `unknown tool ${String(data.tool)}` }
    } catch (thrown) {
      const message = thrown instanceof Error ? thrown.message : String(thrown)
      result = data.tool === 'act' ? { ok: false, error: { step: 0, message } } : { error: message }
    }
    window.parent.postMessage({ type: AGENT_MESSAGES.result, id: data.id, result }, event.origin)
  })
  window.parent.postMessage({ type: AGENT_MESSAGES.ready, tools: agent.tools }, '*')
}
