/**
 * More than one hand on the same files. A person lays their script out in their own way, and
 * someone else, or an AI, may be writing in it at the same moment. Nothing of theirs gets lost here.
 */

/** Two lists longer than this, multiplied, are not worth comparing one by one. */
const MOST = 4_000_000;

/** What two lists have in common, in order: where each thing is in one and in the other. */
export function matches<T>(a: T[], b: T[]): [number, number][] {
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;

  const found = Array.from({ length: head }, (_, at): [number, number] => [at, at]);
  const [rows, columns] = [a.length - head - tail, b.length - head - tail];
  if (rows * columns <= MOST) {
    // How much both still have in common, from each pair of places to the end.
    const wide = columns + 1;
    const common = new Uint16Array((rows + 1) * wide);
    for (let row = rows - 1; row >= 0; row--) {
      for (let column = columns - 1; column >= 0; column--) {
        const at = row * wide + column;
        common[at] = a[head + row] === b[head + column] ? common[at + wide + 1] + 1 : Math.max(common[at + wide], common[at + 1]);
      }
    }
    for (let row = 0, column = 0; row < rows && column < columns; ) {
      if (a[head + row] === b[head + column]) found.push([head + row++, head + column++]);
      else if (common[(row + 1) * wide + column] >= common[row * wide + column + 1]) row++;
      else column++;
    }
  }
  for (let left = tail; left > 0; left--) found.push([a.length - left, b.length - left]);
  return found;
}

/** The parts where two lists are not the same, as where each one starts and ends in both. */
export function changes<T>(a: T[], b: T[]): { a: [from: number, to: number]; b: [from: number, to: number] }[] {
  const found: ReturnType<typeof changes> = [];
  let [left, right] = [0, 0];
  for (const [one, other] of [...matches(a, b), [a.length, b.length]]) {
    if (one > left || other > right) found.push({ a: [left, one], b: [right, other] });
    [left, right] = [one + 1, other + 1];
  }
  return found;
}

/**
 * For each thing of a list, where it was before the list changed. One that changed in its place still
 * counts as the same, unless it is not `alike`: a line of text does not turn into someone coming in.
 */
export function origins<T>(before: T[], after: T[], alike: (one: number, other: number) => boolean = () => true): (number | undefined)[] {
  const from = new Array<number | undefined>(after.length).fill(undefined);
  const taken = new Set<number>();
  const pair = (one: number, other: number) => {
    from[other] = one;
    taken.add(one);
  };
  for (const [one, other] of matches(before, after)) pair(one, other);
  // What only moved.
  const loose = new Map<T, number[]>();
  before.forEach((thing, one) => !taken.has(one) && loose.set(thing, [...(loose.get(thing) ?? []), one]));
  after.forEach((thing, other) => {
    const one = from[other] === undefined ? loose.get(thing)?.shift() : undefined;
    if (one !== undefined) pair(one, other);
  });
  for (const { a, b } of changes(before, after)) {
    let next = a[0];
    for (let other = b[0]; other < b[1]; other++) {
      if (from[other] !== undefined) continue;
      let one = next;
      while (one < a[1] && (taken.has(one) || !alike(one, other))) one++;
      if (one === a[1]) continue;
      pair(one, other);
      next = one + 1;
    }
  }
  return from;
}

/** Where something of a list is after the list changed. If it is gone, where the one before it is. */
export function follow<T>(before: T[], after: T[], at: number): number {
  if (at >= before.length) return after.length;
  const from = origins(before, after);
  for (let one = at; one >= 0; one--) if (from.includes(one)) return from.indexOf(one);
  return 0;
}

export interface Merged {
  text: string;
  /** Both changed the same thing, and only `mine` stayed. */
  clash: boolean;
}

/** Joins what two hands did to a file since `base`, the last text both knew. */
export function merge(file: string, base: string, mine: string, theirs: string): Merged {
  return file.endsWith(".json") ? mergeData(base, mine, theirs) : mergeLines(base, mine, theirs);
}

const linesOf = (text: string) => text.split(/\r?\n/);
const breakOf = (text: string) => (text.includes("\r\n") ? "\r\n" : "\n");

function mergeLines(base: string, mine: string, theirs: string): Merged {
  const [from, my, their] = [base, mine, theirs].map(linesOf);
  const [inMine, inTheirs] = [new Map(matches(from, my)), new Map(matches(from, their))];
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((line, at) => line === b[at]);
  const lines: string[] = [];
  let clash = false;
  let [b, m, t] = [0, 0, 0];
  for (let at = 0; at <= from.length; at++) {
    const end = at === from.length;
    const [toMine, toTheirs] = end ? [my.length, their.length] : [inMine.get(at), inTheirs.get(at)];
    if (toMine === undefined || toTheirs === undefined) continue;
    // Everything up to here is between two lines that nobody touched.
    const [was, one, other] = [from.slice(b, at), my.slice(m, toMine), their.slice(t, toTheirs)];
    if (same(was, one)) lines.push(...other);
    else if (same(was, other) || same(one, other)) lines.push(...one);
    // Both wrote something new in the same spot, and there is room for the two.
    else if (!was.length) lines.push(...other, ...one);
    else {
      lines.push(...one);
      clash = true;
    }
    if (!end) lines.push(from[at]);
    [b, m, t] = [at + 1, toMine + 1, toTheirs + 1];
  }
  return { text: lines.join(breakOf(theirs)), clash };
}

const isObject = (data: unknown): data is Record<string, unknown> => typeof data === "object" && data !== null && !Array.isArray(data);

/** Name by name, so what comes out can always be read. */
function mergeData(base: string, mine: string, theirs: string): Merged {
  let clash = false;
  const join = (was: unknown, one: unknown, other: unknown): unknown => {
    const [a, b, c] = [was, one, other].map((data) => JSON.stringify(data));
    if (b === c || a === c) return one;
    if (a === b) return other;
    if (!isObject(one) || !isObject(other)) {
      clash = true;
      return one;
    }
    const before = isObject(was) ? was : {};
    const names = [...new Set([...Object.keys(other), ...Object.keys(one)])];
    return Object.fromEntries(names.map((name) => [name, join(before[name], one[name], other[name])]).filter(([, data]) => data !== undefined));
  };
  try {
    const data = join(JSON.parse(base), JSON.parse(mine), JSON.parse(theirs));
    return { text: `${JSON.stringify(data, null, 2)}\n`, clash };
  } catch {
    return { text: mine, clash: true };
  }
}

interface Row {
  /** The empty lines above it. */
  gap: string[];
  line: string;
}

function rowsOf(text: string): { rows: Row[]; rest: string[] } {
  const rows: Row[] = [];
  let gap: string[] = [];
  for (const line of linesOf(text)) {
    if (!line.trim()) gap.push(line);
    else {
      rows.push({ gap, line });
      gap = [];
    }
  }
  return { rows, rest: gap };
}

/**
 * Puts a change into a script without tidying the rest of it: the empty lines stay where they
 * were, and so does every line that nobody touched. `before` and `after` are the script as the
 * engine writes it, without the change and with it, and `tidy` is what writes any script that way.
 */
export function relayout(text: string, before: string, after: string, tidy: (text: string) => string): string {
  const [own, old, next] = [rowsOf(text), rowsOf(before).rows, rowsOf(after).rows];
  if (own.rows.length !== old.length) return after;
  const was = origins(old.map((row) => row.line), next.map((row) => row.line));
  const lines = next.flatMap((row, at) => {
    const from = was[at];
    if (from === undefined) return [...row.gap, row.line];
    return [...own.rows[from].gap, old[from].line === row.line ? own.rows[from].line : row.line];
  });
  const made = [...lines, ...own.rest].join(breakOf(text));
  // However it is laid out, it has to say the same.
  return tidy(made) === after ? made : after;
}
