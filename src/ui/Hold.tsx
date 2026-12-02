import { Component } from 'preact';
import type { ComponentChildren } from 'preact';

/**
 * Keeps its children exactly as they were while `hold` is true, and catches
 * up as soon as it is let go. The game redraws the whole page every frame
 * while a climb moves, so parts that did not change are worth skipping: the
 * camera layer that is out of view, and panel tabs whose inputs are the same.
 */
export class Hold extends Component<{ hold: boolean; children: ComponentChildren }> {
  shouldComponentUpdate(next: { hold: boolean }) {
    return !next.hold;
  }
  render() {
    return this.props.children;
  }
}
