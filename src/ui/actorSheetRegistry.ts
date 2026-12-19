/** Approved actor atlas addresses; Classic uses original sheets and Enhanced swaps them after the lazy registry loads. */
let overrides: Readonly<Record<string, string>> = {};

export function setActorSheetOverrides(next: Readonly<Record<string, string>> = {}) {
  overrides = next;
}

export function actorSheetUrl(source: string): string {
  return overrides[source] ?? source;
}
