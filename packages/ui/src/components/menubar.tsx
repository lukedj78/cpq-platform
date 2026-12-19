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
import { Menu, MenuTrigger } from '@ui-sdk/react/menu'
import { Menubar as MenubarPrimitive } from '@ui-sdk/react/menubar'
import type { ComponentProps } from 'react'

type Styled<T> = Omit<T, 'className'> & { className?: string }

const MenubarMenu = Menu

function Menubar({
  className,
  ...props
}: Styled<ComponentProps<typeof MenubarPrimitive>>) {
  return (
    <MenubarPrimitive
      className={cn(
        // Menus that outgrow a phone's width scroll sideways inside the bar, as app menubars do.
        'inline-flex w-fit max-w-full items-center gap-0.5 overflow-x-auto p-1 [scrollbar-width:none]',
        'rounded-pill border border-border-muted bg-transparent',
        'data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch data-[orientation=vertical]:rounded-surface data-disabled:opacity-40',
        className,
      )}
      {...props}
    />
  )
}

function MenubarTrigger({
  className,
  ...props
}: Styled<ComponentProps<typeof MenuTrigger>>) {
  return (
    <MenuTrigger
      className={cn(
        'inline-flex min-h-9 cursor-pointer items-center gap-2 border-0 px-4 py-1.5 whitespace-nowrap',
        'rounded-pill bg-transparent text-foreground [font-family:inherit] text-sm font-regular leading-label',
        'transition-[background-color,color] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        'not-data-open:hover:bg-accent data-open:bg-selected data-open:text-selected-foreground',
        'data-disabled:cursor-not-allowed data-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40',
        className,
      )}
      {...props}
    />
  )
}

function MenubarContent({
  className,
  align = 'start',
  alignOffset = -4,
  sideOffset = 8,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      align={align}
      alignOffset={alignOffset}
      sideOffset={sideOffset}
      className={cn(className)}
      {...props}
    />
  )
}

export {
  DropdownMenuCheckboxItem as MenubarCheckboxItem,
  DropdownMenuGroup as MenubarGroup,
  DropdownMenuItem as MenubarItem,
  DropdownMenuItemIcon as MenubarItemIcon,
  DropdownMenuLabel as MenubarLabel,
  DropdownMenuRadioGroup as MenubarRadioGroup,
  DropdownMenuRadioItem as MenubarRadioItem,
  DropdownMenuSeparator as MenubarSeparator,
  DropdownMenuShortcut as MenubarShortcut,
  DropdownMenuSub as MenubarSub,
  DropdownMenuSubContent as MenubarSubContent,
  DropdownMenuSubTrigger as MenubarSubTrigger,
  Menubar,
  MenubarContent,
  MenubarMenu,
  MenubarTrigger,
}
