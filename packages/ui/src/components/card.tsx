import { enterCard, enterCardAction, enterCardContent, enterCardDescription, enterCardFooter, enterCardHeader, enterCardTitle } from '@cpq-platform/ui/components/enter'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import type { ComponentProps } from 'react'

type CardVariant = 'outline' | 'dashed' | 'plain' | 'section' | 'soft' | 'filled' | 'tile' | 'tint' | 'tint-outline' | 'ai' | 'ai-outline' | 'ink' | 'passage'
/** `sm`: the dense card of product screens (16px above, 20px on the sides and below, 16px between parts; a 14px semibold title, its 13px line 2px under it). */
/** `board`: the wireframes' card (`.c`): 20px round it (16px on a phone), 14px between its parts, a 15px title. */
/** `feature`: what a public page says of the product (A1): 22px round an icon, a 16px title and its line, 10px apart. `sample`: a piece of the product shown on a public page: 16px round it, lifted off the page. `notice`: a short note over the page (A11): 20px round it, 562px wide in the corner; on a phone across the foot of the screen, its top corners round. `form`: a public page's form (A2): 28px round it (20px on a phone), 14px between its parts. `contact`: whom to write to (A10): 18px round it, 12px between its icon and words. */
type CardSize = 'default' | 'sm' | 'xs' | 'board' | 'report' | 'list' | 'feature' | 'sample' | 'notice' | 'form' | 'contact' | 'guide'
/**
 * The padding round the card's content, in place of the variant's: `none` for a list or a table that runs to its
 * edges, `sm` 8px, `md` 16px, `lg` 20px with the footer 12px under its rule (a dashboard's tile), `item` 14px (a phone list's entry), `figure` 16px by 18px (a figure card), `note` 10px (a sidebar's note), `row` 12px by 14px (a phone list's entry with a second line).
 */
type CardPadding = 'none' | 'sm' | 'md' | 'lg' | 'item' | 'figure' | 'note' | 'row' | 'drawing' | 'feature'
const paddings: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-2',
  md: 'p-4',
  lg: 'p-5 [&>.c-card-footer]:pt-3',
  // A list's entry as the boards' phone lists draw it: 14px round it.
  item: 'p-3.5',
  // A figure card (P16's counts): 16px above and below, 18px on the sides.
  figure: 'px-4.5 py-4',
  // A card that offers something to take (a pack to install, board C20): 18px round it.
  feature: 'p-4.5',
  // A short note in a narrow column (the console sidebar's operator note): 10px round it.
  note: 'p-2.5',
  // A phone list's entry with a line under its name (P16's people): 12px above and below, 14px on the sides.
  row: 'px-3.5 py-3',
  // A drawing's card (G2): 12px round its heading and the drawing.
  drawing: 'p-3',
}
/**
 * The space between a card part's children, on the 4px scale: `none` 0, `xs` 6px, `sm` 8px, `md` 12px, `lg` 16px,
 * `xl` 24px; `row` is a wrapping row, 16px across and 8px between lines; `tight` 16px across and 4px down (a title
 * and its line beside an action).
 */
type CardGap = 'none' | 'xs' | 'sm' | 'snug' | 'md' | 'board' | 'lg' | 'xl' | 'row' | 'tight'
const gaps: Record<CardGap, string> = {
  none: 'gap-0',
  xs: 'gap-1.5',
  sm: 'gap-2',
  // A product tile (G18): its picture, name, code and button 10px apart.
  snug: 'gap-2.5',
  md: 'gap-3',
  board: 'gap-3.5',
  lg: 'gap-4',
  xl: 'gap-6',
  row: 'gap-x-4 gap-y-2',
  tight: 'gap-x-4 gap-y-1',
}

type CardProps = ComponentProps<'div'> & {
  variant?: CardVariant
  size?: CardSize
  /** Renders the card as this element, so the whole card is one link or button: `render={<a href="/issues/9" />}`. */
  render?: RenderProp
  /**
   * `bare`: on a phone (under 768px) no frame, fill or padding, its content straight on the page (People's F1).
   * `tight`: on a phone, 16px at the sides and 20px above and below (a settings form).
   */
  phone?: 'bare' | 'tight'
  /** Lifted off the page with the popup's shadow: a card that floats over others (an agent asking for approval). */
  raised?: boolean
  /** The space between the card's parts, in place of the size's (24px by default). */
  gap?: CardGap
  padding?: CardPadding
}

const cardVariants: Record<CardVariant, string> = {
  outline:
    'c-card--outline p-(--card-padding) border border-halo rounded-surface bg-(--card) [&>.c-card-footer]:pt-(--space-24) [&>.c-card-footer]:border-t [&>.c-card-footer]:border-t-border-muted [&>form>.c-card-footer]:pt-(--space-24) [&>form>.c-card-footer]:border-t [&>form>.c-card-footer]:border-t-border-muted',
  // A place waiting for something (a cover to upload): the outline card with a dashed edge in the border colour.
  dashed:
    'p-(--card-padding) border border-dashed border-border rounded-surface bg-(--card) [&>.c-card-footer]:pt-(--space-24) [&>.c-card-footer]:border-t [&>.c-card-footer]:border-t-border-muted',
  // eve's proposal (board F1): the AI edge over a faint AI tint, its actions straight under its facts.
  ai: 'p-(--card-padding) border border-ai-border rounded-surface bg-[color-mix(in_srgb,var(--ai-subtle)_40%,var(--card))]',
  // eve's proposal beside a configurator (board G9): the AI edge over the card's own fill.
  'ai-outline': 'p-(--card-padding) border border-ai-border rounded-surface bg-(--card)',
  // A passage of a document eve read (board F3): on the page's own surface, no edge, 14px round it, caption type on
  // open lines in the quiet ink; the quoted words in a `mark` on the AI edge's tint.
  passage:
    'block p-3.5 rounded-md bg-(--page) text-caption leading-[1.7] text-ink-quiet whitespace-pre-line [&_mark]:bg-ai-border [&_mark]:px-0.5 [&_mark]:text-foreground',
  // A public page's closing call (A1): the page's ink, 48px round it (28px by 20px on a phone).
  ink: 'border border-transparent p-12 max-md:px-5 max-md:py-7 gap-5 rounded-surface bg-foreground text-background [&_.c-card-description]:text-background/70',
  // A callout card: the brand's soft tint for a surface and no edge (an open call, a tip beside a form).
  soft: 'p-(--card-padding) border border-transparent rounded-surface bg-(--brand-soft) [&>.c-card-footer]:pt-(--space-24)',
  // A note on a dark surface (the console sidebar's operator note): the card's fill, no edge, the large radius.
  filled: 'p-(--card-padding) rounded-lg bg-(--card)',
  // Product UI Mockup: the image leads, framed by the violet halo. A real border instead of an inset shadow,
  // so the full-bleed image can't paint over it.
  tile: [
    'gap-(--space-16) pb-(--card-padding) overflow-hidden border border-halo rounded-[var(--radius-feature)] bg-(--card) shadow-(--shadow-glow)',
    '[&>:not(.c-card-media)]:px-(--card-padding) [&>:first-child:not(.c-card-media)]:pt-(--card-padding)',
    '[&>.c-card-media]:mb-(--space-8) [&>.c-card-media]:rounded-none [&>.c-card-media]:border-b [&>.c-card-media]:border-b-border-muted [&>.c-card-media>[data-slot=aspect-ratio]]:rounded-none!',
  ].join(' '),
  // A stage for a picture (a status code, a ring, a cut line): the nearest `tint-*`'s soft fill over the card, its line
  // as the edge, the feature radius, and the content centred in a column (36px above, 28px round it, 22px apart; 28px
  // above, 16px round it, 18px apart on a phone). `tint-outline` keeps the card's own fill, for a page whose canvas is
  // already tinted (the site). A `@container`, so what is drawn on it can size itself to the stage.
  tint: 'c-card--tint @container items-center justify-center text-center gap-[22px] px-7 pt-9 pb-7 rounded-feature [background:linear-gradient(var(--tint-soft,var(--accent)),var(--tint-soft,var(--accent))),var(--card)] shadow-[inset_0_0_0_1px_var(--tint-line,var(--halo))] max-sm:gap-[18px] max-sm:px-4 max-sm:pt-7 max-sm:pb-[18px]',
  'tint-outline': 'c-card--tint @container items-center justify-center text-center gap-[22px] px-7 pt-9 pb-7 rounded-feature bg-(--card) shadow-[inset_0_0_0_1px_var(--tint-line,var(--halo))] max-sm:gap-[18px] max-sm:px-4 max-sm:pt-7 max-sm:pb-[18px]',
  // One section of a sheet or a long panel (People's record on a phone): no frame, the whole width, a rule above it
  // and 16px round its content; its parts 12px apart.
  // People's bled lists keep to its 16px: their rows run to its edges, an outlined row stays a card inside them.
  section: [
    'c-card--section gap-3 p-(--space-16) border-t border-border-muted',
    '[&_[data-slot=item-group][data-bleed]]:-mx-4 [&_[data-slot=item-group][data-bleed]>[data-slot=item]]:px-4',
    '[&_[data-slot=item-group][data-bleed]>[data-slot=item][data-variant=outline]]:mx-4 [&_[data-slot=item-group][data-bleed]>[data-slot=item][data-variant=outline]]:rounded-sm',
  ].join(' '),
  // Feature Column: a typographic block, no surface.
  plain: 'gap-(--space-16) [&>svg:first-child]:size-6 [&>svg:first-child]:[--icon-size:24px] [&>svg:first-child]:flex-none [&>svg:first-child]:text-(--brand)',
}

// The small size, after People's screens: the outline card's padding, the tile's text inset and the footer's rule
// come closer; the footer sits 12px from its rule and from the card's edge.
const small = [
  'data-[size=sm]:gap-(--space-16)',
  'data-[size=board]:gap-3.5 data-[size=board]:data-[variant=outline]:p-5 max-md:data-[size=board]:data-[variant=outline]:p-4',
  'data-[size=board]:[&>.c-card-header>.c-card-title]:text-lead data-[size=board]:[&>.c-card-header>.c-card-title]:leading-normal',
  'data-[size=feature]:gap-2.5 data-[size=feature]:data-[variant=outline]:p-5.5 data-[size=feature]:[&>[data-slot=icon]]:size-5.5',
  'data-[size=feature]:[&>.c-card-title]:text-body-lg data-[size=feature]:[&>.c-card-title]:leading-normal data-[size=feature]:[&>.c-card-description]:text-ink-quiet',
  'data-[size=contact]:gap-3 data-[size=contact]:data-[variant=outline]:p-4.5',
  'data-[size=form]:gap-3.5 data-[size=form]:data-[variant=outline]:p-7 max-md:data-[size=form]:data-[variant=outline]:p-5',
  'data-[size=sample]:gap-3.5 data-[size=sample]:overflow-hidden data-[size=sample]:data-[variant=outline]:p-4 data-[size=sample]:shadow-lift',
  'data-[size=notice]:fixed data-[size=notice]:bottom-6 data-[size=notice]:start-6 data-[size=notice]:z-40 data-[size=notice]:w-140.5 data-[size=notice]:gap-3 data-[size=notice]:data-[variant=outline]:p-5 data-[size=notice]:shadow-notice',
  'data-[size=notice]:[&>.c-card-title]:font-medium data-[size=notice]:[&>.c-card-title]:leading-normal max-md:data-[size=notice]:inset-x-0 max-md:data-[size=notice]:bottom-0 max-md:data-[size=notice]:w-auto max-md:data-[size=notice]:rounded-t-2xl max-md:data-[size=notice]:rounded-b-none',
  // guide: the first steps at the bottom corner of the page (board B13): 418px, 18px round it, its parts 8px apart.
  'data-[size=guide]:fixed data-[size=guide]:bottom-6 data-[size=guide]:end-6 data-[size=guide]:z-30 data-[size=guide]:max-h-[calc(100dvh-7rem)] data-[size=guide]:w-104.5 data-[size=guide]:overflow-y-auto data-[size=guide]:gap-2 data-[size=guide]:data-[variant=outline]:p-4.5 data-[size=guide]:shadow-notice',
  'data-[size=guide]:[&>.c-card-header>.c-card-title]:text-body data-[size=guide]:[&>.c-card-header>.c-card-title]:font-medium data-[size=guide]:[&>.c-card-header>.c-card-title]:leading-normal',
  // list: a short list of rows under its title (board P9's versions): 20px all round, 16px under the title, the title
  // at the lead size.
  'data-[size=list]:gap-4 data-[size=list]:data-[variant=outline]:p-5 data-[size=list]:[&>.c-card-header>.c-card-title]:text-lead data-[size=list]:[&>.c-card-header>.c-card-title]:leading-normal',
  // report: one group of a report's findings (board P28): 16px above and below, 20px at the sides, its parts 6px apart;
  // the title at the lead size on its normal line, its line under it at a step over the caption size, 1.5 apart.
  'data-[size=report]:gap-1.5 data-[size=report]:data-[variant=outline]:px-5 data-[size=report]:data-[variant=outline]:py-4',
  'data-[size=report]:[&>.c-card-header]:gap-y-1.5 data-[size=report]:[&>.c-card-header>.c-card-title]:text-lead data-[size=report]:[&>.c-card-header>.c-card-title]:leading-normal',
  'data-[size=report]:[&>.c-card-header>.c-card-description]:text-[length:calc(var(--text-caption)+1px)] data-[size=report]:[&>.c-card-header>.c-card-description]:leading-[1.5]',
  // Its badges stay on the title's line; the line under it runs the card's whole width.
  'data-[size=report]:[&>.c-card-header>.c-card-action]:row-[1] data-[size=report]:[&>.c-card-header>.c-card-description]:col-[1/-1]',
  // On a phone: 14px round it and between its parts, its rows 14px apart too.
  'max-md:data-[size=report]:gap-3.5 max-md:data-[size=report]:data-[variant=outline]:p-3.5 max-md:data-[size=report]:[&>[data-slot=item-group]]:gap-3.5',
  'data-[size=sm]:data-[variant=outline]:px-(--card-padding-sm) data-[size=sm]:data-[variant=outline]:pt-(--space-16) data-[size=sm]:data-[variant=outline]:pb-(--card-padding-sm)',
  'data-[size=sm]:data-[variant=soft]:px-(--card-padding-sm) data-[size=sm]:data-[variant=soft]:pt-(--space-16) data-[size=sm]:data-[variant=soft]:pb-(--card-padding-sm)',
  'data-[size=sm]:data-[variant=outline]:has-[>.c-card-footer:last-child,>form>.c-card-footer:last-child]:pb-3',
  'data-[size=sm]:data-[variant=outline]:[&>.c-card-footer]:pt-3 data-[size=sm]:data-[variant=outline]:[&>form>.c-card-footer]:pt-3',
  'data-[size=sm]:data-[variant=tile]:pb-(--card-padding-sm) data-[size=sm]:data-[variant=tile]:[&>:not(.c-card-media)]:px-(--card-padding-sm) data-[size=sm]:data-[variant=tile]:[&>:first-child:not(.c-card-media)]:pt-(--space-16)',
  // The boards' card head: the title at the body size and the heading weight, 20px a line, and its line under it 2px
  // below, a step over the caption size. Only this card's own head, so a default card inside keeps its own.
  'data-[size=sm]:[&>.c-card-header>.c-card-title]:text-sm data-[size=sm]:[&>.c-card-header>.c-card-title]:font-heading data-[size=sm]:[&>.c-card-header>.c-card-title]:leading-5',
  // Beside a mark (the night's summary's tile), the head's title and line sit in a column of their own: the same sizes.
  'data-[size=sm]:[&>.c-card-header>.c-card-mark_.c-card-title]:text-sm data-[size=sm]:[&>.c-card-header>.c-card-mark_.c-card-title]:font-heading data-[size=sm]:[&>.c-card-header>.c-card-mark_.c-card-title]:leading-5 data-[size=sm]:[&>.c-card-header>.c-card-mark_.c-card-description]:text-[length:calc(var(--text-caption)+1px)] data-[size=sm]:[&>.c-card-header>.c-card-mark_.c-card-description]:leading-4.5',
  'data-[size=sm]:[&>.c-card-header]:gap-y-0.5 data-[size=sm]:[&>.c-card-header>.c-card-description]:text-[length:calc(var(--text-caption)+1px)] data-[size=sm]:[&>.c-card-header>.c-card-description]:leading-[18px]',
  // `xs`: a figure's tile (People's boards): soft inside a card, 10px above and below and 14px on the sides; outlined
  // in a page's row of figures, 14px above and below and 16px on the sides; its parts 4px apart.
  'data-[size=xs]:[&>.c-card-header]:gap-y-0.5 data-[size=xs]:[&>.c-card-header>.c-card-title]:text-sm data-[size=xs]:[&>.c-card-header>.c-card-title]:font-heading data-[size=xs]:[&>.c-card-header>.c-card-title]:leading-5 data-[size=xs]:[&>.c-card-header>.c-card-description]:text-caption data-[size=xs]:[&>.c-card-header>.c-card-description]:leading-4',
  'data-[size=xs]:gap-1 data-[size=xs]:data-[variant=soft]:px-3.5 data-[size=xs]:data-[variant=soft]:py-2.5 data-[size=xs]:data-[variant=outline]:px-4 data-[size=xs]:data-[variant=outline]:py-3.5',
].join(' ')

// A card that is a link or a button, after Keyframery's interactive card: under the pointer it rises 2px (420ms,
// glide), a press gives a little (0.985, 280ms, bounce), and the keyboard's ring sits outside it.
const interactive = [
  '[&:is(a,button)]:cursor-pointer [&:is(a,button)]:no-underline [&:is(a,button)]:text-start [&:is(a,button)]:[font:inherit] [&:is(a,button)]:text-foreground',
  '[&:is(a,button)]:[transition:translate_calc(420ms*var(--motion-speed))_var(--ease-glide),scale_calc(280ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none',
  '[&:is(a,button)]:hover:[translate:0_-2px] [&:is(a,button)]:active:scale-[0.985]',
  '[&:is(a,button)]:outline-none [&:is(a,button)]:focus-visible:outline-2 [&:is(a,button)]:focus-visible:outline-offset-2 [&:is(a,button)]:focus-visible:outline-solid [&:is(a,button)]:focus-visible:outline-(--ring)',
].join(' ')

function Card({ variant = 'outline', size = 'default', gap, padding, emphasis = false, raised = false, render, phone, className, ...props }: CardProps & { /** The card a row is about, its edge drawn in the ink at twice the width (B3's net to pay); `destructive` in the destructive colour (a danger zone). */ emphasis?: boolean | 'destructive' }) {
  return renderAs('div', render, {
    'data-slot': 'card',
    'data-variant': variant,
    'data-size': size,
    'data-emphasis': emphasis === 'destructive' ? 'destructive' : emphasis ? '' : undefined,
    'data-raised': raised ? '' : undefined,
    'data-phone': phone,
    className: cn(
        'data-emphasis:border-2 data-emphasis:border-foreground data-[emphasis=destructive]:border-(--destructive) data-raised:shadow-popup',
        'c-card flex flex-col gap-(--space-24) min-w-0 text-foreground',
        // A form around the content and the footer is laid out as the card itself, so they keep the card's gap.
        '[&>form]:flex [&>form]:flex-col [&>form]:gap-[inherit] [&>form]:min-w-0',
        cardVariants[variant],
        gap && gaps[gap],
        padding && paddings[padding],
        small,
        'max-md:data-[phone=bare]:border-0 max-md:data-[phone=bare]:bg-transparent max-md:data-[phone=bare]:p-0 max-md:data-[phone=bare]:data-[size=sm]:data-[variant=outline]:p-0 max-md:data-[phone=bare]:data-[size=board]:data-[variant=outline]:p-0 max-md:data-[phone=bare]:shadow-none',
        'max-md:data-[phone=tight]:px-4 max-md:data-[phone=tight]:py-5',
        enterCard,
        interactive,
        className,
      ),
    ...props,
  })
}

/** `placeholder`: a picture still to come (G18's product photo): 120px tall, 8px corners, the muted fill, its name centred in caption type. */
function CardMedia({ variant = 'default', className, ...props }: ComponentProps<'div'> & { variant?: 'default' | 'placeholder' }) {
  return (
    <div
      data-slot="card-media"
      data-variant={variant}
      className={cn(
        'c-card-media overflow-hidden rounded-surface bg-popover [&_img]:block [&_img]:size-full [&_img]:object-cover',
        'data-[variant=placeholder]:flex data-[variant=placeholder]:h-30 data-[variant=placeholder]:items-center data-[variant=placeholder]:justify-center data-[variant=placeholder]:rounded-lg data-[variant=placeholder]:bg-muted data-[variant=placeholder]:text-caption data-[variant=placeholder]:text-secondary-foreground',
        className,
      )}
      {...props}
    />
  )
}

function CardHeader({ gap, className, ...props }: ComponentProps<'div'> & { /** In place of 8px down and 16px across. */ gap?: CardGap }) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'c-card-header grid grid-cols-1 items-start gap-[var(--space-8)_var(--space-16)] [&>.eyebrow]:col-[1] [&>.eyebrow]:mb-1',
        // Beside the title while there is room; in a narrow card the action moves under it (CardAction) rather
        // than squeezing the title to a word per line.
        // Two columns only beside a CardAction, as shadcn's; without one the title has the whole width.
        'has-[>.c-card-action]:grid-cols-[1fr_auto] has-[>.c-card-action]:[container:card-header_/_inline-size]',
        gap && gaps[gap],
        enterCardHeader,
        className,
      )}
      {...props}
    />
  )
}

/**
 * The card's heading: an `h3`, so a page's cards stay headings for screen readers and agents (shadcn's is a `div`).
 * `render` makes it another element with the same look, like the page's one heading: `render={<h1 />}`.
 */
/**
 * `body`: at body size in the heading weight (a dashboard tile's name); `heading`: at heading size (a chart's title);
 * `figure`: a number as the title, in the display face at the small heading size, tabular; `lead`: at the lead size, as a
 * board card's head, for a section's title further down the same card (D46's conflicts, then the pack's changes).
 */
type CardTitleSize = 'default' | 'body' | 'heading' | 'figure' | 'lead' | 'cta'
const titleSizes: Record<CardTitleSize, string> = {
  default: '',
  body: 'text-body leading-label font-heading',
  heading: 'text-heading leading-label',
  lead: 'text-lead leading-normal',
  // A public page's closing call (A1): 32px, 24px on a phone.
  cta: 'text-heading-sm leading-normal font-medium tracking-section-site md:text-cta-site',
  // Important: it holds inside a small card, whose head sets its title's size.
  figure: 'font-(family-name:--font-display)! text-(length:--text-heading-sm)! font-(--font-weight-heading)! leading-[1.1]! tabular-nums',
}

function CardTitle({ size = 'default', className, render, ...props }: ComponentProps<'h3'> & { render?: RenderProp; size?: CardTitleSize }) {
  return renderAs('h3', render, {
    'data-slot': 'card-title',
    className: cn('c-card-title col-[1] text-subheading font-label leading-label [text-transform:var(--label-transform)] tracking-(--tracking-label)', titleSizes[size], enterCardTitle, className),
    ...props,
  })
}

/** A `div`, as shadcn's, so it can hold a list or a row of badges. */
function CardDescription({ balance = false, className, ...props }: ComponentProps<'div'> & { /** Lines of even length: a centred description under a short title (an auth card). */ balance?: boolean }) {
  return (
    <div
      data-slot="card-description"
      className={cn('c-card-description col-[1] text-sm leading-[1.5] text-muted-foreground', balance && 'text-balance', enterCardDescription, className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        'c-card-action col-[2] row-[1/span_2] justify-self-end',
        // In em, so a design with larger type moves it under the title sooner (20em: a name with a Follow button beside it
        // broke mid-word at 17). A lone icon control (any with only an aria-label) or badge stays beside it.
        '[@container_card-header_(max-width:20em)]:[&:not(:has(>[class*=c-button--size-icon]:only-child,>.c-badge:only-child,>[aria-label]:only-child))]:col-[1/-1] [@container_card-header_(max-width:20em)]:[&:not(:has(>[class*=c-button--size-icon]:only-child,>.c-badge:only-child,>[aria-label]:only-child))]:row-auto [@container_card-header_(max-width:20em)]:[&:not(:has(>[class*=c-button--size-icon]:only-child,>.c-badge:only-child,>[aria-label]:only-child))]:justify-self-start',
        enterCardAction,
        className,
      )}
      {...props}
    />
  )
}

function CardContent({ gap, muted = false, tight = false, className, ...props }: ComponentProps<'div'> & { /** Between its children, when it lays them out (grid or flex). */ gap?: CardGap; /** Its text in the muted ink (a note under a title). */ muted?: boolean; /** Lines at the small size's own height rather than 1.5 (a dense run of steps or a short note). */ tight?: boolean }) {
  return (
    <div
      data-slot="card-content"
      className={cn(
        'text-sm leading-[1.5]',
        '[&_dl]:m-0 [&_dl]:grid [&_dl]:grid-cols-[auto_1fr] [&_dl]:gap-[var(--space-8)_var(--space-24)] [&_dl_dt]:text-muted-foreground [&_dl_dd]:m-0',
        gap && gaps[gap],
        muted && 'text-muted-foreground',
        tight && 'text-sm',
        enterCardContent,
        className,
      )}
      {...props}
    />
  )
}

function CardFooter({ gap, variant = 'default', className, ...props }: ComponentProps<'div'> & { /** In place of 16px. */ gap?: CardGap; /** `chart`: a chart's trend and note, stacked 6px apart at 14px (centred with a centred chart card). */ variant?: 'default' | 'chart' }) {
  return (
    <div
      data-slot="card-footer"
      className={cn('c-card-footer flex flex-wrap items-center gap-(--space-16) mt-auto', variant === 'chart' && 'c-chart-footer grid gap-1.5 text-sm', gap && gaps[gap], enterCardFooter, className)}
      {...props}
    />
  )
}

export type { CardGap, CardPadding, CardProps, CardSize, CardTitleSize, CardVariant }
export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMedia,
  CardTitle,
}
