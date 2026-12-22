/**
 * `Hold` and `Keep`: components that stop their children redrawing until their inputs
 * change.
 */

import { Component } from 'preact';
import type { ComponentChildren } from 'preact';

/**
 * Keeps its children exactly as they were while `hold` is true, and catches
 * up as soon as it is let go. The game redraws the whole page every frame
 * while a climb moves, so parts that did not change are worth skipping: the
 * camera layer that is out of view, and the planner while its inputs are the same.
 */
export class Hold extends Component<{ hold: boolean; children: ComponentChildren }> {
  shouldComponentUpdate(next: { hold: boolean }) {
    return !next.hold;
  }
  render() {
    return this.props.children;
  }
}

/**
 * Keeps its children as they were until one of `deps` changes (compared with
 * `===`), like Hold for parts that only depend on a few inputs: the room's
 * scenery, the minimap, the tower map. Put `changeCount()` in `deps` so player
 * actions and tips still reach it.
 */
export class Keep extends Component<{ deps: unknown[]; children: ComponentChildren }> {
  shouldComponentUpdate(next: { deps: unknown[] }) {
    const a = this.props.deps;
    const b = next.deps;
    return a.length !== b.length || a.some((v, i) => v !== b[i]);
  }
  render() {
    return this.props.children;
  }
}
