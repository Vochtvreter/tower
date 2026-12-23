/**
 * The architecture's rules, checked on the real imports: no import cycles,
 * the simulation self-contained and layered in its documented order, code
 * outside it using only its public modules, and the canvas renderer free of
 * Preact. Each rule is in CLAUDE.md in words; this is what keeps them true.
 */

import { describe, expect, it } from 'vitest';

/** Every source file's text (tests left out), keyed by its path from the project root ("src/..."). */
const SOURCES: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./**/*.test.ts', '!./**/*.test.tsx'], { eager: true, query: '?raw', import: 'default' })).map(([path, text]) => [
    `src/${path.slice(2)}`,
    text,
  ]),
);

/**
 * The simulation's modules in order: each may import from those before it
 * (and from data.ts, data/ and types.ts), never from those after. `sim.ts` is the
 * public face; the services after it build on it.
 */
const GAME_CHAIN = ['random', 'skills', 'character', 'away', 'alchemy', 'gear', 'perks', 'rift', 'pentagram', 'chest', 'merchant', 'stats', 'shown', 'save', 'run', 'plan', 'combat', 'moves', 'actions', 'upgrades', 'sim'];
/** The tables and types under everything in the simulation: `data.ts`, the modules it passes on (`data/`) and `types.ts`. */
const isBase = (m: string) => m === 'data' || m === 'types' || m.startsWith('data/');
/** What code outside src/game/ may import from it: the public face, the tables and types, and the services built on the climb. */
const GAME_PUBLIC = ['sim', 'data', 'types', 'forecast', 'absence', 'optimize', 'tuning'];

/** A path with `.` and `..` worked out. */
function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '..') out.pop();
    else if (part !== '.' && part !== '') out.push(part);
  }
  return out.join('/');
}

interface Import {
  /** What the import names, as written. */
  spec: string;
  /** The source file it reaches, or null for a package or an asset. */
  file: string | null;
}

function resolve(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = normalize(`${from.slice(0, from.lastIndexOf('/'))}/${spec}`);
  return ['.ts', '.tsx', '/index.ts', '/index.tsx'].map((ext) => base + ext).find((f) => f in SOURCES) ?? null;
}

/** Imports that are there when the code runs: type-only imports and re-exports are left out, other re-exports count. */
function runtimeImports(file: string): Import[] {
  const text = SOURCES[file];
  const found: Import[] = [];
  const statement = /^(?:import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?'([^']+)';/gm;
  for (const m of text.matchAll(statement)) {
    if (m[1]) continue;
    found.push({ spec: m[2], file: resolve(file, m[2]) });
  }
  return found;
}

const FILES = Object.keys(SOURCES);
const GRAPH = new Map(FILES.map((f) => [f, runtimeImports(f)]));
const inGame = (f: string) => f.startsWith('src/game/');
const moduleOf = (f: string) => f.replace(/^src\/game\//, '').replace(/\.tsx?$/, '');

/** Every import cycle, each as the files in it. */
function cycles(): string[][] {
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const out: string[][] = [];
  let n = 0;
  const visit = (v: string) => {
    index.set(v, n);
    low.set(v, n++);
    stack.push(v);
    for (const { file: w } of GRAPH.get(v) ?? []) {
      if (!w || !GRAPH.has(w)) continue;
      if (!index.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (stack.includes(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!));
    }
    if (low.get(v) === index.get(v)) {
      const part: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        part.push(w);
      } while (w !== v);
      if (part.length > 1) out.push(part.sort());
    }
  };
  for (const f of FILES) if (!index.has(f)) visit(f);
  return out;
}

/** Each breach of a rule as "from -> to", for a readable failure. */
function breaches(test: (from: string, imp: Import) => boolean): string[] {
  return [...GRAPH].flatMap(([from, imps]) => imps.filter((imp) => test(from, imp)).map((imp) => `${from} -> ${imp.file ?? imp.spec}`));
}

describe('architecture', () => {
  it('has no import cycles', () => {
    expect(cycles()).toEqual([]);
  });

  it('keeps the simulation self-contained: src/game/ imports nothing outside it', () => {
    expect(breaches((from, imp) => inGame(from) && (imp.file === null || !inGame(imp.file)))).toEqual([]);
  });

  it("layers the simulation's modules in their documented order", () => {
    // Every module of the climb is listed, so a new one has to take its place in the order.
    const climb = ['run', 'combat', 'moves', 'actions'];
    for (const m of climb) expect(FILES.map(moduleOf)).toContain(m);
    expect(
      breaches((from, imp) => {
        if (!inGame(from) || !imp.file) return false;
        const a = moduleOf(from);
        const b = moduleOf(imp.file);
        if (isBase(a)) return !isBase(b);
        if (!GAME_CHAIN.includes(a) || isBase(b)) return false;
        return !GAME_CHAIN.includes(b) || GAME_CHAIN.indexOf(b) >= GAME_CHAIN.indexOf(a);
      }),
    ).toEqual([]);
  });

  it('keeps the data modules under data.ts: they import only each other and types.ts, never data.ts itself', () => {
    const data = FILES.filter((f) => f.startsWith('src/game/data/'));
    expect(data.length).toBeGreaterThan(3);
    expect(breaches((from, imp) => data.includes(from) && !!imp.file && !data.includes(imp.file) && imp.file !== 'src/game/types.ts')).toEqual([]);
  });

  it("lets code outside src/store/ use the store only through store.ts", () => {
    expect(FILES.filter((f) => f.startsWith('src/store/')).length).toBeGreaterThan(3);
    expect(breaches((from, imp) => !from.startsWith('src/store/') && from !== 'src/store.ts' && !!imp.file?.startsWith('src/store/'))).toEqual([]);
  });

  it('lets code outside src/game/ use only its public modules', () => {
    expect(breaches((from, imp) => !inGame(from) && !!imp.file && inGame(imp.file) && !GAME_PUBLIC.includes(moduleOf(imp.file)))).toEqual([]);
  });

  it('leaves which classes there are to show to `classesShown`: outside the simulation only the dials page, which leaves the secret one out, lists them all', () => {
    const lists = FILES.filter((f) => /\bCLASS_IDS\b|Object\.(keys|values|entries)\((CLASSES|CLASS_SKILLS)\)/.test(SOURCES[f]));
    expect(lists.filter((f) => !inGame(f) && !f.startsWith('src/dials/'))).toEqual([]);
    expect(SOURCES['src/ui/ClassSelect.tsx']).toContain('classesShown(game.save)');
  });

  it('keeps Preact out of the canvas renderer (src/render/), however far its imports reach', () => {
    const render = 'src/render/';
    const preactly = (imp: Import) => imp.spec.startsWith('preact') || !!imp.file?.endsWith('.tsx');
    const found: string[] = [];
    for (const start of FILES.filter((f) => f.startsWith(render))) {
      // Walk everything the file pulls in, remembering the way there for the message.
      const seen = new Map<string, string[]>([[start, [start]]]);
      const queue = [start];
      while (queue.length) {
        const at = queue.shift()!;
        for (const imp of GRAPH.get(at) ?? []) {
          const path = [...seen.get(at)!, imp.file ?? imp.spec];
          if (preactly(imp)) found.push(path.join(' -> '));
          else if (imp.file && !seen.has(imp.file)) {
            seen.set(imp.file, path);
            queue.push(imp.file);
          }
        }
      }
    }
    expect(found).toEqual([]);
  });

  it('reads the imports it checks', () => {
    // A guard on the parser: if it found nothing, every rule above would pass by default.
    const sim = GRAPH.get('src/game/sim.ts')!.map((i) => i.spec);
    expect(sim).toEqual(expect.arrayContaining(['./data', './run', './combat', './moves', './actions', './gear']));
    expect(GRAPH.get('src/ui/Sprite.tsx')!.map((i) => i.spec)).toContain('./sprites');
  });
});
