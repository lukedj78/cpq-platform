import { Button, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { Icon } from '@cpq-platform/ui/components/icon'
import { dialogOverlay, dialogSurfaceMotion, popupHighlight, popupRowAnchor, sheetGrip, sheetPresentation } from '@cpq-platform/ui/components/popup'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  CommandEmpty as CommandEmptyPrimitive,
  CommandGroupLabel as CommandGroupLabelPrimitive,
  CommandGroup as CommandGroupPrimitive,
  CommandInput as CommandInputPrimitive,
  CommandItemIcon as CommandItemIconPrimitive,
  CommandItem as CommandItemPrimitive,
  CommandList as CommandListPrimitive,
  Command as CommandPrimitive,
  CommandSeparator as CommandSeparatorPrimitive,
  CommandShortcut as CommandShortcutPrimitive,
} from '@ui-sdk/react/command'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogShortcut,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import { Children, type ComponentProps, isValidElement, type ReactNode } from 'react'

// Tailwind trial (23/11). The `c-command…` names stay as hooks (the header block restyles the shortcut by them);

// Keyframery's command: a row or a group's label comes in sliding 24px from the side out of a 6px blur, 460ms
// on the glide curve, 32ms after the one before; as the list opens and as a search brings rows back.
const rowEntry =
  'transition-[opacity,translate,filter] duration-[calc(460ms*var(--motion-speed))] ease-glide [transition-delay:calc((min(sibling-index(),10)-1)*32ms*var(--motion-speed))] starting:translate-x-6 starting:opacity-0 starting:blur-[6px] motion-reduce:transition-none!'

type Styled<P> = P extends unknown
  ? Omit<P, 'className'> & { className?: string }
  : never

/** `surface="popover"`: in a popup's fill and shadow, as an open palette sits over a page. */
function Command({
  surface,
  className,
  ...props
}: Styled<ComponentProps<typeof CommandPrimitive>> & { surface?: 'popover' }) {
  return (
    <CommandPrimitive
      className={cn(
        'c-command flex w-[min(100%,560px)] flex-col overflow-hidden rounded-surface border border-halo bg-(--card) text-sm text-foreground',
        surface === 'popover' && 'bg-popover shadow-popup',
        'has-[.c-command-input:focus-visible]:outline-2 has-[.c-command-input:focus-visible]:outline-offset-2 has-[.c-command-input:focus-visible]:outline-(--ring)',
        className,
      )}
      {...props}
    />
  )
}

/** `end`: what closes the field's row (the key that shuts the palette). */
function CommandInput({
  className,
  end,
  ...props
}: Styled<ComponentProps<typeof CommandInputPrimitive>> & { end?: ReactNode }) {
  return (
    <div
      data-slot="command-input-wrapper"
      className={cn(
        'flex items-center gap-3 border-b border-border-muted px-4 text-muted-foreground',
        // The magnifier takes the icon colour while the field has focus, in 150ms.
        '[&>svg]:size-[18px]! [&>svg]:flex-none [&>svg]:transition-colors [&>svg]:duration-[calc(150ms*var(--motion-speed))] [&>svg]:ease-out motion-reduce:[&>svg]:transition-none',
        'has-[.c-command-input:focus-visible]:[&>svg]:text-(--icon)',
      )}
    >
      <Icon name="search" />
      <CommandInputPrimitive
        aria-label={props.placeholder || 'Search'}
        className={cn(
          'c-command-input min-h-[52px] min-w-0 flex-1 border-0 bg-transparent p-0 text-foreground outline-none',
          '[font-family:inherit] [font-style:inherit] [font-weight:inherit] [line-height:inherit] text-body placeholder:text-(--subtle-foreground) placeholder:opacity-100',
          className,
        )}
        {...props}
      />
      {end}
    </div>
  )
}

/** Under the list: the keys that move in it, 14px apart, under a rule. */
function CommandFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="command-footer"
      className={cn('flex flex-none items-center gap-3.5 border-t border-border px-3.5 py-2 text-caption text-muted-foreground', className)}
      {...props}
    />
  )
}

function CommandList({
  className,
  ...props
}: Styled<ComponentProps<typeof CommandListPrimitive>>) {
  return (
    <CommandListPrimitive
      className={cn(
        // One highlight glides from row to row (the kit's popup highlight, anchored to the highlighted row).
        'relative max-h-80 scroll-py-2 overflow-y-auto p-2',
        popupHighlight,
        className,
      )}
      {...props}
    />
  )
}

function CommandEmpty({
  className,
  ...props
}: Styled<ComponentProps<typeof CommandEmptyPrimitive>>) {
  return (
    <CommandEmptyPrimitive className={cn('p-6 text-center text-muted-foreground empty:hidden', className)} {...props} />
  )
}

/** `heading`, as in shadcn, puts a CommandGroupLabel first; or compose one yourself. */
function CommandGroup({
  className,
  heading,
  children,
  ...props
}: Omit<Styled<ComponentProps<typeof CommandGroupPrimitive>>, 'children'> & { children?: ReactNode; heading?: ReactNode }) {
  return (
    // A group after another group or a separator keeps 4px from it.
    <CommandGroupPrimitive className={cn('c-command-group [:is(.c-command-group,.c-command-separator)+&]:mt-1', className)} {...props}>
      {heading && <CommandGroupLabel>{heading}</CommandGroupLabel>}
      {children}
    </CommandGroupPrimitive>
  )
}

function CommandGroupLabel({
  className,
  ...props
}: Styled<ComponentProps<typeof CommandGroupLabelPrimitive>>) {
  return (
    <CommandGroupLabelPrimitive
      className={cn(
        'px-2.5 pt-2 pb-1 text-caption font-label leading-label text-muted-foreground [letter-spacing:var(--tracking-label)] [text-transform:var(--label-transform)]',
        rowEntry,
        className,
      )}
      {...props}
    />
  )
}

type CommandItemChildren = ComponentProps<typeof CommandItemPrimitive>['children']

// shadcn's check at the row's end, on a row with `data-checked="true"` and no shortcut. Unlike shadcn's it takes no room
// until then, so a count or a note at the row's end stays at the end.
const itemCheck = (
  <span
    data-slot="command-item-indicator"
    className="ms-auto hidden flex-none [[data-checked=true]:not(:has([data-slot=command-shortcut]))>&]:flex"
  >
    <Icon name="check" />
  </span>
)

function withCheck(children: CommandItemChildren): CommandItemChildren {
  if (typeof children === 'function') {
    return (state) => (
      <>
        {children(state)}
        {itemCheck}
      </>
    )
  }
  return (
    <>
      {children}
      {itemCheck}
    </>
  )
}

function CommandItem({
  className,
  children,
  ...props
}: Styled<ComponentProps<typeof CommandItemPrimitive>>) {
  return (
    <CommandItemPrimitive
      className={cn(
        'group/item flex min-h-(--item-height,34px) cursor-pointer items-center gap-2 p-[var(--item-padding,6px_10px)]',
        // The letters a search matched: underlined in the accent, a touch heavier.
        '[&_mark]:bg-transparent [&_mark]:text-inherit [&_mark]:font-label [&_mark]:underline [&_mark]:decoration-(--brand) [&_mark]:underline-offset-[0.2em]',
        'rounded-[var(--radius-sm)] leading-label outline-none select-none data-disabled:opacity-40 data-pending:cursor-progress data-pending:opacity-60',
        popupRowAnchor,
        rowEntry,
        className,
      )}
      {...props}
    >
      {withCheck(children)}
    </CommandItemPrimitive>
  )
}

function CommandItemIcon({
  className,
  ...props
}: Styled<ComponentProps<typeof CommandItemIconPrimitive>>) {
  return (
    <CommandItemIconPrimitive
      className={cn(
        // On a highlighted row the icon takes the row's text colour, so it never vanishes into the highlight.
        'inline-flex flex-none text-muted-foreground group-data-highlighted/item:text-current [&_svg]:size-[18px]!',
        'transition-colors duration-[calc(100ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  )
}

function CommandShortcut({
  className,
  ...props
}: Styled<ComponentProps<typeof CommandShortcutPrimitive>>) {
  return (
    <CommandShortcutPrimitive
      className={cn(
        'ms-auto text-caption tracking-[0.04em] text-muted-foreground',
        'group-data-highlighted/item:text-[color-mix(in_srgb,var(--highlight-foreground)_62%,transparent)]',
        className,
      )}
      {...props}
    />
  )
}

function CommandSeparator({
  className,
  ...props
}: Styled<ComponentProps<typeof CommandSeparatorPrimitive>>) {
  return (
    <CommandSeparatorPrimitive
      className={cn('c-command-separator -mx-2 my-1.5 h-px bg-border-muted', className)}
      {...props}
    />
  )
}

/** Whether `children` holds a CommandDialogContent among the elements written there. */
function hasContent(children: ReactNode): boolean {
  return Children.toArray(children).some(
    (child) =>
      isValidElement<{ children?: ReactNode }>(child) &&
      (child.type === CommandDialogContent || hasContent(child.props.children)),
  )
}

type CommandDialogProps = Omit<ComponentProps<typeof Dialog>, 'children'> & {
  children?: ReactNode
  /** The palette's name, for screen readers: shadcn's prop, used when the dialog draws its own content. */
  title?: string
  /** A line under the name, for screen readers. */
  description?: string
  /** The content's class, when the dialog draws its own content. */
  className?: string
  showCloseButton?: boolean
}

/**
 * The command palette's dialog. Written as shadcn's, `<CommandDialog open title="…"><Command>…</Command></CommandDialog>`,
 * it draws its own content around the Command (a `CommandDialogTrigger` among the children stays outside it); with a
 * `CommandDialogContent` inside, that is the content.
 */
function CommandDialog({
  title = 'Command Palette',
  description = 'Search for a command to run...',
  className,
  showCloseButton = false,
  children,
  ...props
}: CommandDialogProps) {
  if (hasContent(children)) return <Dialog {...props}>{children}</Dialog>
  const all = Children.toArray(children)
  const isTrigger = (child: ReactNode) => isValidElement(child) && child.type === CommandDialogTrigger
  return (
    <Dialog {...props}>
      {all.filter(isTrigger)}
      <CommandDialogContent title={title} description={description} className={className} showCloseButton={showCloseButton}>
        {all.filter((child) => !isTrigger(child))}
      </CommandDialogContent>
    </Dialog>
  )
}

// appearance="field": the trigger reads as a search field, not a button: its words start at its edge in the quiet
// colour, and on hover it tints as an input does, where the outline button inverts. Its shortcut sits in a key's box.
const fieldTrigger =
  'justify-start gap-2.5 ps-3.5 pe-2 font-regular text-muted-foreground not-data-disabled:hover:bg-accent not-data-disabled:hover:text-foreground [&_.c-command-kbd]:rounded-(--radius-sm) [&_.c-command-kbd]:border [&_.c-command-kbd]:border-border-muted [&_.c-command-kbd]:px-1.5 [&_.c-command-kbd]:py-0.5 [&_.c-command-kbd]:opacity-100'
// phone="icon": on a phone only its icon shows, in a 44px round target; its words stay for a screen reader and an agent.
const phoneIconTrigger =
  'max-md:size-11 max-md:min-h-11 max-md:justify-center max-md:rounded-full max-md:border-transparent max-md:p-0 max-md:text-foreground max-md:[&_svg]:size-[18px] max-md:[&_.c-command-kbd]:hidden'

function CommandDialogTrigger({
  className,
  children,
  shortcut,
  variant = 'outline',
  appearance = 'button',
  phone,
  ...props
}: Styled<Omit<ComponentProps<typeof DialogTrigger>, 'children'>> & {
  children?: ReactNode
  variant?: ButtonVariant
  /** `field`: a search field's look (see `fieldTrigger`). */
  appearance?: 'button' | 'field'
  /** `icon`: only the icon on a phone (see `phoneIconTrigger`). */
  phone?: 'icon'
}) {
  return (
    <DialogTrigger
      className={buttonClass({ variant, className: cn(appearance === 'field' && fieldTrigger, phone === 'icon' && phoneIconTrigger, className) })}
      shortcut={shortcut}
      {...props}
    >
      {children}
      {shortcut && <DialogShortcut className="c-command-kbd border-s border-current ps-2 text-caption tracking-[0.04em] opacity-75" />}
    </DialogTrigger>
  )
}

function CommandDialogContent({
  className,
  title = 'Command Palette',
  description,
  showCloseButton = false,
  size = 'default',
  children,
  ...props
}: Styled<Omit<ComponentProps<typeof DialogContent>, 'title' | 'children'>> & {
  /** The palette's name, for screen readers. */
  title?: string
  description?: string
  /** A Close button at the box's top end, as shadcn's. */
  showCloseButton?: boolean
  /** `tall`: from 120px under the top to the window's bottom, whatever it finds (board C23), so the box never jumps as one types; its field shows the focus by its caret alone. */
  size?: 'default' | 'tall'
  children?: ReactNode
}) {
  return (
    <>
      <DialogBackdrop className={cn('z-50', dialogOverlay, size === 'tall' && 'bg-overlay/75')} />
      <DialogContent
        className={cn(
          // Transparent: the Command inside is the box. It moves like a dialog's surface (not its parts: the
          // rows have their own entry).
          'fixed inset-x-0 top-[12vh] bottom-auto z-51 mx-auto w-[min(640px,calc(100vw_-_2*var(--space-16)))] max-w-none border-0 bg-transparent p-0 text-foreground backdrop:bg-transparent',
          '[&_.c-command]:w-full [&_.c-command]:bg-popover [&_.c-command]:shadow-popup',
          dialogSurfaceMotion,
          // On a phone, with presentation="auto" on the CommandDialog: a sheet from the bottom with the Drawer's grip,
          // the Command its body (no frame of its own) on the sheet's ground.
          size === 'tall' && 'top-30 h-[calc(100svh-120px)] max-h-none [&_.c-command]:h-full [&_[role=listbox]]:max-h-none [&_.c-command]:outline-none! [&_.c-command]:[--highlight:var(--primary-wash)] [&_.c-command]:[--item-height:37px] [&_[data-slot=command-input-wrapper]]:h-[49px] [&_[data-slot=command-input-wrapper]]:gap-2.5 [&_[data-slot=command-input-wrapper]]:border-border [&_[data-slot=command-input-wrapper]]:px-3.5 [&_.c-command-input]:min-h-0',
          sheetPresentation,
          'data-[presentation=sheet]:top-auto data-[presentation=sheet]:bg-popover data-[presentation=sheet]:px-0 data-[presentation=sheet]:pb-0',
          'data-[presentation=sheet]:[&_.c-command]:rounded-none data-[presentation=sheet]:[&_.c-command]:border-0 data-[presentation=sheet]:[&_.c-command]:shadow-none',
          className,
        )}
        {...props}
      >
        <div data-slot="dialog-grip" aria-hidden="true" className={sheetGrip} />
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {description && (
          <DialogDescription className="sr-only">
            {description}
          </DialogDescription>
        )}
        {children}
        {showCloseButton && (
          <DialogClose
            aria-label="Close"
            render={<Button variant="ghost" size="icon-sm" className="absolute top-(--space-8) end-(--space-8) text-muted-foreground" />}
          >
            <Icon name="x" />
          </DialogClose>
        )}
      </DialogContent>
    </>
  )
}

export {
  Command,
  CommandDialog,
  CommandDialogContent,
  CommandDialogTrigger,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
  CommandSeparator,
  CommandShortcut,
}
