"use client";

import type { AttributeState, DraftDocument } from "@cpq-platform/engine";
import { Slider } from "@cpq-platform/ui/components/slider";
import { useTransition } from "react";

/**
 * The slider's step: the first of 1, 2, 5, 10, 20, 50… that takes about a hundred steps to cross the range, so a drag
 * lands on round numbers (4.000 mm, not 4.007). Only the slider's: any number can still be typed.
 */
const slideStep = (min: number, max: number, whole: boolean) => {
  const least = (max - min) / 100;
  const ten = 10 ** Math.floor(Math.log10(least));
  const step = ([1, 2, 5].find((n) => n * ten >= least) ?? 10) * ten;
  return whole ? Math.max(1, step) : step;
};

/**
 * The slider under a measure's field (board G27), for the seller's configurator and the widget alike: the range the
 * other choices leave it, a quick way to a measure while the field is for the exact one. A count (a whole number
 * without a unit, from one or less: how many pieces) is no measure and has the field alone.
 */
export function MeasureSlider({
  def,
  range,
  value,
  onSlide,
  onChange,
}: {
  def: DraftDocument["model"]["attributes"][number];
  range: AttributeState["range"];
  value: unknown;
  /** Where the thumb is while it is dragged, for the field to say; null once it is let go. */
  onSlide: (n: number | null) => void;
  onChange: (n: number) => void;
}) {
  // The thumb follows the hand; the price and the drawing come as they are ready.
  const [, start] = useTransition();
  if (!range || !Number.isFinite(range.min) || !Number.isFinite(range.max) || range.max <= range.min) return null;
  if (def.type === "integer" && range.min <= 1) return null;
  const whole = def.type === "integer" || (def.type === "quantity" && def.integer === true);
  return (
    <Slider
      // An agent sets the number in the field, which bears the same name (ADR 0019).
      data-agent-hidden
      aria-label={def.label ?? def.id}
      min={range.min}
      max={range.max}
      step={slideStep(range.min, range.max, whole)}
      value={typeof value === "number" ? Math.min(Math.max(value, range.min), range.max) : range.min}
      onValueChange={(n) => {
        onSlide(n);
        start(() => onChange(n));
      }}
      onValueCommit={(n) => {
        onSlide(null);
        onChange(n);
      }}
    />
  );
}
