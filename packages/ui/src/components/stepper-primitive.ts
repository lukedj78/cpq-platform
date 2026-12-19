import { type ChangeDetails, createChange, createRovingFocus, definePrimitive, idPart } from '@ui-sdk/core'

type StepperOrientation = 'horizontal' | 'vertical'
type StepState = 'complete' | 'current' | 'upcoming' | 'error'
type StepperReason = 'item-press' | 'list-navigation' | 'previous' | 'next' | 'imperative'

type StepperOptions = {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string, details: ChangeDetails<StepperReason>) => void
  /** The steps that are done. Without it, every step before the current one is. */
  completed?: string[]
  /** Linear: a step can be reached once the ones before it have been. */
  linear?: boolean
  /** False for a strip that only shows where something stands: no buttons, no tab stop. */
  interactive?: boolean
  orientation?: StepperOrientation
  /** Every step's value, in order. */
  order?: string[]
  /** The steps in error; in a linear stepper the steps after one can't be reached. */
  errors?: string[]
  /** Steps that can't be chosen. */
  disabled?: string[]
  /** The name of a step, for an agent and the progress line. */
  getStepLabel?: (value: string) => string | undefined
}

type StepperState = {
  value: string
  /** The furthest step reached so far, remembered when going back. */
  reached: string
  focused: string | null
  /** Which way the last move went, for the panel's entrance. */
  direction: 'forward' | 'backward' | null
  order: string[]
  completed: string[] | undefined
  errors: string[]
  disabled: string[]
  linear: boolean
  interactive: boolean
  orientation: StepperOrientation
}

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()

const indexOf = (state: StepperState, value: string | null | undefined) => (value == null ? -1 : state.order.indexOf(value))

function completedOf(state: StepperState) {
  return state.completed ?? state.order.slice(0, Math.max(0, indexOf(state, state.value)))
}

/** The index of the furthest step reached: remembered, current, or the last one done. */
function furthest(state: StepperState) {
  const done = completedOf(state).map((value) => indexOf(state, value))
  return Math.max(indexOf(state, state.reached), indexOf(state, state.value), ...done)
}

function reachable(state: StepperState, value: string) {
  const index = indexOf(state, value)
  if (index < 0 || state.disabled.includes(value)) return false
  if (!state.linear || value === state.value) return true
  const firstError = state.order.findIndex((each) => state.errors.includes(each))
  const limit = Math.min(furthest(state) + 1, firstError < 0 ? Infinity : firstError)
  return index <= limit
}

function stepState(state: StepperState, value: string): StepState {
  if (state.errors.includes(value)) return 'error'
  if (completedOf(state).includes(value)) return 'complete'
  if (value === state.value) return 'current'
  return 'upcoming'
}

/** The line after a step is full once the step after it is done or current. */
function filled(state: StepperState, value: string) {
  const next = state.order[indexOf(state, value) + 1]
  if (next === undefined) return false
  return next === state.value || completedOf(state).includes(next) || indexOf(state, value) < indexOf(state, state.value)
}

const stepId = (id: string, value: string) => `${id}-step-${idPart(value)}`

const stepper = definePrimitive({
  name: 'stepper',
  options: {
    value: 'string',
    defaultValue: 'string',
    onValueChange: 'callback',
    completed: 'list',
    linear: 'boolean',
    interactive: 'boolean',
    orientation: 'string',
    order: 'list',
    errors: 'list',
    disabled: 'list',
    getStepLabel: 'callback',
  },
  controlled: ['value'],
  state: (options: StepperOptions): StepperState => {
    const order = options.order ?? []
    const value = options.value ?? options.defaultValue ?? order[0] ?? ''
    return {
      value,
      reached: value,
      focused: null,
      direction: null,
      order,
      completed: options.completed,
      errors: options.errors ?? [],
      disabled: options.disabled ?? [],
      linear: options.linear ?? true,
      interactive: options.interactive ?? true,
      orientation: options.orientation ?? 'horizontal',
    }
  },
  sync: (options) => ({
    ...(options.value === undefined ? {} : { value: options.value }),
    order: options.order ?? [],
    completed: options.completed,
    errors: options.errors ?? [],
    disabled: options.disabled ?? [],
    linear: options.linear ?? true,
    interactive: options.interactive ?? true,
    orientation: options.orientation ?? 'horizontal',
  }),
  api: (context) => {
    const change = createChange(context)
    const elements = new Map<string, HTMLElement>()

    const roving = createRovingFocus(context, {
      slot: 'step',
      key: 'focused',
      remember: false,
      orientation: () => context.store.get().orientation,
      disabled: (item) => !reachable(context.store.get(), item.key),
      preferred: (item) => item.key === context.store.get().value,
      claims: (state, item) => item.key === state.value,
    })

    const labelOf = (value: string) => {
      const named = context.options().getStepLabel?.(value)
      if (named) return named
      const title = elements.get(value)?.querySelector('[data-slot="stepper-title"]')
      return normalize(title?.textContent ?? '') || value
    }

    const find = (ref: string) => {
      const { order } = context.store.get()
      if (order.includes(ref)) return ref
      const name = normalize(ref).toLowerCase()
      const found = order.find((value) => labelOf(value).toLowerCase() === name)
      if (found) return found
      throw new Error(`No step called "${ref}". The steps, in order: ${order.map(labelOf).join(', ')}.`)
    }

    const go = (value: string, reason: StepperReason, event?: Event) => {
      const state = context.store.get()
      if (value === state.value || !reachable(state, value)) return false
      const ahead = indexOf(state, value) > indexOf(state, state.value)
      const reached = indexOf(state, state.value) > indexOf(state, state.reached) ? state.value : state.reached
      // Written before the change, so the panel that arrives knows its side; put back if the change is cancelled.
      const before = { reached: state.reached, direction: state.direction }
      context.store.set({ reached, direction: ahead ? 'forward' : 'backward' })
      const moved = change('value', value, { reason, event })
      if (!moved || context.store.get().value !== value) context.store.set(before)
      return moved
    }

    /** Why a step can't be reached now, in words an agent can act on. */
    const why = (value: string) => {
      const state = context.store.get()
      if (!state.interactive) return 'This stepper only shows where things stand: its steps can\u2019t be chosen.'
      if (state.disabled.includes(value)) return `"${labelOf(value)}" is disabled.`
      const error = state.order.find((each) => state.errors.includes(each) && indexOf(state, each) < indexOf(state, value))
      if (error) return `"${labelOf(value)}" can't be reached: "${labelOf(error)}" is in error.`
      return `"${labelOf(value)}" can't be reached yet: finish the steps before it first.`
    }

    /** A move an agent asked for: done, or an error that says why not. */
    const agentMove = (value: string | undefined, edge: string, reason: StepperReason) => {
      const state = context.store.get()
      if (!state.interactive) throw new Error(why(state.value))
      if (value === undefined) throw new Error(edge)
      if (!reachable(state, value)) throw new Error(why(value))
      return go(value, reason)
    }

    const neighbour = (offset: number) => {
      const state = context.store.get()
      return state.order[indexOf(state, state.value) + offset]
    }

    return {
      roving,
      remember(value: string, el: HTMLElement) {
        elements.set(value, el)
        return () => {
          if (elements.get(value) === el) elements.delete(value)
        }
      },
      reachable: (state: StepperState, value: string) => reachable(state, value),
      stepState: (state: StepperState, value: string) => stepState(state, value),
      filled: (state: StepperState, value: string) => filled(state, value),
      canMove: (state: StepperState, offset: number) => {
        const target = state.order[indexOf(state, state.value) + offset]
        return target !== undefined && reachable(state, target)
      },
      press(value: string, event?: Event) {
        return go(value, 'item-press', event)
      },
      keydown(event: KeyboardEvent, el: HTMLElement) {
        roving.keydown(event, el)
      },
      labelOf,
      /** Moves one step, for the Previous and Next buttons. */
      move(offset: number, event?: Event) {
        const value = neighbour(offset)
        return value === undefined ? false : go(value, offset > 0 ? 'next' : 'previous', event)
      },
      /** Goes to a step, by its value or its name, if it can be reached now. */
      goTo(step: string) {
        const value = find(step)
        if (value === context.store.get().value && context.store.get().interactive) return true
        return agentMove(value, '', 'imperative')
      },
      /** Goes to the next step, if it can be reached. */
      next() {
        return agentMove(neighbour(1), 'This is already the last step.', 'next')
      },
      /** Goes back a step. */
      previous() {
        return agentMove(neighbour(-1), 'This is already the first step.', 'previous')
      },
      items: () => context.store.get().order.map((value) => ({ value, label: labelOf(value) })),
    }
  },
  slots: (slot) => ({
    root: slot<object, { value: string; index: number; count: number }>({
      state: (state) => ({ value: state.value, index: indexOf(state, state.value), count: state.order.length }),
      attrs: (state) => ({
        'data-orientation': state.orientation,
        'data-interactive': state.interactive ? '' : undefined,
      }),
    }),
    list: slot({
      attrs: (state) => ({ 'data-orientation': state.orientation }),
    }),
    item: slot<{ value: string; error?: boolean; disabled?: boolean }, { state: StepState; reachable: boolean }>({
      props: { value: 'string', error: 'boolean', disabled: 'boolean' },
      state: (state, part) => ({ state: stepState(state, part.key), reachable: reachable(state, part.key) }),
      attrs: (state, part) => ({
        'data-state': stepState(state, part.key),
        'data-orientation': state.orientation,
        'data-reachable': state.interactive && reachable(state, part.key) ? '' : undefined,
        'data-last': indexOf(state, part.key) === state.order.length - 1 ? '' : undefined,
      }),
      bind: (el, part) => part.api.remember(part.key, el),
    }),
    step: slot<{ value?: string }, { state: StepState; reachable: boolean; current: boolean }>({
      props: { value: { kind: 'string', from: 'item', required: true } },
      role: (state) => (state.interactive ? 'button' : undefined),
      roles: ['button'],
      focus: (state) => (state.interactive ? 'roving' : { none: 'A read-only strip has nothing to press.' }),
      press: ({ api, key, store }, event) => {
        if (store.get().interactive) api.press(key, event)
      },
      keys: (state) => (state.orientation === 'vertical' ? ['ArrowUp', 'ArrowDown', 'Home', 'End'] : ['ArrowLeft', 'ArrowRight', 'Home', 'End']),
      state: (state, part) => ({
        state: stepState(state, part.key),
        reachable: reachable(state, part.key),
        current: part.key === state.value,
      }),
      attrs: (state, part) => ({
        id: stepId(part.id, part.key),
        type: state.interactive ? 'button' : undefined,
        tabindex: state.interactive ? part.api.roving.tabIndex(state, part) : undefined,
        'aria-current': part.key === state.value ? 'step' : undefined,
        'aria-disabled': state.interactive && !reachable(state, part.key) ? 'true' : undefined,
        'data-state': stepState(state, part.key),
        'data-reachable': state.interactive && reachable(state, part.key) ? '' : undefined,
      }),
      bind: (el, part) => (part.store.get().interactive ? part.api.roving.bind(el, part) : undefined),
      on: {
        keydown: (event, { el, api, store }) => {
          if (el && store.get().interactive) api.keydown(event as KeyboardEvent, el)
        },
      },
    }),
    indicator: slot<{ value?: string }, { state: StepState; index: number }>({
      props: { value: { kind: 'string', from: 'item', required: true } },
      state: (state, part) => ({ state: stepState(state, part.key), index: indexOf(state, part.key) }),
      attrs: (state, part) => ({ 'aria-hidden': 'true', 'data-state': stepState(state, part.key) }),
    }),
    title: slot<{ value?: string }>({
      props: { value: { kind: 'string', from: 'item', required: true } },
      attrs: (state, part) => ({ 'data-state': stepState(state, part.key) }),
    }),
    description: slot<{ value?: string }>({
      props: { value: { kind: 'string', from: 'item', required: true } },
      attrs: (state, part) => ({ 'data-state': stepState(state, part.key) }),
    }),
    connector: slot<{ value?: string }>({
      props: { value: { kind: 'string', from: 'item', required: true } },
      present: (state, part) => indexOf(state, part.key) < state.order.length - 1,
      attrs: (state, part) => ({
        'aria-hidden': 'true',
        'data-orientation': state.orientation,
        'data-filled': filled(state, part.key) ? '' : undefined,
      }),
    }),
    panel: slot<{ value: string }>({
      props: { value: 'string' },
      role: 'group',
      present: (state, part) => part.key === state.value,
      attrs: (state, part) => ({
        'aria-labelledby': state.interactive ? stepId(part.id, part.key) : undefined,
        'data-orientation': state.orientation,
        'data-direction': state.direction ?? undefined,
      }),
    }),
    previous: slot({
      role: 'button',
      focus: 'native',
      press: ({ api }, event) => api.move(-1, event),
      attrs: (state, part) => {
        const blocked = !part.api.canMove(state, -1)
        return { type: 'button', disabled: blocked ? '' : undefined, 'data-disabled': blocked ? '' : undefined }
      },
    }),
    next: slot({
      role: 'button',
      focus: 'native',
      press: ({ api }, event) => api.move(1, event),
      attrs: (state, part) => {
        const blocked = !part.api.canMove(state, 1)
        return { type: 'button', disabled: blocked ? '' : undefined, 'data-disabled': blocked ? '' : undefined }
      },
    }),
    progress: slot<object, { index: number; count: number; value: string }>({
      state: (state) => ({ index: indexOf(state, state.value), count: state.order.length, value: state.value }),
      attrs: (state) => ({ 'data-orientation': state.orientation }),
    }),
  }),
  agent: {
    actions: ['goTo', 'next', 'previous'],
    // A read-only strip offers nothing to do, so an agent isn't handed actions a person doesn't have.
    shown: (state: StepperState) => state.interactive,
    items: (api) => api.items(),
  },
})

export type { StepperOptions, StepperOrientation, StepperReason, StepState }
export { stepper }
