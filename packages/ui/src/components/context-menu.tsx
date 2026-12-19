import {
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuItemIcon,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@cpq-platform/ui/components/dropdown-menu'
import { cn } from '@cpq-platform/ui/lib/cn'
import { Menu, MenuContextTrigger } from '@ui-sdk/react/menu'
import type { ComponentProps } from 'react'

type Styled<T> = Omit<T, 'className'> & { className?: string }

const ContextMenu = Menu

function ContextMenuTrigger({
  className,
  tabIndex = 0,
  variant,
  ...props
}: Styled<ComponentProps<typeof MenuContextTrigger>> & {
  /** Bare by default, as shadcn's. `area`: a dashed box to right-click in, that lights up while its menu is open. */
  variant?: 'area'
}) {
  return (
    <MenuContextTrigger
      tabIndex={tabIndex}
      data-variant={variant}
      className={cn(
        // A long press opens the menu on a phone, not the browser's own callout.
        'select-none [-webkit-touch-callout:none]',
        variant === 'area' && [
          'grid min-h-[220px] content-center justify-items-center gap-2 p-8 text-center',
          'rounded-surface border border-dashed border-border bg-transparent text-muted-foreground text-sm',
          'cursor-context-menu [&_.caption]:text-foreground',
          'transition-[background-color,border-color] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
          'data-open:border-(--brand) data-open:bg-accent data-disabled:cursor-auto data-disabled:opacity-40',
        ],
        className,
      )}
      {...props}
    />
  )
}

function ContextMenuContent({
  className,
  side = 'end',
  sideOffset = 0,
  align = 'start',
  alignOffset = 4,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        // It opens at the pointer, so it takes its content's width, not a trigger's (as shadcn's).
        'w-auto',
        // Keyframery's context menu comes out of the pointer, from further away than a menu: 0.6 and an 8px blur.
        'data-starting-style:[translate:0_0] data-starting-style:scale-[0.6] data-starting-style:blur-[8px]',
        className,
      )}
      {...props}
    />
  )
}

export {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
  DropdownMenuCheckboxItem as ContextMenuCheckboxItem,
  DropdownMenuGroup as ContextMenuGroup,
  DropdownMenuItem as ContextMenuItem,
  DropdownMenuItemIcon as ContextMenuItemIcon,
  DropdownMenuLabel as ContextMenuLabel,
  DropdownMenuRadioGroup as ContextMenuRadioGroup,
  DropdownMenuRadioItem as ContextMenuRadioItem,
  DropdownMenuSeparator as ContextMenuSeparator,
  DropdownMenuShortcut as ContextMenuShortcut,
  DropdownMenuSub as ContextMenuSub,
  DropdownMenuSubContent as ContextMenuSubContent,
  DropdownMenuSubTrigger as ContextMenuSubTrigger,
}
