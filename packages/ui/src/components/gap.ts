export type Gap = 0 | 1 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 24 | 32

export const gapClass: Record<Gap, string> = {
  0: 'gap-0',
  1: 'gap-px',
  2: 'gap-0.5',
  4: 'gap-1',
  6: 'gap-1.5',
  8: 'gap-2',
  10: 'gap-2.5',
  12: 'gap-3',
  14: 'gap-3.5',
  16: 'gap-4',
  18: 'gap-4.5',
  24: 'gap-6',
  32: 'gap-8',
}
