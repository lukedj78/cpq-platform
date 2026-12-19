import { pergolaModel } from "../sectors/pergola.ts";
import { windowModel } from "../sectors/window.ts";
import type { AttributeState, DomainMap } from "../src/engine.ts";
import { compile } from "../src/engine.ts";

/** Models go through JSON first: what is tested is what would be stored. */
export const roundTrip = <T>(x: T): T => JSON.parse(JSON.stringify(x));
export const windowCm = () => compile(roundTrip(windowModel));
export const pergolaCm = () => compile(roundTrip(pergolaModel));

export function attr(dm: DomainMap, id: string): AttributeState {
  const a = dm.attributes.find((x) => x.id === id);
  if (!a) throw new Error(`no attribute ${id}`);
  return a;
}

export const allowed = (dm: DomainMap, id: string) =>
  attr(dm, id)
    .options!.filter((o) => o.allowed)
    .map((o) => o.id);

export function because(dm: DomainMap, id: string, option: string | boolean) {
  const o = attr(dm, id).options!.find((x) => x.id === option)!;
  return typeof o.because === "object" ? o.because.id : o.because;
}
