/** Approved Forged sheets keyed by their original URLs; loaded only when Enhanced graphics is selected. */

const originals = import.meta.glob<string>([
  './upgrades/{hero-knight,hero-spellwright,hero-hunter,hero-clown,pieces,pieces-clown,nav,nav-clown}.png',
  './upgrades/loops/*.webp',
  './meditation/{kn,sw,dh,cl}-*.png',
], { eager: true, query: '?url', import: 'default' });
const candidates = import.meta.glob<string>('./actors/forged/*.webp', { eager: true, query: '?url', import: 'default' });

/** An original URL remains the fallback if a separate surface has no candidate sheet. */
export function actorSheetOverrides(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [source, url] of Object.entries(originals)) {
    const parts = source.split('/');
    const folder = parts[2] === 'loops' ? 'skills' : parts[1];
    const file = parts[parts.length - 1].replace(/\.png$/, '.webp');
    const candidate = candidates[`./actors/forged/${folder}-${file}`];
    if (candidate) result[url] = candidate;
  }
  return result;
}
