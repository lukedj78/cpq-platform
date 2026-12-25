'use client'

import { enterItem } from '@cpq-platform/ui/components/enter'
import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import { type ComponentProps, createContext, use } from 'react'

/**
 * `bare`: no padding and no fill under the pointer, for a row that is one cell of a table (a person who opens).
 * `card`: a clickable card (a task to start): card fill and a quiet edge that darkens under the pointer, surface
 * radius, 16px padding (12px at `sm`), 10px between its parts (6px `tight`), the text size of its surroundings; its fill, or its tone's, stays under the
 * pointer. `chip`: a small block whose fill and edge say a state (a run in a week's grid): input radius, 6px × 8px
 * padding, caption text, no edge of its own; it keeps its state's fill under the pointer, and neither gives when
 * pressed nor rises when it appears, since a grid of them is read, not browsed.
 */
type ItemVariant = 'default' | 'outline' | 'muted' | 'bare' | 'feed' | 'card' | 'chip' | 'option'
type ItemTone = 'danger' | 'warning' | 'success' | 'info'
/**
 * Where a scheduled run stands, drawn by a `chip` (and, for `missed` and `next`, by a `card`). The chip: `done` the
 * selected fill; `running` that fill with a 2px ring in the primary colour; `next` the ring alone; `later` a quiet
 * edge; `missed` a dashed warning edge on the warning tint, in warning text; `skipped` a dashed edge in muted text.
 * The card: `chosen` (a pack installed, board C20) the primary edge, thinned; `missed` a dashed warning edge on the warning tint; `next` a 2px primary edge. Say the state in words too.
 */
type ItemState = 'chosen' | 'done' | 'running' | 'next' | 'later' | 'missed' | 'skipped'
/**
 * `feature`: a `card` that leads its page (a pack installed, board C20): 18px round it, 16px between its parts and
 * its actions; on a phone 14px round it and 8px between.
 * `row`: 10px × 16px, a 58px row of two lines (People's R8); `2xs`: 4px × 12px, a short fact in a column of them (R9).
 * `link`: a way to another page in a short list of them (Z1): 12px above and below, no sides, a hairline above each
 * row and under the last. `task`: a thing waiting on someone in a card's list (C1's «Da fare»): 26px above (12px the first), 13px below, 12px
 * at the sides taken back out of the card's padding (the text stays in line with the title, the pointer's fill has room
 * round it), a hairline between two rows inset to the text, its detail in caption 2px under the title.
 */
type ItemSize = 'default' | 'sm' | 'row' | 'xs' | '2xs' | 'line' | 'link' | 'issue' | 'person' | 'confirm' | 'version' | 'entry' | 'request' | 'task' | 'feature' | 'invitation' | 'notice' | 'result' | 'hit' | 'step' | 'file'
/** `cover`: a product's picture in a phone list (G18): 64×48, 6px corners, the muted fill until a picture loads. */
type ItemMediaVariant = 'default' | 'icon' | 'image' | 'avatar' | 'cover' | 'logo' | 'logo-inverted' | 'tile' | 'icon-lg' | 'mark' | 'soft' | 'check'

/**
 * The sizes drawn as a column of words between hairlines, with no padding at their sides, and where each draws its
 * hairline. As a link or a button such a row takes 12px back at each side (see Item), so the pointer's fill never sits
 * flush on its words: a size with no side padding belongs here (a test checks it).
 */
export const RULE: Partial<Record<ItemSize, 'top' | 'bottom'>> = {
  line: 'top',
  link: 'top',
  issue: 'top',
  version: 'bottom',
  task: 'bottom',
  notice: 'bottom',
  result: 'bottom',
  step: 'bottom',
  file: 'bottom',
}

// Items in a group are the list's items; a lone item is just a row.
const InGroup = createContext(false)

/**
 * Rows of items, announced as a list. `bleed`: the list of People's cards, whose rows run to the edges of a
 * `Card size="sm"` (out of its 20px padding, each row taking it back, its rules edge to edge) with a 12px detail line.
 * `detail="small"`: the rows' descriptions in small text (12px on a 16px line) right under their titles, without the
 * bleed (a list of rules whose card sets its own edges, People's R8, R12, R19).
 */
function ItemGroup({
  bleed,
  detail,
  flush,
  gap,
  className,
  ...props
}: ComponentProps<'div'> & {
  bleed?: boolean
  detail?: 'small'
  /** Its rows lose their side padding, lined up with the card's words around them (a list inside a card's content). */
  flush?: boolean
  /** The gap between its rows in px. */
  gap?: Gap
}) {
  return (
    <InGroup value>
      <div
        role="list"
        data-slot="item-group"
        data-bleed={bleed ? '' : undefined}
        data-detail={detail}
        className={cn(
          'c-item-group relative flex flex-col',
          'data-bleed:-mx-5 data-bleed:[&>[data-slot=item]]:px-5 data-bleed:[&>[data-slot=item]]:rounded-none data-bleed:before:rounded-none',
          'data-bleed:[&>[data-slot=item]_[data-slot=item-description]]:text-caption data-bleed:[&>[data-slot=item]_[data-slot=item-description]]:leading-4',
          'data-[detail=small]:[&>[data-slot=item]_[data-slot=item-description]]:text-caption data-[detail=small]:[&>[data-slot=item]_[data-slot=item-description]]:leading-4 data-[detail=small]:[&>[data-slot=item]>[data-slot=item-content]]:gap-0.5',
          // Outlined rows are cards: they keep a gap, so two borders never meet in one thick line (8px, unless `gap` says).
          gap === undefined && 'has-[>[data-slot=item][data-variant=outline]]:gap-2',
          flush && '[&>.c-item-row]:px-0!',
          gap !== undefined && gapClass[gap],
          // After Keyframery's: one fill glides under the link or button the pointer is on (300ms on the glide curve),
          // appearing where it lands and fading where it is when the pointer leaves (150ms). The rules either side of
          // that row fade out (200ms). Where anchors aren't supported, the row fills itself.
          "[anchor-scope:--kit-row] before:pointer-events-none before:absolute before:z-0 before:rounded-[var(--radius-sm)] before:bg-accent before:opacity-0 before:content-['']",
          'before:[position-anchor:--kit-row] before:top-[anchor(top)] before:right-[anchor(right)] before:bottom-[anchor(bottom)] before:left-[anchor(left)]',
          'before:[transition:top_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,right_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,bottom_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,left_0s_linear_calc(150ms*var(--motion-speed))_allow-discrete,opacity_calc(150ms*var(--motion-speed))_var(--ease-out)]',
          'has-[>[data-slot=item]:is(a,button):hover]:before:[transition:top_calc(300ms*var(--motion-speed))_var(--ease-glide),right_calc(300ms*var(--motion-speed))_var(--ease-glide),bottom_calc(300ms*var(--motion-speed))_var(--ease-glide),left_calc(300ms*var(--motion-speed))_var(--ease-glide),opacity_calc(150ms*var(--motion-speed))_var(--ease-out)]',
          'supports-[anchor-name:--kit-row]:has-[>[data-slot=item]:is(a,button):hover]:before:opacity-100 motion-reduce:before:transition-none!',
          '[&>[data-rule]:is(a,button):hover]:bg-none [&>[data-rule=top]:is(a,button):hover+[data-rule]]:bg-none [&>[data-rule=bottom]:has(+[data-rule]:is(a,button):hover)]:bg-none',
          '[&>[data-slot=item]:is(a,button):hover+[data-slot=item-separator]]:opacity-0 [&>[data-slot=item-separator]:has(+[data-slot=item]:is(a,button):hover)]:opacity-0',
          className,
        )}
        {...props}
      />
    </InGroup>
  )
}

function ItemSeparator({ className, ...props }: ComponentProps<'hr'>) {
  // Visual only: a list announces its items, not the rules between them.
  return (
    <hr
      aria-hidden="true"
      data-slot="item-separator"
      className={cn(
        'm-0 border-0 border-t border-t-border-muted transition-opacity duration-[calc(200ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  )
}

/** A row with media, a title, a description and actions. `render` makes it a link. */
function Item({
  variant = 'default',
  size = 'default',
  tone,
  state,
  nowrap = false,
  tight = false,
  flush = false,
  render,
  className,
  ...props
}: ComponentProps<'div'> & {
  variant?: ItemVariant
  size?: ItemSize
  /**
   * A level the row stands for (a risk, a state): the tone's soft tint fills it. Say the level in the row too (a
   * Badge, a word): the tint is never the only cue, and there is no coloured edge.
   */
  tone?: ItemTone
  /** With `chip` or `card`: where the run it stands for is (see ItemState). */
  state?: ItemState
  /** The actions keep beside the words however narrow the row, the words wrapping instead (a download in a list). */
  nowrap?: boolean
  /** Its lines 6px apart instead of the size's gap: a decision's title, badge and byline (People's inbox). */
  tight?: boolean
  /** No padding and no edge at all, whatever the size: a row inside a card's content, which pads it. */
  flush?: boolean
  render?: RenderProp
}) {
  const inGroup = use(InGroup)
  // A card or a chip draws its own edge and keeps its own fill (or its state's) under the pointer.
  const drawn = variant === 'card' || variant === 'chip'
  return renderAs('div', render, {
    role: inGroup ? 'listitem' : undefined,
    'data-slot': 'item',
    'data-variant': variant,
    'data-size': size,
    'data-rule': variant === 'default' ? RULE[size] : undefined,
    'data-tone': tone,
    'data-item-state': state,
    'data-nowrap': nowrap ? '' : undefined,
    'data-tight': tight ? '' : undefined,
    // The Item row. Not .c-item: that's the shared menu and list row in globals.css.
    className: cn(
      'c-item-row box-border flex flex-wrap items-center gap-(--space-16) p-(--space-16) rounded-[var(--radius-sm)] text-foreground text-sm no-underline outline-none',
      !drawn && 'border border-transparent',
      '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(90ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
      'data-[size=sm]:gap-3 data-[size=sm]:p-[12px_var(--space-16)] data-[size=row]:gap-3 data-[size=row]:p-[10px_var(--space-16)] data-[size=xs]:gap-(--space-8) data-[size=xs]:p-[6px_12px] data-[size=2xs]:gap-(--space-8) data-[size=2xs]:p-[4px_12px]',
      // person: a person in a list of people on a phone (board C2): 12px round, 10px from the initials to the name, the
      // name on an 18px line over its 16px detail.
      // line: a product in a configurator's card (board D43): 8px above and below, none at the sides, 10px from its icon,
      // a hairline over it and none round it.
      'data-[size=line]:gap-2.5 data-[size=line]:px-0 data-[size=line]:py-2 data-[size=line]:rounded-none data-[size=line]:border-x-0 data-[size=line]:border-b-0',
      'data-[size=link]:gap-2.5 data-[size=link]:px-0 data-[size=link]:py-3 data-[size=link]:rounded-none data-[size=link]:border-x-0 data-[size=link]:border-b-0 data-[size=link]:last:border-b',
      // issue: a finding in a report (board P28): 10px above and below, none at the sides, a hairline over it, 10px from
      // its icon; the icon and the file on the right stay at the top of the first line, the words wrap between them.
      'data-[size=issue]:flex-nowrap data-[size=issue]:items-start data-[size=issue]:gap-2.5 data-[size=issue]:px-0 data-[size=issue]:py-2.5 data-[size=issue]:rounded-none data-[size=issue]:border-x-0 data-[size=issue]:border-b-0',
      'data-[size=issue]:[&>[data-slot=item-media]]:pt-0.5 data-[size=issue]:[&_[data-slot=item-title]]:leading-[1.4] data-[size=issue]:[&_[data-slot=item-title]]:font-regular data-[size=issue]:[&_[data-slot=item-description]]:leading-[1.4] data-[size=issue]:[&_[data-slot=item-description]]:line-clamp-none data-[size=issue]:[&>[data-slot=item-content]]:gap-0',
      // confirm: a tick to confirm what it says, in an outlined box (board P29): 12px above and below, 14px at the
      // sides, 10px from the box; the box at the top of the first line, the detail under it in full.
      'data-[size=confirm]:text-body data-[size=confirm]:flex-nowrap data-[size=confirm]:items-start data-[size=confirm]:gap-2.5 data-[size=confirm]:px-3.5 data-[size=confirm]:py-3 data-[size=confirm]:[&>[data-slot=item-content]]:gap-0',
      'data-[size=confirm]:[&>.c-checkbox]:mt-0.5 data-[size=confirm]:[&_[data-slot=item-title]]:font-regular data-[size=confirm]:[&_[data-slot=item-title]]:leading-[1.5] data-[size=confirm]:[&_[data-slot=item-description]]:line-clamp-none',
      // version: a version of a record in a card (board P9): 10px above and below, none at the sides, a hairline under
      // it; its number in a 28px column, the detail taking the rest, the badges at the end on the same line.
      'data-[size=version]:flex-nowrap data-[size=version]:gap-2.5 data-[size=version]:px-0 data-[size=version]:py-2.5 data-[size=version]:rounded-none data-[size=version]:border-x-0 data-[size=version]:border-t-0',
      'data-[size=version]:[&>[data-slot=item-title]]:w-7 data-[size=version]:[&>[data-slot=item-content]]:flex-1',
      // request: a request in a master list beside its detail (board G8): 12px above and below, 14px at the sides, a hairline under it, square
      // corners; the open one (aria-current) in the primary's wash, its name heavier; its lines 2px apart.
      'data-[size=request]:flex-nowrap data-[size=request]:px-3.5 data-[size=request]:py-3 data-[size=request]:rounded-none data-[size=request]:border-x-0 data-[size=request]:border-t-0 data-[size=request]:border-b-border-muted data-[size=request]:aria-[current=page]:bg-(--primary-wash) data-[size=request]:[&>[data-slot=item-content]]:gap-0.5 data-[size=request]:[&_[data-slot=item-title]]:leading-5 data-[size=request]:aria-[current=page]:[&_[data-slot=item-title]]:font-semibold',
      'data-[size=task]:flex-nowrap data-[size=task]:gap-2.5 data-[size=task]:pt-[26px] data-[size=task]:pb-[13px] data-[size=task]:first:pt-3 data-[size=task]:border-0 data-[size=task]:last:bg-none data-[size=task]:[&>[data-slot=item-content]]:gap-0.5 data-[size=task]:[&_[data-slot=item-title]]:leading-5 data-[size=task]:[&_[data-slot=item-description]]:text-caption data-[size=task]:[&_[data-slot=item-description]]:leading-4',
      // A ruled row (see RULE): its hairline is drawn, not a border, so a clickable one can take 12px back out of its
      // container at each side (the pointer's fill has room round the words, which stay where they were) while its
      // hairline stays as long as the words' column. Its list hides the hairlines the fill touches.
      'data-rule:border-transparent data-rule:[background-origin:border-box] data-rule:bg-no-repeat data-rule:[background-image:linear-gradient(var(--rule,var(--border-muted)),var(--rule,var(--border-muted)))] data-rule:[background-size:calc(100%-2*var(--row-inset,0px))_1px]',
      'data-[rule=top]:[background-position:center_top] data-[rule=bottom]:[background-position:center_bottom] data-[size=link]:[--rule:var(--border)] data-[size=version]:[--rule:var(--surface-sunken)]',
      'data-[size=link]:last:[background-image:linear-gradient(var(--rule),var(--rule)),linear-gradient(var(--rule),var(--rule))] data-[size=link]:last:[background-position:center_top,center_bottom]',
      'data-rule:[&:is(a,button)]:[--row-inset:12px] data-rule:[&:is(a,button)]:-mx-3 data-rule:[&:is(a,button)]:px-3',
      // notice: something the person is told (board C21): 10px above and below, 10px from its mark, a hairline under it, its
      // detail right under its title and when it happened at the top right; once read, its title in the regular weight.
      'data-[size=notice]:flex-nowrap data-[size=notice]:items-start data-[size=notice]:gap-2.5 data-[size=notice]:px-0 data-[size=notice]:pt-2.5 data-[size=notice]:pb-[11px] data-[size=notice]:rounded-none data-[size=notice]:border-0',
      'data-[size=notice]:[&_[data-slot=item-title]]:leading-body data-[size=notice]:data-read:[&_[data-slot=item-title]]:font-regular data-[size=notice]:[&_[data-slot=item-description]]:text-caption',
      // result: what a search found, or a key and what it does (boards C24, C31): one line, 6px above and below, its detail
      // at the end, a hairline under it.
      'data-[size=result]:flex-nowrap data-[size=result]:items-baseline data-[size=result]:gap-3 data-[size=result]:px-0 data-[size=result]:pt-1.5 data-[size=result]:pb-[7px] data-[size=result]:rounded-none data-[size=result]:border-0 data-[size=result]:[&_[data-slot=item-description]]:flex-none data-[size=result]:[&_[data-slot=item-description]]:text-label data-[size=result]:[&_[data-slot=item-description]]:leading-[19.5px] data-[size=result]:has-[[data-slot=item-description]]:[&_[data-slot=item-title]]:leading-[21px] data-[size=result]:[--rule:var(--surface-sunken)]',
      // file: a document picked for upload (board F2): 16px above and below, none at the sides, 10px from its icon, a
      // hairline under it; the icon on the name's line, the name over its detail, the state at the end.
      'data-[size=file]:flex-nowrap data-[size=file]:items-start data-[size=file]:gap-2.5 data-[size=file]:px-0 data-[size=file]:py-4 data-[size=file]:rounded-none data-[size=file]:border-0 data-[size=file]:[&>[data-slot=item-media]]:pt-0.5 data-[size=file]:[&>[data-slot=item-content]]:gap-0.5 data-[size=file]:[&>[data-slot=item-actions]]:self-center',
      // invitation: who invites you, over the form that accepts (board B4): 14px round it, 12px to the words (13.5px under them: the badge makes their second line taller).
      // Something to do, ticked once done (board B13): its words struck through and quiet, a mark before them.
      'data-[size=step]:flex-nowrap data-[size=step]:gap-2.5 data-[size=step]:px-0 data-[size=step]:pt-2 data-[size=step]:pb-[9px] data-[size=step]:rounded-none data-[size=step]:border-0 data-[size=step]:[--rule:var(--surface-sunken)] data-[size=step]:[&_[data-slot=item-title]]:font-regular data-[size=step]:[&_[data-slot=item-title]]:leading-[21px] data-[size=step]:data-[item-state=done]:[&_[data-slot=item-title]]:text-muted-foreground data-[size=step]:data-[item-state=done]:[&_[data-slot=item-title]]:line-through',
      'data-[size=invitation]:flex-nowrap data-[size=invitation]:gap-3 data-[size=invitation]:px-3.5 data-[size=invitation]:pt-3.5 data-[size=invitation]:pb-[13.5px] data-[size=invitation]:[&>[data-slot=item-content]]:flex-1',
      'data-[size=person]:gap-2.5 data-[size=person]:p-3 data-[size=person]:[&_[data-slot=item-title]]:leading-4.5',
      'data-[variant=outline]:border-halo data-[variant=muted]:bg-accent data-nowrap:flex-nowrap data-tight:gap-y-1.5',
      // `feed`: a line of an activity feed (D2): 10px above and below, 12px from its avatar, a hairline under it.
      'data-[variant=feed]:flex-nowrap data-[variant=feed]:items-start data-[variant=feed]:gap-3 data-[variant=feed]:px-0 data-[variant=feed]:py-2.5 data-[variant=feed]:rounded-none data-[variant=feed]:border-0 data-[variant=feed]:border-b data-[variant=feed]:border-(--surface-sunken)',
      'data-[variant=feed]:[&_[data-slot=item-title]]:text-body data-[variant=feed]:[&_[data-slot=item-title]]:font-regular data-[variant=feed]:[&_[data-slot=item-title]]:leading-body data-[variant=feed]:[&_[data-slot=item-content]]:gap-0',
      'data-[variant=bare]:p-0 data-[variant=bare]:flex-nowrap data-[variant=bare]:[&:is(a,button)]:hover:bg-transparent data-[variant=bare]:[&:is(a,button)]:hover:[&_.font-label]:underline data-[variant=bare]:[&:is(a,button)]:hover:[&_.font-label]:underline-offset-[0.2em]',
      variant === 'card' && [
        // entry: an entry of a register on a phone (board C7): 12px above and below, 14px at the sides, its title on a
        // 20px line 3px over its detail.
        // hit: something found, on a phone (boards C23, C24): 12px above and below, 14px at the sides, its name on a 21px
        // line right over its kind.
        'data-[size=hit]:px-3.5 data-[size=hit]:py-3 data-[size=hit]:[&>[data-slot=item-content]]:gap-0 data-[size=hit]:[&_[data-slot=item-title]]:leading-[21px] data-[size=hit]:[&_[data-slot=item-description]]:text-caption data-[size=hit]:[&_[data-slot=item-description]]:leading-4.5',
        'data-[size=entry]:[&_[data-slot=item-title]]:leading-5 data-[size=entry]:[&>[data-slot=item-content]]:gap-[3px]',
        'data-[size=feature]:gap-4 data-[size=feature]:p-4.5 data-[size=feature]:[&>[data-slot=item-actions]]:gap-4 max-md:data-[size=feature]:gap-2 max-md:data-[size=feature]:p-3.5',
        'gap-2.5 p-4 data-[size=sm]:p-3 data-[size=entry]:px-3.5 data-[size=entry]:py-3 border border-border-muted rounded-surface bg-(--card) text-start text-[length:inherit]',
        '[transition:border-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(90ms*var(--motion-speed))_var(--ease-out)]',
        !state && '[&:is(a,button)]:not-data-tone:hover:border-border',
        'data-[item-state=chosen]:border-primary/40',
        'data-[item-state=missed]:border-dashed data-[item-state=missed]:border-warning data-[item-state=missed]:bg-(--warning-soft)',
        'data-[item-state=next]:border-primary data-[item-state=next]:shadow-[inset_0_0_0_1px_var(--primary)]',
        'data-[tone=danger]:border-destructive/40 data-[tone=warning]:border-warning/40 data-[tone=success]:border-success/40 data-[tone=info]:border-info/40',
      ],
      variant === 'chip' && [
        'gap-0.5 px-2 py-1.5 rounded-input text-start text-caption',
        'data-[item-state=done]:bg-(--selected) data-[item-state=running]:bg-(--selected) data-[item-state=running]:shadow-[inset_0_0_0_2px_var(--primary)] data-[item-state=next]:shadow-[inset_0_0_0_2px_var(--primary)]',
        'data-[item-state=later]:border data-[item-state=later]:border-border-muted',
        'data-[item-state=missed]:border data-[item-state=missed]:border-dashed data-[item-state=missed]:border-warning data-[item-state=missed]:bg-(--warning-soft) data-[item-state=missed]:text-warning',
        'data-[item-state=skipped]:border data-[item-state=skipped]:border-dashed data-[item-state=skipped]:border-border data-[item-state=skipped]:text-muted-foreground',
        'data-[item-state=done]:text-(--selected-foreground) data-[item-state=running]:text-(--selected-foreground) data-[item-state=next]:text-(--selected-foreground) data-[item-state=later]:text-(--selected-foreground)',
      ],
      'data-[tone=danger]:bg-(--destructive-soft) data-[tone=warning]:bg-(--warning-soft) data-[tone=success]:bg-(--success-soft) data-[tone=info]:bg-(--info-soft)',
      // As a link or a button, it reads as one control.
      '[&:is(a,button)]:cursor-pointer',
      // Its title as a link (ItemTitle `render`), when the row holds a button of its own: the link covers the row and
      // the actions sit above it, still pressable.
      'has-[>a[data-slot=item-title]]:relative has-[>a[data-slot=item-title]]:[&>[data-slot=item-actions]]:relative has-[>a[data-slot=item-title]]:[&>[data-slot=item-actions]]:z-1',
      !drawn && '[&:is(a,button)]:hover:bg-accent',
      variant !== 'chip' && '[&:is(a,button)]:active:scale-[0.985]',
      // In a group the group's fill glides under it instead (it is the anchor), and the row sits above that fill.
      'in-[.c-item-group]:relative in-[.c-item-group]:z-1 in-[.c-item-group]:[&:is(a,button)]:hover:[anchor-name:--kit-row] supports-[anchor-name:--kit-row]:in-[.c-item-group]:[&:is(a,button)]:not-data-[variant=muted]:hover:bg-transparent',
      // After Keyframery's: its trailing chevron steps 2px on (320ms on the glide curve).
      '[&:is(a,button)>svg:last-child]:[transition:translate_calc(320ms*var(--motion-speed))_var(--ease-glide)] [&:is(a,button)>[data-slot=item-actions]>svg:last-child]:[transition:translate_calc(320ms*var(--motion-speed))_var(--ease-glide)] motion-reduce:[&_svg]:transition-none!',
      '[&:is(a,button):hover>svg:last-child]:[translate:2px_0] [&:is(a,button):hover>[data-slot=item-actions]>svg:last-child]:[translate:2px_0] rtl:[&:is(a,button):hover>svg:last-child]:[translate:-2px_0] rtl:[&:is(a,button):hover>[data-slot=item-actions]>svg:last-child]:[translate:-2px_0]',
      'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-(color:--ring) focus-visible:outline-offset-2',
      // An option in a list, as a button: plain until pressed, then the selection's fill and ink, its description too.
      variant === 'option' && 'bg-transparent text-start [font-family:inherit] aria-pressed:bg-selected aria-pressed:text-selected-foreground aria-pressed:hover:bg-selected aria-pressed:[&_.c-item-description]:text-selected-foreground',
      variant !== 'chip' && enterItem,
      flush && 'border-0 p-0!',
      className,
    ),
    ...props,
  })
}

/**
 * An icon, image or avatar; decorative, so it's hidden from screen readers when it's an icon. `tone` colours an icon
 * by status (a check for what is safe, a warning for what is not); the row's words still say it.
 */
function ItemMedia({
  variant = 'default',
  tone,
  className,
  ...props
}: ComponentProps<'div'> & { variant?: ItemMediaVariant; tone?: 'success' | 'warning' | 'danger' | 'info' | 'ai' }) {
  return (
    <div
      data-slot="item-media"
      data-variant={variant}
      data-tone={tone}
      aria-hidden={variant === 'icon' || variant === 'icon-lg' ? true : undefined}
      className={cn(
        'flex flex-none items-center justify-center gap-(--space-8) self-start [&_svg]:size-4 [&_svg]:[--icon-size:16px]',
        'data-[variant=icon]:size-8 data-[variant=icon]:border data-[variant=icon]:border-border-muted data-[variant=icon]:rounded-[var(--radius-sm)] data-[variant=icon]:bg-accent',
        'data-[variant=image]:size-10 data-[variant=image]:overflow-hidden data-[variant=image]:rounded-[var(--radius-sm)] data-[variant=image]:[&_img]:size-full data-[variant=image]:[&_img]:object-cover',
        'data-[variant=avatar]:size-10 data-[variant=avatar]:overflow-hidden data-[variant=avatar]:rounded-pill',
        'data-[variant=cover]:h-12 data-[variant=cover]:w-16 data-[variant=cover]:self-center data-[variant=cover]:overflow-hidden data-[variant=cover]:rounded-md data-[variant=cover]:bg-muted data-[variant=cover]:[&_img]:size-full data-[variant=cover]:[&_img]:object-cover',
        // A logo on a light or a dark ground and the square mark (board C38): the picture fits whole, or the name stands in.
        'data-[variant^=logo]:h-12 data-[variant^=logo]:w-24 data-[variant^=logo]:self-center data-[variant^=logo]:overflow-hidden data-[variant^=logo]:rounded-md data-[variant^=logo]:border data-[variant^=logo]:p-1.5 data-[variant^=logo]:text-label data-[variant^=logo]:font-semibold data-[variant^=logo]:[&_img]:size-full data-[variant^=logo]:[&_img]:object-contain',
        'data-[variant=logo]:border-border data-[variant=logo]:bg-canvas data-[variant=logo]:text-brand data-[variant=logo-inverted]:border-transparent data-[variant=logo-inverted]:bg-foreground data-[variant=logo-inverted]:text-background',
        // An organization's logo in its settings (board C9): a 72px square, the muted fill until there is one.
        'data-[variant=tile]:size-18 data-[variant=tile]:self-center data-[variant=tile]:overflow-hidden data-[variant=tile]:rounded-lg data-[variant=tile]:bg-muted data-[variant=tile]:text-caption data-[variant=tile]:text-muted-foreground data-[variant=tile]:[&_img]:size-full data-[variant=tile]:[&_img]:object-contain',
        // What a card is about, large (board C20): a 44px tile in the selection's fill, its icon at 20px.
        'data-[variant=icon-lg]:size-11 data-[variant=icon-lg]:self-center data-[variant=icon-lg]:rounded-lg data-[variant=icon-lg]:bg-selected data-[variant=icon-lg]:text-selected-icon data-[variant=icon-lg]:[&_svg]:size-5 data-[variant=icon-lg]:[&_svg]:[--icon-size:20px]',
        'data-[variant=mark]:size-8 data-[variant=mark]:self-center data-[variant=mark]:overflow-hidden data-[variant=mark]:rounded-[7px] data-[variant=mark]:bg-brand data-[variant=mark]:text-caption data-[variant=mark]:font-semibold data-[variant=mark]:text-brand-foreground data-[variant=mark]:[&_img]:size-full data-[variant=mark]:[&_img]:object-cover',
        // What a notice is about (board C21): a 30px tile in its tone's soft tint, the icon at 15px in the tone's ink.
        'data-[variant=soft]:size-7.5 data-[variant=soft]:rounded-lg data-[variant=soft]:[&_svg]:size-[15px] data-[variant=soft]:[&_svg]:[--icon-size:15px]',
        'data-[variant=soft]:data-[tone=ai]:bg-ai-subtle data-[variant=soft]:data-[tone=info]:bg-(--info-soft) data-[variant=soft]:data-[tone=warning]:bg-(--warning-soft) data-[variant=soft]:data-[tone=danger]:bg-(--destructive-soft)',
        // The mark of something to do (board B13): a 16px ring, filled in the brand with a tick once it is done.
        'data-[variant=check]:size-4 data-[variant=check]:self-center data-[variant=check]:rounded-full data-[variant=check]:border data-[variant=check]:border-border-strong data-[variant=check]:has-[svg]:border-brand data-[variant=check]:has-[svg]:bg-brand data-[variant=check]:has-[svg]:text-brand-foreground data-[variant=check]:[&_svg]:size-[11px] data-[variant=check]:[&_svg]:[--icon-size:11px]',
        'data-[tone=ai]:text-ai-ink',
        '[.c-item-row:has(.c-item-description)>&]:[transform:translateY(2px)]',
        // A logo or a mark is centred on its row's words, not lowered to their first line.
        '[.c-item-row:has(.c-item-description)>&]:data-[variant^=logo]:[transform:none] [.c-item-row:has(.c-item-description)>&]:data-[variant=mark]:[transform:none] [.c-item-row:has(.c-item-description)>&]:data-[variant=tile]:[transform:none] [.c-item-row:has(.c-item-description)>&]:data-[variant=soft]:[transform:none] [.c-item-row:has(.c-item-description)>&]:data-[variant=icon-lg]:[transform:none]',
        'data-[tone=success]:text-(--success) data-[tone=warning]:text-(--warning) data-[tone=danger]:text-destructive data-[tone=info]:text-(--info)',
        className,
      )}
      {...props}
    />
  )
}

/** One of the row's parts, drawn by the part's own function below. */
function piece(name: string, classes: string, { className, ...props }: ComponentProps<'div'>) {
  return <div data-slot={`item-${name}`} className={cn(`c-item-${name}`, classes, className)} {...props} />
}

// Below about 12rem of room the actions move to their own line (the row wraps), not the text into a sliver.
/**
 * `gap`: its lines this many px apart instead of 4px. `layout="spread"`: the title and the description on one line,
 * pushed to either end and wrapping (16px across, 2px down), long words breaking anywhere (a setting and its value).
 */
function ItemContent({ gap, layout = 'stack', className, ...props }: ComponentProps<'div'> & { gap?: Gap; layout?: 'stack' | 'spread' }) {
  return piece(
    'content',
    cn(
      'flex flex-[1_1_12rem] flex-col gap-1 min-w-0',
      layout === 'spread' && 'flex-row flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 [&>*]:[overflow-wrap:anywhere]',
      gap !== undefined && gapClass[gap],
    ),
    { className, ...props },
  )
}
/**
 * `size="sm"`: a short fact in small regular text on a 16px line, as a column of them reads (People's R9).
 * `size="lg"`: a card's subject at the large body size on a 24px line (a configurator, board D43); `xl` at the
 * subheading's size, whose page it is (a member, board C25).
 */
function ItemTitle({
  size = 'default',
  render,
  className,
  ...props
}: ComponentProps<'div'> & {
  /** `code`: a file's name, the label's size in the monospace face (board F2). */
  size?: 'default' | 'sm' | 'line' | 'lg' | 'xl' | 'code'
  /**
   * The title as a link, for a row that can't be one because it holds a button (a version with its Ritira, board
   * P30): the link reaches over the whole row, underlined under the pointer, and the actions stay above it.
   */
  render?: RenderProp
}) {
  const sizes = {
    default: 'font-label leading-label',
    sm: 'font-regular text-caption leading-4',
    line: 'font-regular text-label leading-[19.5px]',
    lg: 'font-label text-body-lg leading-6',
    xl: 'font-label text-subheading leading-6',
    code: 'font-mono text-label leading-label',
  }
  const classes = cn('flex items-center gap-(--space-8)', sizes[size])
  if (!render) return piece('title', classes, { className, ...props })
  return renderAs('div', render, {
    'data-slot': 'item-title',
    className: cn(
      'c-item-title',
      classes,
      'text-inherit no-underline outline-none cursor-pointer hover:underline underline-offset-4',
      "after:absolute after:inset-0 after:rounded-[inherit] after:content-['']",
      'focus-visible:after:outline-solid focus-visible:after:outline-2 focus-visible:after:outline-(color:--ring) focus-visible:after:outline-offset-2',
      className,
    ),
    ...props,
  })
}
/** `gap`: the space between them in px, in place of 8. */
function ItemActions({ gap, ...props }: ComponentProps<'div'> & { gap?: Gap }) {
  return piece('actions', cn('flex items-center', gap === undefined ? 'gap-(--space-8)' : gapClass[gap]), props)
}
function ItemHeader(props: ComponentProps<'div'>) {
  return piece('header', 'flex basis-full items-center justify-between gap-(--space-8)', props)
}
function ItemFooter(props: ComponentProps<'div'>) {
  return piece('footer', 'flex basis-full items-center justify-between gap-(--space-8)', props)
}

/**
 * `size="caption"`: the caption's size on the body's leading, a short detail under a name (a piece's size).
 * `size="detail"`: the caption's size on a 16px line, a person's role under their name in a list (board C2).
 * `size="label"`: the label's size (13px) on the body's leading, the line under a card's subject (board D43).
 * `size="code"`: the caption's size in the monospace face, a hash and a date under a version (board D11, phone).
 */
function ItemDescription({ size, className, ...props }: ComponentProps<'p'> & { size?: 'caption' | 'detail' | 'label' | 'code' }) {
  return <p data-slot="item-description" className={cn(
        // Three lines before it stops: room for a design with large type, still a row and not a paragraph.
        'c-item-description m-0 line-clamp-3 text-muted-foreground leading-body',
        size === 'caption' && 'text-caption leading-body',
        size === 'detail' && 'text-caption leading-4',
        size === 'label' && 'text-label leading-body',
        size === 'code' && 'font-mono text-caption leading-body',
        className,
      )} {...props} />
}

export type { ItemMediaVariant, ItemSize, ItemState, ItemTone, ItemVariant }
export {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
}
