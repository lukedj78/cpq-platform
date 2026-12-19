'use client'

import { type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { fieldFocus } from '@cpq-platform/ui/components/control'
import { Icon } from '@cpq-platform/ui/components/icon'
import { NumberRoll } from '@cpq-platform/ui/components/number-roll'
import { describeQuestionnaire, questionnaire, type Report } from '@cpq-platform/ui/components/questionnaire-primitive'
import { useSettled } from '@cpq-platform/ui/components/use-settled'
import { cn } from '@cpq-platform/ui/lib/cn'
import { createParts } from '@ui-sdk/react/primitive'
import {
  type ChangeEvent,
  type ComponentProps,
  type CSSProperties,
  createContext,
  type FormEvent,
  type KeyboardEvent,
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react'

const parts = createParts(questionnaire, { root: 'div' })

type QuestionnaireStatus = 'unanswered' | 'answered' | 'skipped'
type QuestionnaireShortcuts = 'letters' | 'numbers'

type RootContextValue = {
  /** The question on screen; null before the first render has found the questions. */
  active: string | null
  current: number
  total: number
  first: boolean
  last: boolean
  shortcuts?: QuestionnaireShortcuts
  /** Goes up on every answer, so choices and fields re-read what the browser holds. */
  version: number
  invalid: readonly string[]
  statusOf: (name: string) => QuestionnaireStatus
  requiredActive: boolean
  previous: () => void
  next: () => void
  skip: () => void
}

type ItemContextValue = {
  name: string
  multiple: boolean
  required: boolean
  disabled: boolean
  invalid: boolean
  descriptionId: string
  errorId: string
  setHasDescription: (has: boolean) => void
}

const RootContext = createContext<RootContextValue | null>(null)
const ItemContext = createContext<ItemContextValue | null>(null)

function useRoot(part: string) {
  const value = useContext(RootContext)
  if (!value) throw new Error(`${part} must be inside a Questionnaire.`)
  return value
}

function useItem(part: string) {
  const value = useContext(ItemContext)
  if (!value) throw new Error(`${part} must be inside a QuestionnaireItem.`)
  return value
}

// --- Reading the form ------------------------------------------------------------------

const ITEM = 'fieldset[data-slot="questionnaire-item"]'
const CHOICE_INPUT = 'input[data-slot="questionnaire-choice-input"]'
const TEXT_INPUT = 'input[data-slot="questionnaire-input"]'

const itemsOf = (form: HTMLFormElement | null) => (form ? [...form.querySelectorAll<HTMLFieldSetElement>(ITEM)] : [])
const nameOf = (item: Element) => item.getAttribute('data-name') ?? ''
const isTextInput = (element: EventTarget | null): element is HTMLInputElement => element instanceof HTMLInputElement && element.matches(TEXT_INPUT)
const isChoiceInput = (element: EventTarget | null): element is HTMLInputElement => element instanceof HTMLInputElement && element.matches(CHOICE_INPUT)

function answersOf(item: Element) {
  return [...item.querySelectorAll<HTMLInputElement>(`${CHOICE_INPUT}:not(:disabled), ${TEXT_INPUT}:not(:disabled)`)]
}

const filled = (input: HTMLInputElement) => (input.matches(TEXT_INPUT) ? input.value.trim() !== '' : input.checked)
const answered = (item: Element) => answersOf(item).some(filled)

function keysOf(mode: QuestionnaireShortcuts) {
  return mode === 'letters' ? Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index)) : Array.from({ length: 9 }, (_, index) => String(index + 1))
}

// React tracks a field's value through its own setter, so clearing one goes the same way.
function clearField(input: HTMLInputElement) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '')
}

// --- Root --------------------------------------------------------------------------------

type QuestionnaireProps = Omit<ComponentProps<'form'>, 'defaultValue' | 'value'> & {
  /** The question on screen, by name, when you control it. */
  item?: string
  defaultItem?: string
  onItemChange?: (item: string) => void
  /** Letter or number keys that pick a choice. */
  shortcuts?: QuestionnaireShortcuts
}

/**
 * Questions one at a time, with Back, Skip, Next and Submit: a form a person
 * fills step by step, and an agent fills the same way. Name it with `aria-label`.
 */
function Questionnaire({
  className,
  'aria-label': label,
  item,
  defaultItem,
  onItemChange,
  shortcuts,
  onSubmit,
  onReset,
  onKeyDown,
  children,
  ...props
}: QuestionnaireProps) {
  const form = useRef<HTMLFormElement | null>(null)
  const report = useRef<Report | null>(null)
  const settled = useSettled(900)
  const [names, setNames] = useState<string[]>([])
  const [shown, setShown] = useState(defaultItem)
  const [answeredNames, setAnswered] = useState<string[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const [invalid, setInvalid] = useState<string[]>([])
  const [requiredActive, setRequiredActive] = useState(false)
  const [version, bump] = useReducer((count: number) => count + 1, 0)
  // The press behind a move, so the change it causes is credited to whoever pressed.
  const lastPress = useRef<Event | undefined>(undefined)
  const lastShown = useRef<string | null>(null)
  // Where focus goes once the next question is on screen.
  const focusTarget = useRef<'item' | 'invalid' | null>(null)

  const wanted = item ?? shown
  const active = wanted !== undefined && names.includes(wanted) ? wanted : (names[0] ?? null)
  const index = active === null ? -1 : names.indexOf(active)
  const total = names.length
  const first = total > 0 && index === 0
  const last = total > 0 && index === total - 1

  const itemElement = (name: string | null) => itemsOf(form.current).find((element) => nameOf(element) === name) ?? null

  // The questions, in the order they're on the page.
  // Read after every render on purpose: the page decides what's a question, and a state that settles stops the loop.
  const readPage = useEffectEvent(() => {
    const found = itemsOf(form.current).map(nameOf)
    setNames((before) => (before.length === found.length && before.every((name, at) => name === found[at]) ? before : found))
    const nowAnswered = itemsOf(form.current).filter(answered).map(nameOf)
    setAnswered((before) => (before.length === nowAnswered.length && before.every((name, at) => name === nowAnswered[at]) ? before : nowAnswered))
    setRequiredActive(itemElement(active)?.hasAttribute('data-required') ?? false)
  })
  useLayoutEffect(() => {
    readPage()
  })

  const statusOf = (name: string): QuestionnaireStatus =>
    answeredNames.includes(name) ? 'answered' : skipped.includes(name) ? 'skipped' : 'unanswered'

  const markInvalid = (name: string, on: boolean) =>
    setInvalid((before) => (on ? (before.includes(name) ? before : [...before, name]) : before.filter((entry) => entry !== name)))

  const show = (name: string, target: 'item' | 'invalid' = 'item') => {
    if (name === active) return
    focusTarget.current = target
    if (item === undefined) setShown(name)
    onItemChange?.(name)
    // The page hasn't moved yet, so name the question that's coming.
    report.current?.(describeQuestionnaire(form.current, name), lastPress.current)
  }

  // The first answer that stops a question from going on, or null.
  const problemIn = (name: string) => {
    const element = itemElement(name)
    if (!element || element.disabled) return null
    const fields = answersOf(element)
    const badField = fields.find((field) => isTextInput(field) && field.value.trim() !== '' && !field.checkValidity())
    if (badField) return { element: badField, native: true }
    if (element.hasAttribute('data-required') && !answered(element)) return { element: fields[0] ?? element, native: false }
    return null
  }

  const focusIn = (name: string | null, target: 'item' | 'invalid') => {
    const element = itemElement(name)
    if (!element) return
    if (target === 'invalid') {
      const problem = name ? problemIn(name) : null
      problem?.element.focus()
      if (problem?.native && problem.element instanceof HTMLInputElement) problem.element.reportValidity()
      return
    }
    const fields = answersOf(element)
    ;(fields.find(filled) ?? fields[0] ?? element).focus()
  }

  const previous = () => {
    if (index > 0) show(names[index - 1]!)
  }

  const next = () => {
    if (active === null || index >= total - 1) return
    if (problemIn(active)) {
      markInvalid(active, true)
      focusIn(active, 'invalid')
      return
    }
    markInvalid(active, false)
    show(names[index + 1]!)
  }

  const nextOrSubmit = () => {
    if (last) form.current?.requestSubmit()
    else next()
  }

  const skip = () => {
    const element = itemElement(active)
    if (!element || active === null || element.hasAttribute('data-required')) return
    for (const field of answersOf(element)) {
      if (field.matches(TEXT_INPUT)) clearField(field)
      else field.checked = false
    }
    setSkipped((before) => (before.includes(active) ? before : [...before, active]))
    markInvalid(active, false)
    bump()
    if (last) queueMicrotask(() => form.current?.requestSubmit())
    else show(names[index + 1]!)
  }

  // Each answer: one choice or a typed answer, unless the question takes several; then everyone re-reads.
  useEffect(() => {
    const element = form.current
    if (!element) return
    const answer = (event: Event) => {
      const target = event.target
      const question = target instanceof Element ? target.closest<HTMLFieldSetElement>(ITEM) : null
      if (question && !question.hasAttribute('data-multiple')) {
        if (isTextInput(target) && target.value.trim() !== '')
          for (const choice of question.querySelectorAll<HTMLInputElement>(CHOICE_INPUT)) choice.checked = false
        if (isChoiceInput(target) && target.checked) for (const field of question.querySelectorAll<HTMLInputElement>(TEXT_INPUT)) clearField(field)
      }
      if (question && answered(question)) markInvalid(nameOf(question), false)
      bump()
      report.current?.(describeQuestionnaire(element), event)
    }
    const pressed = (event: Event) => {
      lastPress.current = event
    }
    element.addEventListener('input', answer)
    element.addEventListener('change', answer)
    element.addEventListener('click', pressed, true)
    element.addEventListener('keydown', pressed, true)
    return () => {
      element.removeEventListener('input', answer)
      element.removeEventListener('change', answer)
      element.removeEventListener('click', pressed, true)
      element.removeEventListener('keydown', pressed, true)
    }
  }, [])

  // Which way the last move went, so the question coming in slides from that side; then focus follows it.
  useLayoutEffect(() => {
    const element = form.current
    if (!element || active === null) return
    if (lastShown.current !== null && active !== lastShown.current)
      element.dataset.direction = names.indexOf(active) < names.indexOf(lastShown.current) ? 'back' : 'forward'
    lastShown.current = active
    if (focusTarget.current) {
      focusIn(active, focusTarget.current)
      focusTarget.current = null
    }
  })

  const submit = (event: Parameters<NonNullable<QuestionnaireProps['onSubmit']>>[0]) => {
    const blocked = names.find((name) => problemIn(name))
    if (blocked) {
      event.preventDefault()
      markInvalid(blocked, true)
      if (blocked === active) focusIn(active, 'invalid')
      else show(blocked, 'invalid')
      return
    }
    onSubmit?.(event)
  }

  const reset = (event: FormEvent<HTMLFormElement>) => {
    onReset?.(event)
    if (event.defaultPrevented) return
    setInvalid([])
    setSkipped([])
    // The fields go back after this event, so read them on the next turn.
    queueMicrotask(bump)
    if (names[0]) show(names[0])
  }

  const keyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || event.nativeEvent.isComposing || active === null) return
    const target = event.target
    const question = itemElement(active)
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
      event.preventDefault()
      if (!event.repeat) nextOrSubmit()
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey || !question) return
    const fields = answersOf(question)
    const at = target instanceof HTMLInputElement ? fields.indexOf(target) : -1
    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && at >= 0 && !(isTextInput(target) && target.value !== '')) {
      event.preventDefault()
      const to = fields[(at + (event.key === 'ArrowDown' ? 1 : -1) + fields.length) % fields.length]
      if (!to || to === target) return
      to.focus()
      if (isChoiceInput(to) && to.type === 'radio' && isChoiceInput(target) && !to.checked) to.click()
      return
    }
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !isTextInput(target) && !isChoiceInput(target)) {
      event.preventDefault()
      if (event.repeat) return
      if (event.key === 'ArrowLeft') previous()
      else if (statusOf(active) !== 'unanswered') next()
      return
    }
    if (event.key === 'Enter' && at >= 0) {
      event.preventDefault()
      const field = fields[at]
      if (!event.repeat && field && filled(field)) nextOrSubmit()
      return
    }
    if (!shortcuts || isTextInput(target)) return
    const key = shortcuts === 'letters' ? event.key.toUpperCase() : event.key
    const place = keysOf(shortcuts).indexOf(key)
    const choice = place < 0 ? undefined : [...question.querySelectorAll<HTMLInputElement>(`${CHOICE_INPUT}:not(:disabled)`)][place]
    if (!choice) return
    event.preventDefault()
    if (event.repeat) return
    choice.focus()
    choice.click()
  }

  const context: RootContextValue = {
    active,
    current: index + 1,
    total,
    first,
    last,
    shortcuts,
    version,
    invalid,
    statusOf,
    requiredActive,
    previous,
    next,
    skip,
  }

  return (
    <parts.Root
      aria-label={label}
      getForm={() => form.current}
      goTo={(name: string) => show(name)}
      connect={(nextReport: Report) => {
        report.current = nextReport
      }}
      className="w-full min-w-0"
    >
      <RootContext value={context}>
        <form
          ref={form}
          noValidate
          data-slot="questionnaire"
          data-pending={active === null ? '' : undefined}
          data-settled={settled ? '' : undefined}
          className={cn('mx-auto flex w-full min-w-0 flex-col gap-(--space-16)', className)}
          onSubmit={submit}
          onReset={reset}
          onKeyDown={keyDown}
          {...props}
        >
          {children}
        </form>
      </RootContext>
    </parts.Root>
  )
}

/** "Question 2 of 4", announced as it changes. */
function QuestionnaireProgress({ className, style, ...props }: ComponentProps<'div'>) {
  const { current, total } = useRoot('QuestionnaireProgress')
  if (!total) return null
  return (
    <div
      data-slot="questionnaire-progress"
      role="progressbar"
      aria-label="Questionnaire progress"
      aria-live="polite"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-valuetext={`Question ${current} of ${total}`}
      className={cn(
        'relative min-h-[1lh] pb-3 text-muted-foreground text-caption font-label tabular-nums',
        // After Keyframery's: a bar under the count grows to the question reached (620ms on the glide curve), and the
        // number rolls (NumberRoll).
        "before:absolute before:inset-x-0 before:bottom-0 before:h-[3px] before:rounded-pill before:bg-(--track) before:content-['']",
        "after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-left after:rounded-pill after:bg-(--brand) after:content-[''] rtl:after:origin-right",
        'after:[scale:var(--questionnaire-progress,0)_1] after:transition-[scale] after:duration-[calc(620ms*var(--motion-speed))] after:ease-glide motion-reduce:after:transition-none',
        className,
      )}
      style={{ ...style, '--questionnaire-progress': current / total } as CSSProperties}
      {...props}
    >
      Question <NumberRoll value={current} /> of {total}
    </div>
  )
}

/** One question. `multiple` takes several choices; `required` can't be skipped. */
function QuestionnaireItem({
  className,
  name,
  multiple = false,
  required = false,
  disabled = false,
  'aria-describedby': describedBy,
  ...props
}: Omit<ComponentProps<'fieldset'>, 'name'> & { name: string; multiple?: boolean; required?: boolean }) {
  const root = useRoot('QuestionnaireItem')
  const id = useId()
  const [hasDescription, setHasDescription] = useState(false)
  const pending = root.active === null
  const active = root.active === name
  const invalid = root.invalid.includes(name)
  const item: ItemContextValue = {
    name,
    multiple,
    required,
    disabled,
    invalid,
    descriptionId: `${id}-description`,
    errorId: `${id}-error`,
    setHasDescription,
  }
  const describers = [describedBy, hasDescription && item.descriptionId, invalid && item.errorId].filter(Boolean).join(' ')
  return (
    <ItemContext value={item}>
      <fieldset
        data-slot="questionnaire-item"
        data-name={name}
        name={name}
        disabled={disabled}
        data-active={active ? '' : undefined}
        data-status={root.statusOf(name)}
        data-invalid={invalid ? '' : undefined}
        data-multiple={multiple ? '' : undefined}
        data-required={required ? '' : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describers || undefined}
        // Only the question on screen is there for the keyboard and screen readers.
        hidden={!pending && !active}
        inert={!pending && !active}
        tabIndex={-1}
        className={cn(
          'm-0 flex min-w-0 flex-col gap-(--space-16) border-0 p-0 outline-none [&[hidden]]:hidden',
          // Before the first render has found the questions, the first one shows.
          '[[data-pending]_&:not(:first-of-type)]:hidden',
          // After Keyframery's: the question coming in slides 32px from the side it comes from, out of a 6px blur (480ms
          // on the glide curve); its title, description and choices then rise 8px out of a 4px blur, 45ms apart from
          // 70ms (460ms on the glide curve).
          '[--kit-rise-x:0px] [--kit-rise-y:0px] [--kit-rise-blur:6px]',
          '[[data-direction=forward]>&:not(:dir(rtl))]:[--kit-rise-x:32px] [[data-direction=back]>&:not(:dir(rtl))]:[--kit-rise-x:-32px] [[data-direction=forward]>&:dir(rtl)]:[--kit-rise-x:-32px] [[data-direction=back]>&:dir(rtl)]:[--kit-rise-x:32px]',
          // Until the questionnaire has settled they last 0s, so the first question doesn't come in on load.
          'data-active:animate-[kit-rise_0s] [[data-settled]_&]:data-active:animate-[kit-rise_calc(480ms*var(--motion-speed))_var(--ease-glide)_backwards]',
          '[&>*:not([data-slot=questionnaire-error])]:[--kit-rise-x:0px] [&>*:not([data-slot=questionnaire-error])]:[--kit-rise-y:8px] [&>*:not([data-slot=questionnaire-error])]:[--kit-rise-blur:4px]',
          '[&>*:not([data-slot=questionnaire-error])]:animate-[kit-rise_0s]',
          '[[data-settled]_&>*:not([data-slot=questionnaire-error])]:animate-[kit-rise_calc(460ms*var(--motion-speed))_var(--ease-glide)_calc(((min(sibling-index(),8)-1)*45ms+70ms)*var(--motion-speed))_backwards]',
          'motion-reduce:animate-none! motion-reduce:[&>*:not([data-slot=questionnaire-error])]:animate-none!',
          className,
        )}
        {...props}
      />
    </ItemContext>
  )
}

/** The question itself. */
function QuestionnaireTitle({ className, ...props }: ComponentProps<'legend'>) {
  return (
    <legend
      data-slot="questionnaire-title"
      // A legend takes no part in the fieldset's gap: its own margin keeps it off the choices.
      className={cn('mb-(--space-16) p-0 text-body font-label leading-[1.35] text-pretty', className)}
      {...props}
    />
  )
}

/** A line of help under the question. */
function QuestionnaireDescription({ className, id, ...props }: ComponentProps<'p'>) {
  const item = useItem('QuestionnaireDescription')
  const { setHasDescription } = item
  useLayoutEffect(() => {
    setHasDescription(true)
    return () => setHasDescription(false)
  }, [setHasDescription])
  return <p data-slot="questionnaire-description" id={id ?? item.descriptionId} className={cn('m-0 text-muted-foreground text-sm text-pretty', className)} {...props} />
}

/** The choices of a question. */
function QuestionnaireChoices({ className, ...props }: ComponentProps<'div'>) {
  const { shortcuts } = useRoot('QuestionnaireChoices')
  return (
    <div
      data-slot="questionnaire-choices"
      data-shortcuts={shortcuts}
      className={cn(
        'relative isolate grid min-w-0 gap-(--space-8)',
        // After Keyframery's: one ring and fill glide to the picked answer of a single-choice question (460ms on the
        // glide curve) and fade in 150ms when the first is picked. Where anchors aren't supported, the answer fills itself.
        "[anchor-scope:--kit-answer] before:pointer-events-none before:absolute before:-z-1 before:opacity-0 before:content-['']",
        'before:[position-anchor:--kit-answer] before:top-[anchor(top)] before:right-[anchor(right)] before:bottom-[anchor(bottom)] before:left-[anchor(left)]',
        'before:rounded-[min(var(--radius-input),var(--radius-surface))] before:bg-selected before:shadow-[inset_0_0_0_1px_var(--checked)]',
        'before:[transition:top_calc(460ms*var(--motion-speed))_var(--ease-glide),right_calc(460ms*var(--motion-speed))_var(--ease-glide),bottom_calc(460ms*var(--motion-speed))_var(--ease-glide),left_calc(460ms*var(--motion-speed))_var(--ease-glide),opacity_calc(150ms*var(--motion-speed))_var(--ease-out)]',
        'supports-[anchor-name:--kit-answer]:has-[>[data-type=radio][data-checked]:not([data-invalid])]:before:opacity-100 motion-reduce:before:transition-none!',
        className,
      )}
      {...props}
    />
  )
}

/** A choice: a radio, or a checkbox when the question is `multiple`, with its letter or number key. */
function QuestionnaireChoice({
  className,
  children,
  value,
  checked,
  defaultChecked,
  disabled = false,
  onChange,
  ...props
}: Omit<ComponentProps<'label'>, 'onChange'> & {
  value: string
  checked?: boolean
  defaultChecked?: boolean
  disabled?: boolean
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
}) {
  const root = useRoot('QuestionnaireChoice')
  const item = useItem('QuestionnaireChoice')
  const input = useRef<HTMLInputElement | null>(null)
  const [isChecked, setChecked] = useState(checked ?? defaultChecked ?? false)
  const [place, setPlace] = useState(-1)
  // Another choice or a typed answer can clear this one without telling it: re-read after every answer.
  useLayoutEffect(() => {
    if (input.current) setChecked(input.current.checked)
  }, [root.version, checked])
  // Read after every render on purpose: the choices around it come and go, and a place that settles stops the loop.
  const readPlace = useEffectEvent(() => {
    const element = input.current
    const all = element?.closest(ITEM)?.querySelectorAll(CHOICE_INPUT)
    setPlace(all && element ? [...all].indexOf(element) : -1)
  })
  useLayoutEffect(() => {
    readPlace()
  })
  const type = item.multiple ? 'checkbox' : 'radio'
  const shortcut = root.shortcuts && place >= 0 ? (keysOf(root.shortcuts)[place] ?? null) : null
  const off = disabled || item.disabled
  return (
    <label
      data-slot="questionnaire-choice"
      data-type={type}
      data-checked={isChecked ? '' : undefined}
      data-unchecked={isChecked ? undefined : ''}
      data-disabled={off ? '' : undefined}
      data-invalid={item.invalid ? '' : undefined}
      className={cn(
        'relative flex min-h-11 cursor-pointer items-start gap-2.5 px-3 py-2.5 text-start select-none',
        'border border-border rounded-[min(var(--radius-input),var(--radius-surface))] bg-transparent text-foreground text-sm',
        'not-data-checked:hover:bg-accent has-[>input:focus-visible]:outline-2 has-[>input:focus-visible]:outline-offset-2 has-[>input:focus-visible]:outline-(--ring)',
        'data-checked:not-data-invalid:border-checked data-checked:bg-selected data-checked:text-selected-foreground data-invalid:border-(--destructive)',
        // A picked radio answer is the anchor of the choices' gliding ring, which draws its edge and fill instead.
        'data-[type=radio]:data-checked:[anchor-name:--kit-answer] supports-[anchor-name:--kit-answer]:data-[type=radio]:data-checked:not-data-invalid:border-transparent supports-[anchor-name:--kit-answer]:data-[type=radio]:data-checked:bg-transparent',
        'data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
        // After Keyframery's: colours in 150ms, and a press that gives a little (0.985) on the bounce curve.
        '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),border-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(150ms*var(--motion-speed))_var(--ease-bounce)]',
        'not-data-disabled:active:scale-[0.985] motion-reduce:transition-none!',
        className,
      )}
      {...props}
    >
      {/* The native input covers the whole choice, so a click anywhere picks it. */}
      <input
        ref={input}
        data-slot="questionnaire-choice-input"
        type={type}
        name={item.name}
        value={value}
        checked={checked}
        defaultChecked={checked === undefined ? defaultChecked : undefined}
        disabled={off}
        aria-keyshortcuts={shortcut ?? undefined}
        onChange={(event) => {
          setChecked(event.target.checked)
          onChange?.(event)
        }}
        className="absolute inset-0 z-1 m-0 size-full cursor-pointer opacity-0"
      />
      <span aria-hidden="true" data-slot="questionnaire-choice-indicator" className={indicatorClass}>
        <Icon name="check" />
      </span>
      <span data-slot="questionnaire-choice-label" className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.35]">
        {children}
      </span>
      {shortcut && (
        <span
          aria-hidden="true"
          data-slot="questionnaire-choice-shortcut"
          className="pointer-events-none ms-auto inline-flex size-5 shrink-0 items-center justify-center border border-border rounded-[var(--radius-sm)] bg-(--background) text-muted-foreground font-[family-name:var(--font-mono)] text-[10px]"
        >
          {shortcut}
        </span>
      )}
    </label>
  )
}

const indicatorClass = [
  'relative mt-0.5 flex size-4 shrink-0 items-center justify-center border border-border rounded-[var(--radius-check)] text-checked-foreground',
  // A heavier mark than the design's icons, as the Checkbox's, to read at 12px on the filled box.
  '[--icon-stroke:2.5] [[data-type=radio]>&]:rounded-full [&_svg]:hidden [&_svg]:size-3 [&_svg]:[--icon-size:12px]',
  '[[data-checked]>&]:border-checked [[data-checked]>&]:bg-checked [[data-checked][data-type=checkbox]>&_svg]:block',
  "[[data-checked][data-type=radio]>&]:after:size-1.5 [[data-checked][data-type=radio]>&]:after:rounded-full [[data-checked][data-type=radio]>&]:after:bg-checked-foreground [[data-checked][data-type=radio]>&]:after:content-['']",
].join(' ')

/** A second line inside a choice. */
function QuestionnaireChoiceDescription({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="questionnaire-choice-description"
      className={cn('text-muted-foreground [[data-checked]_&]:text-inherit [[data-checked]_&]:opacity-85', className)}
      {...props}
    />
  )
}

type QuestionnaireInputType = 'date' | 'datetime-local' | 'email' | 'month' | 'number' | 'password' | 'search' | 'tel' | 'text' | 'time' | 'url' | 'week'

/** A typed answer. In a question with choices, typing one clears the choice. */
function QuestionnaireInput({
  className,
  type = 'text',
  disabled = false,
  onChange,
  ...props
}: Omit<ComponentProps<'input'>, 'name' | 'type' | 'form'> & { type?: QuestionnaireInputType }) {
  const root = useRoot('QuestionnaireInput')
  const item = useItem('QuestionnaireInput')
  const input = useRef<HTMLInputElement | null>(null)
  const [isFilled, setFilled] = useState(Boolean(props.value ?? props.defaultValue))
  useLayoutEffect(() => {
    if (input.current) setFilled(input.current.value.trim() !== '')
  }, [root.version])
  return (
    <input
      ref={input}
      data-slot="questionnaire-input"
      type={type}
      name={item.name}
      disabled={disabled || item.disabled}
      data-filled={isFilled ? '' : undefined}
      data-empty={isFilled ? undefined : ''}
      aria-invalid={item.invalid || undefined}
      onChange={(event) => {
        setFilled(event.target.value.trim() !== '')
        onChange?.(event)
      }}
      className={cn(
        'w-full min-w-0 min-h-(--control-height) px-3 py-2 border border-border rounded-[var(--radius-input)] bg-transparent text-foreground',
        '[font-family:inherit] [font-style:inherit] [font-weight:inherit] [font-stretch:inherit] [font-variant:inherit] text-sm placeholder:text-(--subtle-foreground) aria-invalid:border-(--destructive)',
        fieldFocus,
        className,
      )}
      {...props}
    />
  )
}

/** Shows when the question needs an answer before going on. */
function QuestionnaireError({ className, children, id, ...props }: ComponentProps<'p'>) {
  const item = useItem('QuestionnaireError')
  return (
    <p
      data-slot="questionnaire-error"
      id={id ?? item.errorId}
      hidden={!item.invalid}
      role={item.invalid ? 'alert' : undefined}
      className={cn(
        'm-0 mt-(--space-8) text-(--destructive) text-sm [&[hidden]]:hidden',
        // After Keyframery's: it comes down 4px out of a 3px blur.
        '[--kit-rise-x:0px] [--kit-rise-y:-4px] [--kit-rise-blur:3px] animate-[kit-rise_calc(300ms*var(--motion-speed))_var(--ease-out)] motion-reduce:animate-none!',
        // After Keyframery's: it opens beneath the answers instead of pushing them at once (300ms).
        '[interpolate-size:allow-keywords] overflow-hidden transition-[height,margin-top] duration-[calc(300ms*var(--motion-speed))] ease-out starting:mt-0 starting:h-0 motion-reduce:transition-none',
        className,
      )}
      {...props}
    >
      {children ?? (item.required ? 'Choose an answer to continue.' : 'Check your answer, or skip this question.')}
    </p>
  )
}

/** The row of Back, Skip, Next and Submit. */
function QuestionnaireActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="questionnaire-actions"
      className={cn('grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-(--space-8) [&>[hidden]]:hidden', className)}
      {...props}
    />
  )
}

const navigationPlace = {
  previous: '[grid-area:1/1] justify-self-start',
  skip: '[grid-area:1/2] justify-self-end',
  next: '[grid-area:1/3] justify-self-end',
  submit: '[grid-area:1/3] justify-self-end',
}

type NavigationProps = Omit<ComponentProps<'button'>, 'type'> & { size?: ButtonSize; variant?: ButtonVariant }

function navigation(slot: keyof typeof navigationPlace, fallback: string, defaultVariant: ButtonVariant) {
  function Navigation({ size = 'default', variant = defaultVariant, className, children, disabled = false, onClick, tabIndex, ...props }: NavigationProps) {
    const root = useRoot(`Questionnaire${fallback}`)
    const visible =
      slot === 'previous' ? root.total > 1 && !root.first
      : slot === 'next' ? root.total > 1 && !root.last
      : slot === 'submit' ? root.total > 0 && root.last
      : root.total > 0 && !root.requiredActive
    const shortcut = visible && !disabled && (slot === 'next' || slot === 'submit') ? 'Enter' : undefined
    return (
      <button
        type={slot === 'submit' ? 'submit' : 'button'}
        data-slot={`questionnaire-${slot}`}
        data-visible={visible ? '' : undefined}
        data-hidden={visible ? undefined : ''}
        data-status={root.active ? root.statusOf(root.active) : undefined}
        hidden={!visible}
        inert={!visible}
        aria-hidden={!visible || undefined}
        aria-keyshortcuts={shortcut}
        tabIndex={visible ? tabIndex : -1}
        disabled={disabled}
        onClick={(event) => {
          onClick?.(event)
          if (event.defaultPrevented) return
          if (slot === 'previous') root.previous()
          else if (slot === 'next') root.next()
          else if (slot === 'skip') root.skip()
        }}
        className={cn(buttonClass({ size, variant }), navigationPlace[slot], className)}
        {...props}
      >
        {children ?? fallback}
      </button>
    )
  }
  return Navigation
}

/** Back to the question before. */
const PreviousNavigation = navigation('previous', 'Previous', 'outline')
function QuestionnairePrevious(props: NavigationProps) {
  return <PreviousNavigation {...props} />
}
/** Skips a question that isn't required. */
const SkipNavigation = navigation('skip', 'Skip', 'outline')
function QuestionnaireSkip(props: NavigationProps) {
  return <SkipNavigation {...props} />
}
/** On to the next question, once this one is answered. */
const NextNavigation = navigation('next', 'Next', 'default')
function QuestionnaireNext(props: NavigationProps) {
  return <NextNavigation {...props} />
}
/** Sends the answers, on the last question. */
const SubmitNavigation = navigation('submit', 'Submit', 'default')
function QuestionnaireSubmit(props: NavigationProps) {
  return <SubmitNavigation {...props} />
}

export type { QuestionnaireShortcuts, QuestionnaireStatus }
export {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
}
