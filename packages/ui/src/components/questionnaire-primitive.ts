import { createChange, definePrimitive } from '@ui-sdk/core'

type Report = (summary: string, event?: Event) => void

type QuestionnaireOptions = {
  getForm?: () => HTMLFormElement | null | undefined
  /** Shows a question by its name; the Questionnaire passes it in. */
  goTo?: (name: string) => void
  /** Hands the Questionnaire a way to report a change, with the event behind it. */
  connect?: (report: Report) => void
}

/** A line that sums up where it stands, like "Question 2 of 4 · frequency: Weekly". */
type QuestionnaireState = { summary: string }

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim()

function questions(form: HTMLFormElement) {
  return [...form.querySelectorAll<HTMLFieldSetElement>('fieldset[data-slot="questionnaire-item"]')]
}

const nameOf = (item: HTMLFieldSetElement) => item.getAttribute('data-name') ?? ''

function titleOf(item: HTMLFieldSetElement) {
  return item.querySelector('legend')?.textContent?.trim() ?? ''
}

/** A choice's name without its description line: "Every two weeks", not "Every two weeksThe one most readers pick". */
function choiceLabel(input: HTMLInputElement) {
  const label = input.closest('label')?.querySelector('[data-slot="questionnaire-choice-label"]')
  if (!label) return input.value
  const copy = label.cloneNode(true) as Element
  copy.querySelectorAll('[data-slot="questionnaire-choice-description"]').forEach((node) => node.remove())
  return copy.textContent?.trim() || input.value
}

/** The answer a person would read off the question: the checked labels, or what was typed. */
function answerOf(item: HTMLFieldSetElement) {
  const checked = [...item.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked, input[type="checkbox"]:checked')]
  if (checked.length) return checked.map(choiceLabel).join(', ')
  const typed = item.querySelector<HTMLInputElement>('[data-slot="questionnaire-input"]')
  return typed?.value.trim() ?? ''
}

/** The summary, with `current` naming the question on screen when the page hasn't caught up yet. */
function describe(form: HTMLFormElement | null | undefined, current?: string) {
  if (!form) return ''
  const all = questions(form)
  const found = all.findIndex((item) => (current ? nameOf(item) === current : item.hasAttribute('data-active')))
  // Before the first render has marked one, the first question is the one on screen.
  const index = found < 0 && !current && all.length ? 0 : found
  const answers = all.flatMap((item) => (answerOf(item) ? [`${nameOf(item) || titleOf(item)}: ${answerOf(item)}`] : []))
  return [`Question ${index + 1} of ${all.length}`, ...(answers.length ? answers : ['nothing answered'])].join(' · ')
}

// React tracks an input's value through its own setter, so set it the way typing does.
function typeInto(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

// A click event, not click(): it reaches a question that isn't on screen, which is inert.
const press = (input: HTMLInputElement) =>
  input.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

const questionnaire = definePrimitive({
  name: 'questionnaire',
  options: { getForm: 'callback', goTo: 'callback', connect: 'callback' },
  // Controlled, so the agent's snapshot reports it like a value.
  controlled: ['summary'],
  state: (_options: QuestionnaireOptions): QuestionnaireState => ({ summary: '' }),
  api: (context) => {
    const change = createChange(context)
    const form = () => context.options().getForm?.() ?? null
    const find = (question?: string) => {
      const all = form() ? questions(form()!) : []
      if (question === undefined) return all.find((item) => item.hasAttribute('data-active'))
      const wanted = normalize(question)
      return all.find((item) => normalize(nameOf(item)) === wanted || normalize(titleOf(item)) === wanted)
    }
    // A step that can't happen says why, so the agent can change course.
    const button = (slot: string, why: string) => {
      const found = form()?.querySelector<HTMLButtonElement>(`[data-slot="questionnaire-${slot}"]`)
      if (!found || found.hidden || found.disabled) throw new Error(why)
      found.click()
      return true
    }
    return {
      /**
       * Answers a question: a choice by its label or value, several for a question that
       * takes more than one, or the text for a typed answer. Name the question by its
       * name or title to answer one that isn't on screen; it comes into view.
       */
      answer(answer: string | string[], question?: string) {
        const item = find(question)
        if (!item) {
          const names = (form() ? questions(form()!) : []).map(titleOf).join('; ')
          throw new Error(question ? `No question "${question}". The questions: ${names}.` : 'No question is on screen.')
        }
        const wanted = (Array.isArray(answer) ? answer : [answer]).map(normalize)
        const choices = [...item.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]')]
        if (choices.length) {
          const matches = (input: HTMLInputElement) =>
            wanted.includes(normalize(input.value)) || wanted.includes(normalize(choiceLabel(input)))
          if (!choices.some(matches)) {
            const options = choices.map(choiceLabel).join(', ')
            throw new Error(`No choice ${JSON.stringify(answer)} in "${titleOf(item)}": ${options}.`)
          }
          for (const input of choices) {
            if (input.disabled) continue
            const want = matches(input)
            if (input.type === 'radio' ? want && !input.checked : want !== input.checked) press(input)
          }
        } else {
          const typed = item.querySelector<HTMLInputElement>('[data-slot="questionnaire-input"]')
          if (!typed || typed.disabled) throw new Error(`"${titleOf(item)}" takes no answer right now.`)
          typeInto(typed, Array.isArray(answer) ? answer.join(', ') : answer)
        }
        if (!item.hasAttribute('data-active')) context.options().goTo?.(nameOf(item))
        return true
      },
      /** Goes on to the next question, as Next does; a required question must be answered first. */
      next: () => button('next', 'This is the last question: submit instead.'),
      /** Goes back one question. */
      previous: () => button('previous', 'This is the first question.'),
      /** Skips a question that isn't required. */
      skip: () => button('skip', 'This question is required: answer it.'),
      /** Sends the answers, from the last question. */
      submit: () => button('submit', 'Answers are sent from the last question: go on with next first.'),
      /** Every question with its answer, the one on screen marked. */
      items: () =>
        (form() ? questions(form()!) : []).map((item) => {
          const answer = answerOf(item)
          const status = item.getAttribute('data-status') === 'skipped' ? 'skipped' : answer || 'unanswered'
          return {
            value: nameOf(item) || titleOf(item),
            label: `${titleOf(item)}: ${status}${item.hasAttribute('data-active') ? ' (on screen)' : ''}`,
          }
        }),
      bindRoot() {
        const report: Report = (summary, event) => {
          if (summary !== context.store.get().summary) change('summary', summary, { reason: 'questionnaire', event })
        }
        context.options().connect?.(report)
        context.store.set({ summary: describe(form()) })
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      role: 'group',
      state: (state) => ({ summary: state.summary }),
      attrs: () => ({ 'data-slot': 'questionnaire-agent' }),
      bind: (_el, { api }) => api.bindRoot(),
    }),
  }),
  agent: {
    actions: ['answer', 'next', 'previous', 'skip', 'submit'],
    items: (api) => api.items(),
  },
})

export type { QuestionnaireOptions, Report }
export { describe as describeQuestionnaire, questionnaire }
