import { Button, type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { dialogMotion, dialogOverlay, dockBottom } from '@cpq-platform/ui/components/popup'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  AlertDialog,
  AlertDialogBackdrop as AlertDialogBackdropPrimitive,
  AlertDialogClose as AlertDialogClosePrimitive,
  AlertDialogContent as AlertDialogContentPrimitive,
  AlertDialogDescription as AlertDialogDescriptionPrimitive,
  AlertDialogTitle as AlertDialogTitlePrimitive,
  AlertDialogTrigger as AlertDialogTriggerPrimitive,
} from '@ui-sdk/react/alert-dialog'
import type { ComponentProps } from 'react'

type Styled<P> = Omit<P, 'className'> & { className?: string }

/** The trigger. With a `variant` it is drawn as a button (as DropdownMenuTrigger is): one agent entry, no Button inside. */
function AlertDialogTrigger({
  className,
  variant,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof AlertDialogTriggerPrimitive>> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <AlertDialogTriggerPrimitive className={cn(variant && buttonClass({ variant, size }), className)} {...props} />
}

function AlertDialogOverlay({
  className,
  ...props
}: Styled<ComponentProps<typeof AlertDialogBackdropPrimitive>>) {
  return (
    <AlertDialogBackdropPrimitive
      className={cn(
        dialogOverlay,
        className,
      )}
      {...props}
    />
  )
}

type AlertDialogContentProps = Styled<ComponentProps<typeof AlertDialogContentPrimitive>> & {
  variant?: 'default' | 'destructive'
  /** `form`: a wider dialog (570px) holding fields, tighter and its edge the plain one, so its fields keep theirs (DESIGN.md alert-dialog-form).
   * As shadcn's: `sm` is a narrow dialog (320px) whose two answers share the footer in two equal columns. */
  size?: 'default' | 'sm' | 'form'
  /** `bottom`: on a phone (under 640px) docked to the screen's foot, the full width, its lower corners square (as DialogContent's). */
  dock?: 'none' | 'bottom'
}

function AlertDialogContent({
  className,
  variant = 'default',
  size = 'default',
  dock = 'none',
  ...props
}: AlertDialogContentProps) {
  return (
    <>
      <AlertDialogOverlay />
      <AlertDialogContentPrimitive
        data-size={size}
        data-tone={variant === 'destructive' ? 'danger' : undefined}
        className={cn(
          'group/alert-dialog-content',
          // .tone-danger on the destructive variant turns --halo red, so only the edge changes.
          'fixed inset-0 m-auto grid h-fit max-h-[calc(100dvh-2*var(--space-16))] w-[min(480px,calc(100%-2*var(--space-16)))] gap-6',
          // text-start: drawn where it is placed, it would otherwise take that place's alignment.
          'overflow-y-auto rounded-surface border border-halo bg-popover p-8 outline-none text-start text-body text-foreground shadow-popup max-[480px]:p-6',
          // The kit's dialog motion (popup.ts), after Keyframery's.
          dialogMotion,
          // A form dialog keeps its fields' own edges: the tone reaches only its icon (data-tone).
          variant === 'destructive' && size !== 'form' && 'tone-danger',
          'data-[size=sm]:w-[min(320px,calc(100%-2*var(--space-16)))] data-[size=sm]:p-6',
          'data-[size=form]:w-[min(570px,calc(100%-2*var(--space-16)))] data-[size=form]:gap-3.5 data-[size=form]:max-sm:gap-3 data-[size=form]:p-6 data-[size=form]:max-sm:w-[calc(100%-40px)] data-[size=form]:max-sm:p-5',
          // Its selects are the boards' form fields: 10px in, the input's edge (DESIGN.md alert-dialog-form field-padding).
          'data-[size=form]:[&_[data-slot=native-select]]:pl-2.5 data-[size=form]:[&_[data-slot=native-select]]:not-hover:not-focus-visible:not-aria-invalid:border-input',
          dock === 'bottom' && dockBottom,
          className,
        )}
        {...props}
      />
    </>
  )
}

/**
 * The dialog's icon, above its title. It starts with the dialog, not a beat after, and pops in from 0.4 on
 * the bounce curve as it rises (after Keyframery's AlertDialogMedia).
 */
function AlertDialogMedia({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-media"
      className={cn(
        // Accent-tinted; red in a destructive dialog. The icon inside gives its own size.
        'grid size-10 place-items-center rounded-pill bg-(--brand-soft) text-(--brand) in-data-[tone=danger]:bg-(--destructive-soft) in-data-[tone=danger]:text-(--destructive)',
        // Above the header it comes 8px from the title; inside it, as shadcn places it, the header's own gap does that.
        '-mb-4 [[data-slot=alert-dialog-header]>&]:mb-0 group-data-[size=form]/alert-dialog-content:mb-0 animate-[kit-cascade-in_calc(420ms*var(--motion-speed))_var(--ease-glide)_backwards,kit-pop-in_calc(560ms*var(--motion-speed))_var(--ease-bounce)_backwards]! [animation-delay:0s]! motion-reduce:animate-none!',
        className,
      )}
      {...props}
    />
  )
}

function AlertDialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('grid gap-2 group-data-[size=form]/alert-dialog-content:gap-3.5 max-sm:group-data-[size=form]/alert-dialog-content:gap-3', className)}
      {...props}
    />
  )
}

// On a phone the answers stack at full width with the main one on top, as shadcn's do, instead of wrapping into a
// ragged right-aligned staircase; the markup keeps the cancel first.
function AlertDialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        'flex flex-wrap justify-end gap-2',
        'max-sm:flex-col-reverse max-sm:items-stretch max-sm:[&>*]:w-full',
        // A form dialog's answers on a phone are the bottom bar's 46px buttons.
        'group-data-[size=form]/alert-dialog-content:max-sm:[&>*]:min-h-11.5',
        // In a small dialog, as shadcn's: the two answers side by side, each half the width, at every size.
        'group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 group-data-[size=sm]/alert-dialog-content:[&>*]:w-full',
        className,
      )}
      {...props}
    />
  )
}

function AlertDialogTitle({
  className,
  ...props
}: Styled<ComponentProps<typeof AlertDialogTitlePrimitive>>) {
  return (
    <AlertDialogTitlePrimitive
      className={cn(
        'subheading text-foreground',
        'group-data-[size=form]/alert-dialog-content:text-subheading group-data-[size=form]/alert-dialog-content:[font-weight:var(--font-weight-subheading)] group-data-[size=form]/alert-dialog-content:leading-normal group-data-[size=form]/alert-dialog-content:tracking-(--tracking-subheading)',
        className,
      )}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof AlertDialogDescriptionPrimitive>> & {
  /** `note`: a closing note under the dialog's facts, at the label's size on a 1.5 line (board P29). */
  size?: 'default' | 'note'
}) {
  return (
    <AlertDialogDescriptionPrimitive
      data-size={size}
      className={cn('text-sm leading-body text-muted-foreground data-[size=note]:text-label data-[size=note]:leading-[1.5]', className)}
      {...props}
    />
  )
}

type AlertDialogButtonProps = Styled<ComponentProps<typeof AlertDialogClosePrimitive>> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

/**
 * The agreeing answer: it closes the dialog with `value="confirm"` (what ui-sdk's `createConfirm` and the agent's
 * approvals read). An `onClick` that returns a Promise, as shadcn's async handlers do, keeps the dialog open with the
 * button waiting until it settles; a rejection keeps it open. It runs as the Close's `action`, so an agent's press,
 * which has no pointer event, calls it with none.
 */
function AlertDialogAction({
  variant = 'default',
  size,
  onClick,
  action,
  ...props
}: AlertDialogButtonProps) {
  const run = onClick as ((event: unknown) => unknown) | undefined
  return (
    <AlertDialogClosePrimitive
      data-slot="alert-dialog-action"
      value="confirm"
      action={action ?? (run ? (event) => run(event) : undefined)}
      render={(closeProps, state) => <Button {...closeProps} variant={variant} size={size} pending={state.pending} />}
      {...props}
    />
  )
}

function AlertDialogCancel({
  variant = 'outline',
  size,
  ...props
}: AlertDialogButtonProps) {
  return (
    <AlertDialogClosePrimitive
      data-slot="alert-dialog-cancel"
      render={<Button variant={variant} size={size} />}
      {...props}
    />
  )
}

export type { AlertDialogButtonProps, AlertDialogContentProps }
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogTitle,
  AlertDialogTrigger,
}
