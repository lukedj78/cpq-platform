import { createCn } from 'cn/config'

const cn = createCn({
  extend: {
    theme: {
      color: [
        'page', 'background', 'foreground', 'ink-soft', 'ai', 'ai-subtle', 'ai-border', 'ai-ink', 'card', 'popover', 'overlay', 'header', 'muted-foreground', 'subtle-foreground',
        'link', 'icon', 'border', 'border-muted', 'halo', 'ring', 'brand', 'brand-foreground', 'brand-soft', 'primary',
        'primary-foreground', 'destructive', 'destructive-foreground', 'destructive-soft', 'success', 'success-foreground',
        'success-soft', 'warning', 'warning-foreground', 'warning-soft', 'info', 'info-foreground', 'info-soft', 'violet', 'violet-foreground', 'violet-soft', 'accent', 'selected', 'selected-foreground', 'active',
        'active-foreground', 'highlight', 'highlight-foreground', 'checked', 'checked-foreground', 'track', 'track-border',
        'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
      ],
      text: ['mono-label', 'caption', 'crumb', 'sm', 'label', 'body', 'subheading', 'heading-sm', 'figure', 'figure-lg', 'heading-auth', 'heading', 'claim', 'lead', 'body-lg', 'heading-lg', 'display', 'step'],
      radius: ['pill', 'input', 'surface', 'feature', 'sm', 'check', 'day'],
      shadow: ['popup', 'glow', 'brand'],
      leading: ['body', 'label', 'claim', 'mono-label', 'display'],
      tracking: ['body', 'label', 'display', 'eyebrow', 'credit'],
      'font-weight': ['regular', 'control', 'label', 'heading', 'display'],
      font: ['sans', 'display', 'mono', 'eyebrow', 'credit'],
      ease: ['kit', 'out', 'glide', 'bounce'],
      blur: ['backdrop'],
    },
  },
})

export { cn }
