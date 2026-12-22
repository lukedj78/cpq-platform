/**
 * How the maps of a model lay out a large one: what is chosen (attributes, formulas) down the middle, Rules on its
 * left and Constraints on its right, and the links in the two gutters between them. A link runs level out of its
 * element, along a lane of the gutter and level into the other end: it never passes behind a node, and all the links
 * of an attribute share one lane. The same model always gives the same lanes.
 */

/** Past this many links the columns side by side cross too much: the map is laid out in lanes. */
export const CROWDED = 24;

export type Side = "start" | "end";
export interface Route {
  /** The side of the node it leaves, and of the one it reaches. */
  from: Side;
  to: Side;
  /** Where on the map its lane is (x). */
  lane: number;
  /** How far under the middle of its ends it runs: what a Rule changes, beside what it reads. */
  shift: number;
}

interface Box {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const GAP = 28;
/** Between two lanes, and between the first or the last one and the nodes. */
const LANE = 10;
const MARGIN = 32;
/** On the outer columns' side there is room for the word a line always carries («se», «allora», «limita»). */
const WORD = 48;
const SHIFT = 7;

/** Puts a column's nodes as near as they can to the middle of what they are linked to, without overlapping. */
export function placeColumn<N extends { key: string; y: number; height: number }>(
  nodes: N[],
  wanted: (n: N) => number,
) {
  const at = new Map(nodes.map((n) => [n.key, wanted(n)]));
  // A stable sort: nodes that want the same place keep the model's order.
  nodes.sort((a, b) => (at.get(a.key) ?? 0) - (at.get(b.key) ?? 0));
  let floor = 0;
  for (const n of nodes) {
    n.y = Math.max(floor, Math.round((at.get(n.key) ?? 0) - n.height / 2));
    floor = n.y + n.height + GAP;
  }
}

/** The links of one element in one gutter: where they stand on the side of the middle column, and on the other. */
interface Trunk {
  near: Set<number>;
  far: Set<number>;
}
const span = (t: Trunk) => {
  const all = [...t.near, ...t.far];
  return [Math.min(...all), Math.max(...all)] as const;
};

/** How many links cross when `a` has the lane nearer the middle column. */
function crossings(a: Trunk, b: Trunk) {
  const inside = (ys: Set<number>, [top, bottom]: readonly [number, number]) =>
    [...ys].filter((y) => y > top && y < bottom).length;
  return inside(b.near, span(a)) + inside(a.far, span(b));
}

/** The lane of each trunk, from the middle column outwards, in the order that crosses least. */
function lanesOf(trunks: Map<string, Trunk>): Map<string, number> {
  const list = [...trunks].sort(([, a], [, b]) => span(a)[0] - span(b)[0]);
  for (let moved = true, turn = 0; moved && turn < list.length; turn++) {
    moved = false;
    for (let i = 0; i + 1 < list.length; i++) {
      const [a, b] = [list[i], list[i + 1]];
      if (!a || !b || crossings(b[1], a[1]) >= crossings(a[1], b[1])) continue;
      list[i] = b;
      list[i + 1] = a;
      moved = true;
    }
  }
  // Two that never stand side by side can share a lane.
  const lanes = new Map<string, number>();
  const placed: { top: number; bottom: number; lane: number }[] = [];
  for (const [key, trunk] of list) {
    const [top, bottom] = span(trunk);
    const beside = placed.filter((p) => p.top < bottom + GAP && p.bottom > top - GAP);
    const lane = beside.length ? Math.max(...beside.map((p) => p.lane)) + 1 : 0;
    placed.push({ top, bottom, lane });
    lanes.set(key, lane);
  }
  return lanes;
}

interface Link {
  id: string;
  kind: "reads" | "changes";
  source: string;
  target: string;
}

/**
 * Lays out the three columns and says where each link runs. `middle` is already placed down its column; `anchor` is
 * the height on the map where an element's links leave it (a node's, or a row's inside it).
 */
export function layOut<N extends Box>(
  columns: { left: N[]; middle: N[]; right: N[] },
  links: Link[],
  anchor: (key: string) => number,
  /** The room between the nodes and the first and the last lane, on the middle column's side and on the others'. */
  { near = MARGIN, far = WORD }: { near?: number; far?: number } = {},
): Map<string, Route> {
  const { left, middle, right } = columns;
  const bottom = Math.max(0, ...middle.map((n) => n.y + n.height));
  const other = new Map<string, string[]>();
  for (const l of links)
    for (const [self, end] of [
      [l.source, l.target],
      [l.target, l.source],
    ] as const)
      other.set(self, [...(other.get(self) ?? []), end]);
  for (const column of [left, right])
    placeColumn(column, (n) => {
      const ys = (other.get(n.key) ?? []).map(anchor);
      // Linked to nothing: at the end of its column.
      return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : bottom;
    });

  const onLeft = new Set(left.map((n) => n.key));
  const outer = new Set([...left, ...right].map((n) => n.key));
  const gutters = { left: new Map<string, Trunk>(), right: new Map<string, Trunk>() };
  const placed = links.map((l) => {
    const side = onLeft.has(l.source) || onLeft.has(l.target) ? "left" : "right";
    const shift = l.kind === "changes" ? SHIFT : 0;
    // The element of the middle column whose links they are: what is read, or what a Rule changes.
    const trunk = `${l.kind} ${l.kind === "changes" ? l.target : l.source}`;
    const at = gutters[side].get(trunk) ?? { near: new Set(), far: new Set() };
    for (const end of [l.source, l.target]) (outer.has(end) ? at.far : at.near).add(anchor(end) + shift);
    gutters[side].set(trunk, at);
    return { ...l, side, shift, trunk } as const;
  });
  const lanes = { left: lanesOf(gutters.left), right: lanesOf(gutters.right) };
  const room = (side: "left" | "right") => near + far + LANE * Math.max(0, ...lanes[side].values());

  const widest = (list: N[]) => Math.max(0, ...list.map((n) => n.width));
  const start = left.length ? widest(left) + room("left") : 0;
  const end = start + widest(middle);
  for (const n of middle) n.x = start;
  for (const n of right) n.x = end + room("right");
  return new Map(
    placed.map((l) => {
      const lane = near + LANE * (lanes[l.side].get(l.trunk) ?? 0);
      const inward: Side = l.side === "left" ? "start" : "end";
      const outward: Side = l.side === "left" ? "end" : "start";
      return [
        l.id,
        {
          from: outer.has(l.source) ? outward : inward,
          to: outer.has(l.target) ? outward : inward,
          lane: l.side === "left" ? start - lane : end + lane,
          shift: l.shift,
        },
      ];
    }),
  );
}
