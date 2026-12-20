/**
 * The ui-sdk agent bridge over this design system's components (ADR 0018). An agent reads the page's components
 * (`snapshot`, `query`) and acts on them (`act`) as a person would. A control marked `data-agent-confirm` waits for
 * the person: with no `allow` given here, an agent that tries it is told to ask them.
 *
 * Created once per page, in the browser, and kept on `window.cpqAgent` so a console can reach it.
 */
import type { createAgent } from '@ui-sdk/react/agent'

export type AgentBridge = ReturnType<typeof createAgent>

declare global {
  interface Window {
    cpqAgent?: AgentBridge
  }
}

let started: Promise<AgentBridge> | undefined

export function startAgentBridge(): Promise<AgentBridge> {
  started ??= import('@ui-sdk/react/agent').then(({ createAgent }) => {
    const agent = createAgent()
    window.cpqAgent = agent
    return agent
  })
  return started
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
  const [agent, { agentTools }] = await Promise.all([startAgentBridge(), import('@ui-sdk/react/agent')])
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
  const tools = agentTools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
  window.parent.postMessage({ type: AGENT_MESSAGES.ready, tools }, '*')
}
