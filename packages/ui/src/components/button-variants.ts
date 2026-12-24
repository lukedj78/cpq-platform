// Server-safe: the button's classes, for a link or a server component that looks like a button.
import { cn } from '@cpq-platform/ui/lib/cn'
import { cva } from 'class-variance-authority'

type ButtonVariant = 'default' | 'ai' | 'secondary' | 'outline' | 'launcher' | 'outline-brand' | 'ghost' | 'quiet' | 'destructive' | 'destructive-outline' | 'destructive-ghost' | 'brand' | 'brand-soft' | 'success-soft' | 'glow' | 'glow-soft' | 'link' | 'link-ink' | 'link-muted' | 'link-plain' | 'text' | 'row' | 'dock' | 'cancel' | 'nav' | 'nav-quiet' | 'site' | 'site-ink' | 'site-quiet' | 'footer' | 'settings' | 'wordmark' | 'step' | 'bare' | 'subtle' | 'subtle-outline' | 'cell' | 'cell-bar' | 'cell-box' | 'section' | 'section-row'
type ButtonSize = 'field' | 'bar' | 'icon-bar' | 'bar-end' | 'touch' | 'xs' | 'sm' | 'md' | 'default' | 'lg' | 'lg-responsive' | 'cta' | 'wrap' | 'row' | 'icon' | 'icon-sm' | 'icon-xs' | 'icon-lg' | 'icon-reveal' | 'icon-badge' | 'icon-on-phone' | 'inline' | 'brand' | 'tile'
/** `circle`: a round button whatever the design's pill radius is (an icon over a photo, an avatar). */
type ButtonShape = 'default' | 'circle'
/**
 * A CSS effect on top of the variant, all off under reduced motion: `ring` (an
 * outline that grows on hover), `shine` (a sheen that crosses once on hover),
 * `shimmer` (a sheen that crosses in a loop), `bounce` (a springy scale on
 * hover), `heartbeat` (a steady pulse) and `ripple` (a wave from the point
 * pressed; only `Button` sets that point, `buttonClass` alone can't).
 */
type ButtonEffect = 'ring' | 'shine' | 'shimmer' | 'bounce' | 'heartbeat' | 'ripple'

// The `c-button…` names carry no style: they are hooks other stylesheets still target until they move to Tailwind.
const buttonVariants = cva(
  [
    // Exactly the design's control height, like the fields beside it: no vertical padding to add to it.
    // Relative: the pending spinner sits over the label.
    'c-button relative inline-flex items-center justify-center gap-1.5 min-h-(--button-height) px-3.5 py-0',
    'border border-transparent rounded-pill bg-transparent [font-family:inherit] [font-style:inherit] text-foreground',
    'text-label font-control leading-label tracking-[0] whitespace-nowrap no-underline cursor-pointer',
    // Keyframery's button: colours 150ms on the out curve; a press goes to 0.96 in 90ms and springs back in
    // 260ms on the bounce curve. Every time is a base times the motion style's speed.
    '[transition:background-color_var(--motion-time)_var(--ease-out),color_var(--motion-time)_var(--ease-out),border-color_var(--motion-time)_var(--ease-out),scale_var(--press-time)_var(--ease-bounce)] motion-reduce:transition-none',
    '[--motion-time:calc(150ms*var(--motion-speed))] [--press-time:calc(260ms*var(--motion-speed))]',
    'not-data-disabled:not-data-pending:active:scale-[0.96] not-data-disabled:not-data-pending:active:[--press-time:calc(90ms*var(--motion-speed))]',
    // The boards' buttons: a 15px icon beside words on a computer, 16px on a phone; an icon alone is 16px (icon sizes).
    '[&_svg]:size-[15px] max-md:[&_svg]:size-4 [&_svg]:flex-none',
    // aria-disabled (something not built yet, which keeps its «In arrivo» title) reads as off like `disabled`.
    'data-disabled:opacity-40 data-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:cursor-not-allowed',
    // Blocked: it can still be pressed, to say what is missing (a date to pick), but it looks held back.
    'data-blocked:opacity-50 data-blocked:cursor-not-allowed',
    // Pending, after Keyframery's: the label rises out of sight and a spinner takes its place (see Button).
    'data-pending:cursor-progress',
  ],
  {
    variants: {
      variant: {
        // eve's actions (Chiedi a eve, Descrivi a eve): the AI's soft tint, edge and ink, as the boards draw them.
        ai: 'border-ai-border bg-ai-subtle text-ai-ink not-data-disabled:hover:bg-[color-mix(in_srgb,var(--ai-subtle)_70%,var(--ai-border))]',
        default: 'c-button--default bg-(--primary) text-(--primary-foreground) not-data-disabled:hover:bg-[color-mix(in_srgb,var(--primary)_86%,var(--background))]',
        secondary:
          'border-halo bg-popover text-foreground not-data-disabled:hover:bg-[color-mix(in_srgb,var(--popover)_84%,var(--foreground))]',
        outline: [
          'border-input not-data-disabled:hover:bg-foreground not-data-disabled:hover:text-(--background)',
          // A filled badge inside (a cart's count) is the same ink as the filled button: it turns over with it.
          'not-data-disabled:hover:[&_[data-slot=badge][data-variant=solid]]:bg-(--background) not-data-disabled:hover:[&_[data-slot=badge][data-variant=solid]]:text-foreground',
        ],
        // A launcher drawn as a field (search, ⌘K): the field's edge, and under the pointer only the sunken fill, as a
        // ghost's, so it reads as a field rather than turning to the ink like an outline button.
        launcher: 'border-input bg-background text-foreground not-data-disabled:hover:bg-accent',
        // The brand's outline: a 40px pill with the brand edge on the page's own fill, the link's colour and body
        // type (its weight, leading and tracking). It keeps its colours under the pointer: nothing turns over.
        'outline-brand': 'min-h-10 px-3.5 border-(--brand) bg-background text-(--link) font-regular leading-body tracking-[inherit]',
        // The current one of a row of ghost buttons (aria-current="page") takes the active fill.
        ghost:
          'font-regular not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em] aria-[current=page]:bg-active aria-[current=page]:text-active-foreground',
        // A ghost in the muted ink that comes to the full ink under the pointer: a close or a secondary action in a
        // panel's head, quieter than what it closes.
        // A brand or a photo made a button in a header: no edge, the type of its place at the label's weight, the
        // accent's fill under the pointer and while its menu is open. `subtle-outline` adds the line's edge (a row in a menu).
        subtle:
          'border-0 rounded-(--radius-sm) bg-transparent text-foreground font-label text-[length:inherit] leading-[inherit] tracking-[inherit] not-data-disabled:hover:bg-accent data-open:bg-accent',
        'subtle-outline':
          'border-border rounded-(--radius-sm) bg-transparent text-foreground font-label text-[length:inherit] leading-[inherit] tracking-[inherit] not-data-disabled:hover:bg-accent data-open:bg-accent',
        // A cell of a booking box (a picker's trigger): a small label over its value, no frame, the type of its place,
        // the accent's fill under the pointer. `cell-bar`: a cell of a search bar, 64px tall (56px under 860px), lifted
        // out of the bar while its picker is open, rounded by the bar's --cell-radius. `cell-box`: a cell of a card's
        // box, square, its label in small capitals and an empty value in the subtle ink, ringed in the ink while open
        // and in the danger colour when invalid.
        cell: 'grid content-center items-stretch justify-stretch justify-items-stretch gap-0.5 min-w-0 min-h-14 px-4 py-2 border-0 rounded-(--radius-input) bg-transparent text-foreground [font:inherit] tracking-[inherit] text-start whitespace-normal cursor-pointer not-data-disabled:not-data-pending:active:scale-none not-data-disabled:hover:bg-accent focus-visible:outline-2 focus-visible:outline-(--ring) focus-visible:-outline-offset-2',
        'cell-bar':
          'grid content-center items-stretch justify-stretch justify-items-stretch gap-0.5 min-w-0 min-h-14 px-4 py-2 border-0 rounded-(--radius-input) bg-transparent text-foreground [font:inherit] tracking-[inherit] text-start whitespace-normal cursor-pointer not-data-disabled:not-data-pending:active:scale-none not-data-disabled:hover:bg-accent focus-visible:outline-2 focus-visible:outline-(--ring) focus-visible:-outline-offset-2 min-h-16 py-2.5 px-6 rounded-(--cell-radius,999px) data-open:relative data-open:z-1 data-open:outline-none data-open:bg-popover data-open:shadow-popup max-[860px]:min-h-14 max-[860px]:py-2 max-[860px]:px-4',
        'cell-box':
          'grid content-center items-stretch justify-stretch justify-items-stretch gap-0.5 min-w-0 min-h-14 px-4 py-2 border-0 rounded-(--radius-input) bg-transparent text-foreground [font:inherit] tracking-[inherit] text-start whitespace-normal cursor-pointer not-data-disabled:not-data-pending:active:scale-none not-data-disabled:hover:bg-accent focus-visible:outline-2 focus-visible:outline-(--ring) focus-visible:-outline-offset-2 py-2.5 px-3 rounded-none [&>:first-child]:tracking-[0.04em] [&>:first-child]:[text-transform:uppercase] [&>:last-child[data-empty]]:text-(--subtle-foreground) data-open:rounded-surface data-open:bg-popover data-open:shadow-[inset_0_0_0_2px_var(--foreground)] data-invalid:shadow-[inset_0_0_0_2px_var(--destructive)] data-open:data-invalid:shadow-[inset_0_0_0_2px_var(--destructive)]',
        quiet: 'font-regular text-muted-foreground not-data-disabled:hover:text-foreground not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em]',
        // A header's links: muted, the current page (aria-current) in the selection's tint, its icon in the selection's.
        nav: 'font-regular text-muted-foreground not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em] [&[aria-current]]:text-(--selected-foreground) [&[aria-current]]:bg-(--selected) [&[aria-current]_svg]:text-(--selected-icon)',
        // A site's section link in a bar: no edge or padding, 44px tall, 15px words in --section-ink (the muted ink by
        // default), the full ink under the pointer with the underline 8px down; the current one 2px underlined, at the label's weight.
        section: [
          'min-h-11 border-0 p-0 text-[15px] font-regular text-(--section-ink,var(--muted-foreground)) underline-offset-8',
          'not-data-disabled:hover:underline not-data-disabled:hover:text-foreground not-data-disabled:hover:underline-offset-8',
          'aria-[current=page]:bg-active aria-[current=page]:font-label aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:decoration-2',
        ],
        // The same link as a row of a full-screen menu: 60px, square, a hairline under it, the small heading's size at the
        // label's weight, drawn tight; the current one at the heading's weight.
        'section-row': [
          'min-h-[60px] justify-start rounded-none border-0 border-b border-border-muted p-0 text-(length:--text-heading-sm) font-label tracking-[-0.02em]',
          'not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em]',
          'aria-[current=page]:bg-active aria-[current=page]:text-active-foreground aria-[current=page]:font-(--font-weight-heading)',
        ],
        // A header's links with no fill: muted at body size, the current page in the full ink.
        // A section in a page's own side list (board C2's settings): the sidebar item's look, full width, 34px, a
        // 16px icon, the current one (aria-current) on the sidebar's active fill at the label's weight.
        settings:
          'w-full justify-start gap-2.5 min-h-8.5 px-2.5 rounded-lg text-sm font-regular text-ink-soft [&_svg]:size-4! not-data-disabled:hover:bg-accent aria-[current=page]:bg-(--sidebar-active) aria-[current=page]:text-foreground aria-[current=page]:font-label aria-disabled:cursor-not-allowed',
        'nav-quiet':
          'font-regular text-muted-foreground text-body not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em] [&[aria-current]]:text-foreground',
        // The public site's links (boards A1–A10): words alone, the full ink under the pointer; `site` in the bar at body
        // size, the current page in the ink at the label's weight; `footer` in the footer's columns at the label's size.
        site: 'min-h-0 p-0 border-0 rounded-none text-body font-regular leading-body text-ink-quiet not-data-disabled:hover:text-foreground not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em] aria-[current=page]:font-label aria-[current=page]:text-foreground',
        'site-ink': 'min-h-0 p-0 border-0 rounded-none text-body font-regular leading-body text-foreground not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em]',
        footer: 'min-h-0 p-0 border-0 rounded-none text-label font-regular leading-body text-ink-quiet not-data-disabled:hover:text-foreground not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em] aria-[current=location]:text-foreground',
        // A site's name beside its mark, going home: the heading's weight at subheading size, a little room around it.
        wordmark:
          'gap-2.5 min-h-0 px-1.5 py-1 text-subheading font-(--font-weight-heading) tracking-[-0.01em] not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em]',
        // A dialog footer's way out (Cancel): plain beside the action on a computer; on a phone, where the dialog is a
        // sheet and the two buttons share its foot, outlined like the action's partner.
        // The cookie notice's second button (A11): words alone, outlined on a phone.
        'site-quiet': 'not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em] max-md:border-input max-md:not-data-disabled:hover:no-underline',
        cancel: 'font-regular not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em] max-md:border-foreground max-md:not-data-disabled:hover:no-underline',
        destructive: 'bg-(--destructive) text-(--destructive-foreground) not-data-disabled:hover:bg-[color-mix(in_srgb,var(--destructive)_85%,var(--foreground))]',
        // A destructive action beside others, that must not be the loudest thing on the page (stop all agents).
        'destructive-outline':
          'border-(--destructive) text-(--destructive) font-regular not-data-disabled:hover:bg-(--destructive-soft)',
        // The brand's fill: the accent as the main action, where the main button is the ink.
        // A destructive action as words (delete, in a dialog's foot): the destructive ink, its soft fill under the pointer.
        'destructive-ghost':
          'font-regular text-(--destructive) not-data-disabled:hover:bg-(--destructive-soft) not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em]',
        brand: 'bg-(--brand) text-(--brand-foreground) not-data-disabled:hover:bg-[color-mix(in_srgb,var(--brand)_86%,var(--background))]',
        // Soft fills: a tint of the tone with the tone's text on it, a deeper tint under the pointer. For a status action
        // beside others (approve, keep) that should not shout.
        'brand-soft':
          'bg-(--brand-soft) text-(--brand) not-data-disabled:hover:bg-[color-mix(in_srgb,var(--brand)_22%,var(--brand-soft))]',
        'success-soft':
          'bg-(--success-soft) text-(--success) not-data-disabled:hover:bg-[color-mix(in_srgb,var(--success)_22%,var(--success-soft))]',
        // The glow surface (the one expressive colour) as a fill, and as a soft tint (its text stays the page's ink).
        glow: 'bg-(--glow) text-(--glow-foreground) not-data-disabled:hover:bg-[color-mix(in_srgb,var(--glow)_86%,var(--background))]',
        'glow-soft':
          'bg-[color-mix(in_srgb,var(--glow)_30%,var(--background))] text-foreground not-data-disabled:hover:bg-[color-mix(in_srgb,var(--glow)_50%,var(--background))]',
        // A raised outline for a button docked to a corner of the screen: it fills with the ink on hover; a dot and a
        // count inside it turn over with it (they read `group-hover/dock`).
        dock: 'group/dock border-halo bg-popover font-regular shadow-popup not-data-disabled:hover:border-foreground not-data-disabled:hover:bg-foreground not-data-disabled:hover:text-background',
        // A row of a list of choices: square-cornered, text at the start, body weight and able to wrap; the current
        // one (aria-current="true") takes the selection's tint.
        row: 'justify-start gap-2.5 px-4 rounded-none text-start font-regular whitespace-normal aria-[current=true]:bg-selected aria-[current=true]:text-selected-foreground not-data-disabled:hover:underline not-data-disabled:hover:underline-offset-[0.25em]',
        // The boards' link: the link colour, no underline until the pointer is over it.
        link: [
          'min-h-0 p-0 border-0 rounded-none text-(--link) text-[length:inherit] font-regular not-data-disabled:not-data-pending:active:scale-none',
          'underline-offset-[0.25em] not-data-disabled:hover:underline',
        ],
        // The link in the text's ink, beside a line of body copy (send another, show all).
        'link-ink': [
          'min-h-0 p-0 border-0 rounded-none text-foreground font-regular not-data-disabled:not-data-pending:active:scale-none',
          'underline underline-offset-[0.25em] decoration-[color-mix(in_srgb,var(--link)_45%,transparent)] not-data-disabled:hover:decoration-current',
        ],
        // The link in the muted ink, coming to the full ink under the pointer: a secondary way out (clear the filters).
        'link-muted': [
          'min-h-0 p-0 border-0 rounded-none text-muted-foreground font-regular not-data-disabled:hover:text-foreground not-data-disabled:not-data-pending:active:scale-none',
          'underline underline-offset-[0.25em] decoration-[color-mix(in_srgb,var(--link)_45%,transparent)] not-data-disabled:hover:decoration-current',
        ],
        // An action written as underlined words in the surrounding ink (change the search, edit a step, see the offer).
        text: 'px-0 text-inherit font-regular underline underline-offset-[0.25em] decoration-current',
        // A step over a picture (previous, next): a round card-coloured disc with a quiet edge that firms under the pointer.
        step: 'rounded-full border-border-muted bg-(--card) text-foreground font-regular not-data-disabled:hover:border-border [&_svg]:size-5',
        // No look of its own: a pressable area drawn entirely by what it holds (a photo, a price pin, a whole card's
        // name). The label is display: contents, so the content is the button's own layout child.
        // Its focus ring is drawn inside, so a parent that clips (a photo grid's corners) can't hide it.
        bare: 'min-h-0 p-0 border-0 rounded-none bg-transparent text-inherit [font:inherit] text-start whitespace-normal not-data-disabled:not-data-pending:active:scale-none [&>[data-slot=button-label]]:contents focus-visible:-outline-offset-4',
        // A link that acts in place (show more, edit): the link's colour in a label's weight, body size, no underline
        // and no edge, with a touch target's height (44px) and a little room each side. It doesn't give under a press.
        'link-plain':
          'min-h-11 px-2 border-0 rounded-none text-(--link) text-body font-label leading-body tracking-[inherit] not-data-disabled:not-data-pending:active:scale-none',
      },
      // The sizes are the design's: --control-height-xs, -sm, -lg (themes/contract.md). The kit's designs set them a step
      // under or over --control-height (Paper's 36px gives 24, 32 and 48); a design may set its own (Fluently's lg is 56px).
      size: {
        xs: 'gap-1.5 min-h-(--control-height-xs) px-2.5 py-[3px] text-caption [&_svg]:size-3.5',
        // A link in a line of small text (a document beside who decided it): no height or padding of its own.
        inline: 'gap-1 min-h-0 p-0 text-caption text-start whitespace-normal [&_svg]:size-3.5',
        sm: 'min-h-(--control-height-sm) px-3.5',
        default: '',
        // The default height with 16px at the sides: a row of three actions beside a page's title, as People's boards draw them.
        md: 'px-4',
        // A brand's button (subtle): 8px before its mark, 12px after its name, 10px between them.
        brand: 'gap-2.5 ps-(--space-8) pe-3',
        // A taller row at the start (subtle-outline in a menu): 48px, 12px at the sides.
        tile: 'min-h-12 gap-2.5 px-3 justify-start text-start',
        // A launcher drawn as a field (search, ⌘K): a field's height, sides and gap, the words at the body weight.
        field: 'min-h-(--control-height) gap-2 px-2.5 font-regular',
        // The phone's bottom bar: 46px buttons sharing its width.
        bar: 'min-h-11.5 flex-1 px-4',
        // An icon beside them in that bar (the PDF of a sent quote, G4 Sp): a 46px square.
        'icon-bar': 'c-button--size-icon size-11.5 p-0 flex-none aspect-square [&_svg]:size-4',
        // The same bar with the price in it (board G27): one 46px button at its end, 24px at the sides.
        'bar-end': 'min-h-11.5 flex-none px-6',
        // A 44px square: a touch target in the phone's app bar.
        touch: 'c-button--size-icon size-11 p-0 flex-none aspect-square [&_svg]:size-5',
        lg: 'min-h-(--control-height-lg) px-7',
        // lg on a computer; on a phone, where it shares a bar, the default's 16px sides.
        'lg-responsive': 'min-h-(--control-height-lg) px-7 max-md:px-4',
        // A section's call to action (subscribe, send, load more): 18px at the sides and 15px type.
        cta: 'px-4.5 text-[15px]',
        // A list row's room (with variant row): 14px at the sides, 8px above and below for two lines that grow.
        row: 'px-3.5 py-2',
        // A suggestion that can run over lines (an example to send): grows with its text, 8px above and below.
        wrap: 'h-auto py-2 whitespace-normal text-start',
        // An icon button is a square whatever row it sits in: a fixed height, not only a minimum.
        icon: 'c-button--size-icon size-(--button-height) p-0 flex-none aspect-square [&_svg]:size-4',
        'icon-sm': 'c-button--size-icon-sm size-(--control-height-sm) min-h-(--control-height-sm) p-0 flex-none aspect-square [&_svg]:size-4',
        'icon-xs': 'c-button--size-icon-xs size-(--control-height-xs) min-h-(--control-height-xs) p-0 flex-none aspect-square [&_svg]:size-3.5',
        // As tall as lg, as shadcn's icon-lg is as tall as its lg.
        'icon-lg': 'c-button--size-icon-lg size-(--control-height-lg) min-h-(--control-height-lg) p-0 flex-none aspect-square [&_svg]:size-5',
        // The default on a computer; on a phone a round icon at the control height (its words hidden by the caller).
        'icon-on-phone': 'max-md:w-(--control-height) max-md:p-0 max-md:rounded-full',
        // A remove button at a badge's end: a 16px disc in the badge's own ink and type, tinted under the pointer.
        'icon-badge': 'size-4 min-h-4 p-0 flex-none aspect-square rounded-full text-inherit text-caption not-data-disabled:hover:bg-accent [&_svg]:size-[1em]',
        // An icon that opens to its word (a reaction): 11px at the sides, so the icon alone sits near square.
        'icon-reveal': 'px-2.75',
      },
      shape: {
        default: '',
        circle: 'rounded-full',
      },
      raised: {
        true: 'shadow-popup',
        false: '',
      },
    },
    // Raised over content, an outline takes the popover's fill so what is under it doesn't show through.
    compoundVariants: [{ variant: 'outline', raised: true, class: 'bg-popover' }],
    defaultVariants: { variant: 'default', size: 'default', shape: 'default', raised: false },
  },
)

// The effects, on top of a variant. The sheens and the ripple are drawn in the button's own text colour, so they
// show on any fill and in any design. Under reduced motion they stay still: the ring shows without growing, the
// rest are off. Their keyframes (kit-button-*) are in app/globals.css.
const sheen =
  "relative overflow-hidden isolate before:content-[''] before:absolute before:inset-0 before:-z-1 before:pointer-events-none before:[translate:-100%_0] before:bg-[linear-gradient(110deg,transparent_35%,color-mix(in_srgb,currentColor_22%,transparent)_50%,transparent_65%)] motion-reduce:before:hidden"
const effects: Record<ButtonEffect, string> = {
  ring: [
    'outline-2 outline-solid outline-transparent outline-offset-0',
    '[transition:background-color_var(--motion-time)_var(--ease-out),color_var(--motion-time)_var(--ease-out),border-color_var(--motion-time)_var(--ease-out),outline-color_var(--motion-time)_var(--ease-out),outline-offset_var(--motion-time)_var(--ease-out),scale_var(--press-time)_var(--ease-bounce)]',
    'not-data-disabled:hover:outline-(--ring) not-data-disabled:hover:outline-offset-[3px] not-data-disabled:focus-visible:outline-(--ring) not-data-disabled:focus-visible:outline-offset-[3px]',
  ].join(' '),
  shine: cn(
    sheen,
    'before:[transition:translate_calc(640ms*var(--motion-speed))_var(--ease-out)] not-data-disabled:hover:before:[translate:100%_0]',
  ),
  shimmer: cn(sheen, 'before:animate-[kit-button-shimmer_calc(2400ms*var(--motion-speed))_linear_infinite]'),
  bounce:
    'not-data-disabled:not-data-pending:hover:animate-[kit-button-bounce_calc(640ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:animate-none!',
  heartbeat:
    'not-data-disabled:not-data-pending:animate-[kit-button-heartbeat_calc(1440ms*var(--motion-speed))_var(--ease-out)_infinite] motion-reduce:animate-none!',
  ripple: [
    "relative overflow-hidden isolate after:content-[''] after:absolute after:top-(--ripple-y,50%) after:left-(--ripple-x,50%) after:-z-1 after:w-[240%] after:aspect-square after:rounded-full",
    'after:bg-[color-mix(in_srgb,currentColor_28%,transparent)] after:[translate:-50%_-50%] after:scale-0 after:opacity-0 after:pointer-events-none',
    'data-rippling:after:animate-[kit-button-ripple_calc(640ms*var(--motion-speed))_var(--ease-out)] motion-reduce:after:hidden',
  ].join(' '),
}

function buttonClass({
  variant = 'default',
  size = 'default',
  effect,
  shape = 'default',
  raised = false,
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  effect?: ButtonEffect
  shape?: ButtonShape
  raised?: boolean
  className?: string
} = {}) {
  return cn(buttonVariants({ variant, size, shape, raised }), effect && effects[effect], className)
}


export type { ButtonEffect, ButtonShape, ButtonSize, ButtonVariant }
export { buttonClass, buttonVariants }
