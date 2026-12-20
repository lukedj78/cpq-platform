'use client'

import { cn } from '@cpq-platform/ui/lib/cn'
import {
  ToggleIcon as ToggleIconPrimitive,
  Toggle as TogglePrimitive,
} from '@ui-sdk/react/toggle'
import { cva, type VariantProps } from 'class-variance-authority'
import { type ComponentProps, useState } from 'react'

// Tailwind trial (21/11). The `c-toggle…` names carry no style: they stay as hooks the blocks and the
// site still target (blog, gallery, stays, the Create page).

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

type ToggleVariant = 'default' | 'outline' | 'outline-muted' | 'chip' | 'solid' | 'tag' | 'tile' | 'swatch' | 'picture' | 'row' | 'favourite' | 'favourite-over' | 'quiet' | 'stat' | 'filter'
type ToggleSize = 'sm' | 'default' | 'lg' | 'sm-touch' | 'icon' | 'icon-xs'

type ToggleProps = WithClassName<ComponentProps<typeof TogglePrimitive>> & {
  variant?: ToggleVariant
  size?: ToggleSize
}

// After Keyframery's toggle. Off, it is a label or an icon with no edge; on, its surface is sunken (a ::before
// under the label, --toggle-fill with an inner shade, --toggle-shadow) and pops in from 0.7 on the pop
// curve, shrinking away quickly when it turns off. In a segmented ToggleGroup the same surface is a raised
// key instead: the group sets the two variables. A page that draws its own pressed look sets them too. The inner
// edge is --border-muted, so the sunken surface still shows where a design's track is transparent (Charlie).
// A heart's motion, once a person (or an agent) changes it, never on the page's first paint: saved, it springs up
// from small, overshoots and settles while a ring and a spray of dots burst out of it (the ::after); taken off, it
// sinks and swells back as its red drains away. Reduced motion keeps only the colour change.
const heartMotion = [
  '[&_svg]:[transition:fill_calc(300ms*var(--motion-speed))_var(--ease-out),color_calc(300ms*var(--motion-speed))_var(--ease-out)]',
  'data-changed:data-pressed:[&_svg]:animate-[kit-heart-in_calc(700ms*var(--motion-speed))_var(--ease-out)]',
  'data-changed:not-data-pressed:[&_svg]:animate-[kit-heart-out_calc(420ms*var(--motion-speed))_var(--ease-out)]',
  'after:pointer-events-none after:absolute after:inset-0 after:-z-1 after:rounded-full after:opacity-0',
  'after:bg-[radial-gradient(circle_at_50%_0%,var(--destructive)_0_3px,transparent_3.5px),radial-gradient(circle_at_100%_50%,var(--destructive)_0_3px,transparent_3.5px),radial-gradient(circle_at_50%_100%,var(--destructive)_0_3px,transparent_3.5px),radial-gradient(circle_at_0%_50%,var(--destructive)_0_3px,transparent_3.5px),radial-gradient(circle_at_85%_15%,var(--destructive)_0_2.5px,transparent_3px),radial-gradient(circle_at_85%_85%,var(--destructive)_0_2.5px,transparent_3px),radial-gradient(circle_at_15%_85%,var(--destructive)_0_2.5px,transparent_3px),radial-gradient(circle_at_15%_15%,var(--destructive)_0_2.5px,transparent_3px)]',
  'data-changed:data-pressed:after:animate-[kit-heart-burst_calc(650ms*var(--motion-speed))_var(--ease-out)]',
  'motion-reduce:[&_svg]:animate-none! motion-reduce:after:animate-none!',
]

const toggleStyles = cva(
  [
    'c-toggle relative isolate m-0 inline-flex min-h-(--toggle-size) cursor-pointer items-center justify-center gap-2 px-5 py-0 [--toggle-size:var(--control-height)]',
    'rounded-pill border border-transparent bg-transparent text-muted-foreground [font-family:inherit] [font-style:inherit] text-sm font-control leading-label tracking-[0] whitespace-nowrap',
    '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),border-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(200ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none',
    // A press gives (a little deeper than a button's) and springs back.
    'not-data-disabled:active:scale-[0.94]',
    'not-data-disabled:not-data-pressed:hover:bg-accent not-data-disabled:hover:text-foreground data-pressed:text-foreground',
    "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:content-['']",
    'before:bg-(--toggle-fill,var(--track)) before:[box-shadow:var(--toggle-shadow,inset_0_1px_2px_light-dark(color-mix(in_srgb,var(--foreground)_13%,transparent),var(--overlay)),inset_0_0_0_1px_var(--border-muted))]',
    'before:scale-[0.7] before:opacity-0 before:[transition:scale_calc(160ms*var(--motion-speed))_var(--ease-out),opacity_calc(120ms*var(--motion-speed))_var(--ease-out)]',
    'data-pressed:before:scale-100 data-pressed:before:opacity-100 data-pressed:before:[transition:scale_calc(420ms*var(--motion-speed))_var(--ease-bounce),opacity_calc(120ms*var(--motion-speed))_var(--ease-out)] motion-reduce:before:transition-none',
    // An icon inside takes 16px unless it says otherwise, like shadcn's size-4.
    '[&>svg:not([width])]:size-4! [&>svg:not([width])]:flex-none',
    'data-disabled:cursor-not-allowed data-disabled:opacity-40',
  ],
  {
    variants: {
      variant: {
        default: '',
        outline: 'border-border not-data-disabled:hover:border-muted-foreground',
        // The default toggle drawn inside a quiet edge (a row of categories to pick one of), which stays as it is under
        // the pointer.
        'outline-muted': 'border-border-muted',
        // A chip: a 40px pill on the page's own fill with a quiet edge, in body type (its weight, leading and
        // tracking). Pressed, it takes the brand edge, the soft selection fill and a label's weight, with no sunken
        // surface; the pointer over a pressed chip changes nothing.
        chip: [
          'px-3.5 [--toggle-size:40px] border-border-muted bg-background text-foreground font-regular leading-body tracking-[inherit] before:hidden',
          'data-pressed:border-(--brand) data-pressed:bg-selected data-pressed:text-selected-foreground data-pressed:font-label',
          'data-pressed:not-data-disabled:hover:text-selected-foreground',
        ],
        // A filter chip that fills solid when on (a gallery's places, a shop's sizes): the chip's size and quiet edge, and
        // pressed it takes --checked as fill, edge and ink, with no sunken surface and no change under the pointer.
        solid: [
          '[--toggle-size:36px] border-border-muted px-3.5 py-0 font-regular text-foreground not-data-disabled:hover:border-border-muted',
          'data-pressed:border-(--checked) data-pressed:bg-(--checked) data-pressed:text-(--checked-foreground)',
          'data-pressed:not-data-disabled:hover:border-(--checked) data-pressed:not-data-disabled:hover:bg-(--checked) data-pressed:not-data-disabled:hover:text-(--checked-foreground)',
          '[--toggle-fill:var(--checked)] [--toggle-shadow:none]',
        ],
        // A tag among a few kinds (board R2v's type of change): a 28px tag on the card's tint in a caption a step up;
        // pressed, it fills with the main button's colours, with no sunken surface.
        tag: [
          'px-2.5 [--toggle-size:28px] rounded-sm bg-accent text-foreground text-[length:calc(var(--text-caption)+1px)] before:hidden',
          'data-pressed:bg-(--primary) data-pressed:text-(--primary-foreground) data-pressed:not-data-disabled:hover:text-(--primary-foreground)',
        ],
        // A phone's filter tab (P16's views): a 30px pill on the accent's fill in a label's type and weight, 6px apart;
        // on, the selection's fill and ink, with no sunken surface.
        filter: [
          'px-3 [--toggle-size:30px] rounded-full bg-accent text-muted-foreground text-label font-label before:hidden',
          'data-pressed:bg-selected data-pressed:text-selected-foreground data-pressed:not-data-disabled:hover:text-selected-foreground',
        ],
        // A tile: the outline's edge on a card-cornered box that stacks its content (a letter over its name). Give it a
        // height; the corner is the design's surface radius, as a pill would cut a word.
        tile: 'flex-col gap-1 rounded-surface border-border px-2 not-data-disabled:hover:border-muted-foreground',
        // A row of a short list to pick from (a block's files): 32px, at the start, the small radius, no edge, caption type
        // at the regular weight; on, the selection's fill and ink.
        row: 'min-w-0 justify-start rounded-(--radius-sm) border-0 px-2 [--toggle-size:32px] text-caption font-regular data-pressed:bg-selected data-pressed:text-selected-foreground',
        // A picture to pick (a mascot's shape): a card-cornered box on the card's fill with a quiet edge, no padding;
        // on, its edge turns to 2px of ink. Give it a height.
        picture: 'min-w-0 p-0 rounded-surface border-border-muted bg-(--card) data-pressed:border-2 data-pressed:border-foreground',
        // A heart to save something, on the page: the ink stays the page's, no sunken surface; on, the heart fills red.
        // The pointer shows the accent tint, on or off.
        favourite: [
          'text-foreground before:hidden not-data-disabled:hover:bg-accent',
          'data-pressed:[&_svg]:fill-(--destructive) data-pressed:[&_svg]:text-(--destructive)',
          heartMotion,
        ],
        // A heart over a photo: a round 36px icon, no edge or fill, a white outline over a dimmed heart that fills red
        // when on, bursting as it does (heartMotion). It grows a little under the pointer and gives when pressed; its focus ring is white against the photo.
        'favourite-over': [
          'size-9 [--toggle-size:36px] min-w-0 p-0 rounded-full text-popover before:hidden [transition:scale_var(--duration)_var(--ease)]',
          '[&_svg]:fill-(--overlay) [&_svg]:stroke-popover [&_svg]:[stroke-width:2] data-pressed:[&_svg]:fill-(--destructive)',
          'not-data-disabled:not-data-pressed:hover:bg-transparent not-data-disabled:hover:text-popover data-pressed:text-popover',
          'not-data-disabled:hover:scale-[1.06] not-data-disabled:active:scale-[1.06] [&:active:not(:hover)]:scale-[0.92]!',
          'focus-visible:outline-2 focus-visible:outline-popover focus-visible:outline-offset-0',
          heartMotion,
        ],
        // A side control that stays muted under the pointer and takes the ink only when on (a lock beside a field).
        quiet: 'not-data-disabled:hover:text-muted-foreground data-pressed:not-data-disabled:hover:text-foreground',
        // A figure to pick (a chart's series): its name over its value, stacked at the start; the value (a <strong>) in
        // body type at a label's weight and the ink.
        stat: 'grid h-auto justify-items-start gap-0.5 py-1.5 text-start [&_strong]:text-foreground [&_strong]:text-body [&_strong]:font-label',
        // A swatch: a round 36px button holding a colour dot; on, it wears a ring set off from the page. A swatch on a
        // popup names that surface in --swatch-surface so the gap reads as the popup's own colour. It is 36px both ways
        // whatever the design's control height (a taller toggle drew the ring as a pill), with no sunken surface inside;
        // on, it fills with the gap's colour, so no hairline shows where the ring meets its edge.
        swatch: 'size-9 [--toggle-size:36px] min-w-0 rounded-full p-0 before:hidden data-pressed:ring-2 data-pressed:ring-foreground data-pressed:ring-offset-2 data-pressed:[--tw-ring-offset-color:var(--swatch-surface,var(--background))] data-pressed:bg-(--swatch-surface,var(--background)) in-[[role=dialog]]:[--swatch-surface:var(--popover)]',
      },
      size: {
        sm: 'px-3.5 [--toggle-size:32px]',
        // A filter's small chip that grows to a thumb's size on a phone: 32px and 13px type, 40px and 14px under 768px.
        'sm-touch': 'px-3.5 [--toggle-size:32px] text-[13px] max-[768px]:[--toggle-size:40px] max-[768px]:text-sm',
        default: '',
        lg: 'px-7 [--toggle-size:48px]',
        icon: 'w-(--toggle-size) p-0',
        // A 24px square icon on the small radius, with a 14px icon, for a control tucked into a field's corner.
        'icon-xs': 'w-(--toggle-size) min-w-(--toggle-size) [--toggle-size:24px] p-0 rounded-(--radius-sm) [&_svg]:size-3.5',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

/** shadcn's `toggleVariants`: the classes, merged so a later class wins (takes `class` or `className`, as a cva does). */
function toggleVariants({ class: extra, className, ...options }: VariantProps<typeof toggleStyles> & { class?: string; className?: string } = {}) {
  return cn(toggleStyles(options), extra, className)
}

function toggleClass({
  variant = 'default',
  size = 'default',
  className,
}: {
  variant?: ToggleVariant
  size?: ToggleSize
  className?: string
} = {}) {
  return cn(toggleStyles({ variant, size }), className)
}

function Toggle({ variant, size, className, onPressedChange, ...props }: ToggleProps) {
  // Set once it changes, so a motion that marks the change (the heart's) doesn't play on the first paint.
  const [changed, setChanged] = useState(false)
  return (
    <TogglePrimitive
      className={toggleClass({ variant, size, className })}
      data-changed={changed ? '' : undefined}
      onPressedChange={(...args: Parameters<NonNullable<ToggleProps['onPressedChange']>>) => {
        setChanged(true)
        onPressedChange?.(...args)
      }}
      {...props}
    />
  )
}

function ToggleIcon({
  className,
  ...props
}: WithClassName<ComponentProps<typeof ToggleIconPrimitive>>) {
  return (
    <ToggleIconPrimitive
      className={cn(
        'inline-grid place-items-center transition-colors duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none [&_svg]:size-4!',
        // As its toggle turns on, the icon springs up from 0.7 (after Keyframery's ToggleIcon).
        'in-data-pressed:animate-[kit-icon-pop_calc(420ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  )
}

export type { ToggleProps, ToggleSize, ToggleVariant }
export { Toggle, ToggleIcon, toggleClass, toggleVariants }
