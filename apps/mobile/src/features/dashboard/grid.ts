/* Where each widget goes. The summary and the place to arrange it share the same rows. */

type IsHalf<T> = (id: T) => boolean;

/** Two halves in a row share it. */
export function rowsOf<T>(order: readonly T[], isHalf: IsHalf<T>) {
  const rows: T[][] = [];
  for (const id of order) {
    const last = rows.at(-1);
    if (last?.length === 1 && isHalf(last[0]!) && isHalf(id)) last.push(id);
    else rows.push([id]);
  }
  return rows;
}

/** Height of a tile, and of its row with the space under it. */
export const tile = 58;
export const pitch = 66;
const gap = 10;

export interface Spot {
  x: number;
  y: number;
  width: number;
}

/** The place of each tile, and the free halves next to the ones that are alone. */
export function pack<T>(order: readonly T[], isHalf: IsHalf<T>, width: number) {
  const half = (width - gap) / 2;
  const spots = new Map<T, Spot>();
  const free: Spot[] = [];
  const rows = rowsOf(order, isHalf);
  rows.forEach((row, index) => {
    const y = index * pitch;
    const place = (column: number): Spot => ({ x: column * (half + gap), y, width: half });
    row.forEach((id, column) => spots.set(id, isHalf(id) ? place(column) : { x: 0, y, width }));
    if (row.length === 1 && isHalf(row[0]!)) free.push(place(1));
  });
  return { spots, free, height: rows.length * pitch };
}

/** How much closer another place has to be, so that a tile between two does not dance. */
const margin = 14;

/** The order that leaves the tile in the place closest to where it is being held. */
export function dropAt<T>(order: readonly T[], id: T, at: { x: number; y: number }, isHalf: IsHalf<T>, width: number): T[] {
  const others = order.filter((other) => other !== id);
  const tries = order.map((_, index) => {
    const next = [...others.slice(0, index), id, ...others.slice(index)];
    const spot = pack(next, isHalf, width).spots.get(id)!;
    return { next, distance: Math.hypot(spot.x - at.x, spot.y - at.y) };
  });
  const best = tries.reduce((a, b) => (b.distance < a.distance ? b : a));
  return best.distance < tries[order.indexOf(id)]!.distance - margin ? best.next : [...order];
}
