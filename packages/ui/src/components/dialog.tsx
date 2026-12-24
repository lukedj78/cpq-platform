'use client'

import { Button, type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { Icon } from '@cpq-platform/ui/components/icon'
import { dialogMotion, dialogOverlay, dockBottom, dockSheet, sheetGrip, sheetPresentation } from '@cpq-platform/ui/components/popup'
import { cn } from '@cpq-platform/ui/lib/cn'
// After shadcn's ui-sdk base (registry/bases/ui-sdk/ui/dialog.tsx): its parts, props and defaults, with the kit's
// classes where shadcn has its cn-* placeholders. Kit additions: DialogTrigger's variant and size, DialogContent's
// closeLabel (the close button's name, in the page's language), padding, dock and gap, DialogFooter's ruled, and CloseIcon.
import {
  Dialog,
  DialogBackdrop as DialogBackdropPrimitive,
  DialogClose as DialogClosePrimitive,
  DialogContent as DialogContentPrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  DialogTitle as DialogTitlePrimitive,
  DialogTrigger as DialogTriggerPrimitive,
} from '@ui-sdk/react/dialog'
import type { ComponentProps, ReactNode } from 'react'

// Names like c-dialog-x and c-dialog-header carry no style: they are hooks blocks restyle the dialog by. Its fields
// are the kit's own, as on any page.

type Styled<P> = Omit<P, 'className'> & { className?: string }

function CloseIcon() {
  return <Icon name="x" />
}

/** The trigger. With a `variant` it is drawn as a button (as DropdownMenuTrigger is): one agent entry, no Button inside. */
function DialogTrigger({
  className,
  variant,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof DialogTriggerPrimitive>> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <DialogTriggerPrimitive className={cn(variant && buttonClass({ variant, size }), className)} {...props} />
}

function DialogOverlay({
  className,
  ...props
}: Styled<ComponentProps<typeof DialogBackdropPrimitive>>) {
  return (
    <DialogBackdropPrimitive
      className={cn(dialogOverlay, className)}
      {...props}
    />
  )
}

type DialogContentProps = Omit<
  Styled<ComponentProps<typeof DialogContentPrimitive>>,
  'children'
> & {
  children?: ReactNode
  showCloseButton?: boolean
  closeLabel?: string
  /**
   * `none` is a flush dialog: no padding and no gap, for a header, a scrolling body and a footer that each take the
   * full width (DialogHeader and DialogFooter pad themselves then; the body pads itself).
   */
  padding?: 'default' | 'none' | 'compact'
  /**
   * On a phone (under 640px): `bottom` docks the dialog to the screen's foot, the full width, its lower corners
   * square, 24px short of the top at most; `sheet` does the same drawn as a sheet: no side or bottom edge, a grip
   * on top, 12px above, 20px across and 28px under, fields 44px tall for a thumb and the close button lowered to
   * the grip's line; `screen` fills the screen, no edge or corners. Unlike presentation="sheet" it stays a dialog:
   * the same motion and backdrop.
   */
  dock?: 'none' | 'bottom' | 'sheet' | 'screen'
  /**
   * `screen`: the whole viewport at any width, no edge, corners or shadow, on the card's fill (a photo gallery).
   * `form`: a dialog of fields (DESIGN.md dialog-form): 560px, 24px round it, 16px between its parts, an 18px title
   * beside its DialogMedia, the close button on the title's line.
   * `wide`: `form` at 900px, for a choice beside its fields (board D21).
   * `form-narrow`: `form` at 520px, for a few short fields (board D28).
   * `form-pair`: `form` at 640px, fields two by two (board G17).
   * `notice`: `form` at 460px, a question over the page (board Z9), centred on a phone too, its picture over its title.
   */
  size?: 'default' | 'screen' | 'form' | 'wide' | 'form-narrow' | 'form-pair' | 'notice' | 'keys'
  /** `over-media`: a 44px close button with a 20px icon in the ink, for a dialog whose top is a picture; on a phone it takes the card's fill, round. */
  close?: 'default' | 'over-media'
  /** The gap between its parts: `sm` 12px, `md` 20px (18px as a docked sheet). The default is the padding's. */
  gap?: 'default' | 'sm' | 'md'
}


function DialogContent({
  className,
  children,
  showCloseButton = true,
  closeLabel = 'Close',
  padding = 'default',
  dock = 'none',
  gap = 'default',
  size = 'default',
  close = 'default',
  ...props
}: DialogContentProps) {
  return (
    <>
      <DialogOverlay />
      <DialogContentPrimitive
        data-padding={padding}
        data-size={size}
        data-dock={dock === 'none' ? undefined : dock}
        className={cn(
          'fixed inset-0 m-auto grid h-fit max-h-[calc(100dvh-2*var(--space-16))] w-[min(520px,calc(100%-2*var(--space-16)))]',
          padding === 'none' ? 'gap-0 p-0' : padding === 'compact' ? 'gap-6 pt-7 px-6 pb-6' : 'gap-6 p-8 max-[480px]:p-6',
          gap === 'sm' && 'gap-3',
          gap === 'md' && cn('gap-5', dock === 'sheet' && 'max-sm:gap-4.5'),
          // text-start: drawn where it is placed, it would otherwise take that place's alignment.
          'overflow-y-auto outline-none rounded-surface border border-halo bg-popover text-start text-body text-foreground shadow-popup',
          // Room beside the title for the close button (32px and a gap).
          padding !== 'none' && 'has-[>.c-dialog-x]:[&>.c-dialog-header]:pe-10',
          // The kit's dialog motion (popup.ts), after Keyframery's.
          dialogMotion,
          // On a phone, with presentation="auto" (or "sheet"), a sheet from the bottom with the Drawer's grip.
          sheetPresentation,
          // A flush dialog's parts pad themselves, 16px from a phone's edges once it is a sheet.
          padding === 'none' && 'data-[presentation=sheet]:px-0',
          (dock === 'bottom' || dock === 'sheet') && dockBottom,
          dock === 'sheet' && dockSheet,
          dock === 'screen' && 'max-sm:m-0 max-sm:w-full max-sm:h-dvh max-sm:max-h-none max-sm:rounded-none max-sm:border-0',
          size === 'screen' && 'inset-0 m-0 h-full max-h-none w-full max-w-none rounded-none border-0 bg-(--card) shadow-none',
          (size === 'form' || size === 'wide' || size === 'form-narrow' || size === 'form-pair' || size === 'notice' || size === 'keys') &&
            'group/dialog-form w-[min(560px,calc(100%-2*var(--space-16)))] gap-4 p-6 [&>.c-dialog-x]:top-7 [&>.c-dialog-x]:end-6 data-[dock=sheet]:max-sm:px-4 data-[dock=sheet]:max-sm:gap-4 data-[dock=sheet]:max-sm:[&>.c-dialog-x]:top-5 data-[dock=sheet]:max-sm:[&>.c-dialog-x]:end-4',
          // The keyboard's keys in two columns (board C31): 720px.
          size === 'keys' && 'w-[min(720px,calc(100%-2*var(--space-16)))]',
          size === 'wide' && 'w-[min(900px,calc(100%-2*var(--space-16)))]',
          // A few short fields (board D28): 520px, the selects' words 10px in, as in a form alert dialog.
          size === 'form-narrow' && 'w-[min(520px,calc(100%-2*var(--space-16)))] [&_[data-slot=native-select]]:pl-2.5',
          // Fields two by two (board G17): 640px, the selects' words 10px in, like the inputs beside them.
          size === 'form-pair' && 'w-[min(640px,calc(100%-2*var(--space-16)))] [&_.c-select-trigger]:ps-2.5 [&_.c-select-trigger]:not-hover:not-focus-visible:not-aria-invalid:border-input',
          // As a sheet on a phone, the answers are the bottom bar's 46px buttons across the width.
          (size === 'form' || size === 'wide' || size === 'form-narrow' || size === 'form-pair' || size === 'notice' || size === 'keys') &&
            'data-[dock=sheet]:max-sm:[&_[data-slot=dialog-footer]>*]:min-h-11.5 data-[dock=sheet]:max-sm:[&_[data-slot=dialog-footer]>*]:flex-1',
          // A question over the page (board Z9): 460px; on a phone 20px from the edges and round it.
          size === 'notice' && 'w-[min(460px,calc(100%-40px))] max-sm:gap-3 max-sm:p-5 max-sm:[&>.c-dialog-x]:hidden max-sm:[&>.c-dialog-header]:pe-0 max-sm:[&>.c-dialog-header]:flex-col max-sm:[&>.c-dialog-header]:items-start max-sm:[&>.c-dialog-header]:gap-3',
          close === 'over-media' &&
            '[&>.c-dialog-x]:size-11 [&>.c-dialog-x]:text-foreground [&>.c-dialog-x_svg]:size-5 max-md:[&>.c-dialog-x]:rounded-full max-md:[&>.c-dialog-x]:bg-(--card)',
          className,
        )}
        {...props}
      >
        <div data-slot="dialog-grip" aria-hidden="true" className={sheetGrip} />
        {children}
        {showCloseButton && (
          <DialogClosePrimitive
            aria-label={closeLabel}
            className="c-dialog-x"
            render={
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-(--space-16) end-(--space-16) size-8 min-h-8 text-muted-foreground not-data-disabled:hover:bg-accent not-data-disabled:hover:text-foreground not-data-disabled:hover:no-underline"
              />
            }
          >
            <CloseIcon />
          </DialogClosePrimitive>
        )}
      </DialogContentPrimitive>
    </>
  )
}

/**
 * `bar`: a toolbar across a flush dialog's top: one row at least 56px tall, its parts 12px apart and centred, a
 * hairline under it (the flush header's padding and the close button's room stay).
 */
function DialogHeader({ className, variant = 'default', ...props }: ComponentProps<'div'> & { variant?: 'default' | 'bar' }) {
  // In a flush dialog (padding="none") the header pads itself, with room at the end for the close button.
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        'c-dialog-header grid gap-2 in-data-[padding=none]:ps-8 in-data-[padding=none]:pe-16 in-data-[padding=none]:pt-6 in-data-[padding=none]:pb-4 in-data-[presentation=sheet]:in-data-[padding=none]:ps-4 in-data-[presentation=sheet]:in-data-[padding=none]:pe-12 in-data-[presentation=sheet]:in-data-[padding=none]:pt-2',
        variant === 'bar' && 'flex flex-row items-center gap-3 min-h-14 border-b border-b-border-muted',
        // With a DialogMedia: the picture and the title on one line, 14px apart.
        'has-[>[data-slot=dialog-media]]:flex has-[>[data-slot=dialog-media]]:flex-row has-[>[data-slot=dialog-media]]:items-center has-[>[data-slot=dialog-media]]:gap-3.5',
        className,
      )}
      {...props}
    />
  )
}

/**
 * `ruled`: a hairline over the footer, 16px above its buttons (and 16px under them in a flush dialog, board R1x);
 * dropped in a dialog docked as a sheet on a phone.
 * `showCloseButton` adds a Close button at the end, as shadcn's footer does.
 */
function DialogFooter({
  className,
  ruled = false,
  showCloseButton = false,
  closeLabel = 'Close',
  children,
  ...props
}: ComponentProps<'div'> & { ruled?: boolean; showCloseButton?: boolean; closeLabel?: string }) {
  return (
    <div
      data-slot="dialog-footer"
      data-ruled={ruled || undefined}
      className={cn(
        'flex flex-wrap justify-end gap-2 in-data-[padding=none]:px-8 in-data-[padding=none]:pt-4 in-data-[padding=none]:pb-6',
        'data-ruled:border-t data-ruled:border-border-muted data-ruled:pt-4 in-data-[padding=none]:data-ruled:pb-4 in-data-[presentation=sheet]:in-data-[padding=none]:px-4',
        // A docked sheet on a phone drops the rule: the footer sits at the screen's foot.
        'in-data-[dock=sheet]:max-sm:data-ruled:border-t-0 in-data-[dock=sheet]:max-sm:data-ruled:pt-0',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && <DialogClosePrimitive render={<Button variant="outline" />}>{closeLabel}</DialogClosePrimitive>}
    </div>
  )
}

/**
 * `body`: the body's size at the label's weight, for a title in a `bar` header. `display`: a work's name beside its
 * picture, in the display face at the heading's weight, 30px on 33px, drawn tight (26px on a phone).
 */
function DialogTitle({
  className,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof DialogTitlePrimitive>> & { size?: 'default' | 'body' | 'display' }) {
  return (
    <DialogTitlePrimitive
      className={cn(
        size === 'body' && 'text-body font-label',
        size === 'display' && 'font-(family-name:--font-display) font-(--font-weight-heading) text-[30px] leading-[1.1] tracking-[-0.03em] max-md:text-[26px]',
        size === 'default' && 'subheading',
        // In a form dialog: the subheading's 18px at its weight, 27px a line (DESIGN.md dialog-form).
        size === 'default' &&
          'group-data-[size=form]/dialog-form:text-subheading group-data-[size=form]/dialog-form:[font-weight:var(--font-weight-subheading)] group-data-[size=form]/dialog-form:leading-normal group-data-[size=form]/dialog-form:tracking-(--tracking-subheading) group-data-[size=wide]/dialog-form:text-subheading group-data-[size=wide]/dialog-form:[font-weight:var(--font-weight-subheading)] group-data-[size=wide]/dialog-form:leading-normal group-data-[size=wide]/dialog-form:tracking-(--tracking-subheading) group-data-[size=form-narrow]/dialog-form:text-subheading group-data-[size=form-narrow]/dialog-form:[font-weight:var(--font-weight-subheading)] group-data-[size=form-narrow]/dialog-form:leading-normal group-data-[size=form-narrow]/dialog-form:tracking-(--tracking-subheading) group-data-[size=notice]/dialog-form:text-subheading group-data-[size=notice]/dialog-form:[font-weight:var(--font-weight-subheading)] group-data-[size=notice]/dialog-form:leading-normal group-data-[size=notice]/dialog-form:tracking-(--tracking-subheading) group-data-[size=form-pair]/dialog-form:text-subheading group-data-[size=form-pair]/dialog-form:[font-weight:var(--font-weight-subheading)] group-data-[size=form-pair]/dialog-form:leading-normal group-data-[size=form-pair]/dialog-form:tracking-(--tracking-subheading) group-data-[size=keys]/dialog-form:text-subheading group-data-[size=keys]/dialog-form:[font-weight:var(--font-weight-subheading)] group-data-[size=keys]/dialog-form:leading-normal group-data-[size=keys]/dialog-form:tracking-(--tracking-subheading)',
        className,
      )}
      {...props}
    />
  )
}

/** `pretty`: its lines wrapped evenly, no word left alone on the last one. */
function DialogDescription({
  className,
  pretty = false,
  ...props
}: Styled<ComponentProps<typeof DialogDescriptionPrimitive>> & { pretty?: boolean }) {
  return (
    <DialogDescriptionPrimitive
      className={cn('text-sm leading-body text-muted-foreground', pretty && 'text-pretty', className)}
      {...props}
    />
  )
}

/** A form dialog's picture beside its title, in DialogHeader: a 40px tile in the accent with a 20px icon. */
function DialogMedia({ className, variant = 'default', ...props }: ComponentProps<'span'> & { variant?: 'default' | 'ai' }) {
  // `ai`: eve's tile (board F5), in the AI tint.
  return (
    <span
      data-slot="dialog-media"
      data-variant={variant}
      aria-hidden="true"
      className={cn('grid size-10 flex-none place-items-center rounded-lg bg-accent text-ink-soft [&>svg]:size-5 [&>svg]:[--icon-size:20px] data-[variant=ai]:bg-ai-subtle data-[variant=ai]:text-ai-ink', className)}
      {...props}
    />
  )
}

const DialogClose = DialogClosePrimitive

export type { DialogContentProps }
export {
  CloseIcon,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogMedia,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
}
