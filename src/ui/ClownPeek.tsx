/**
 * The peek (store/peek.ts, docs/specs/clown.md): the secret climber looking up over the foot of the main screen, with
 * his gloves on its edge. Clicked, he leaps out whole and takes a bow, and a bubble says who he is. Only he takes
 * clicks: whatever is beside and behind him can be pressed as ever.
 */

import { CLASSES } from '../game/data';
import { BOW_SECONDS, PEEK_ACTS, PEEK_SECONDS, catchPeek, ui } from '../store';
import { Confetti } from './Confetti';
import { HeroFigure } from './HeroFigure';
import { Sprite } from './Sprite';
import { css } from './css';
import type { Layout } from './stage';

/** His box in design pixels: a whole multiple of his 32px grid, large enough that his head alone is more than a thumb's size. */
const SIZE = 128;
const BUBBLE_W = 310;
/** Kept clear at the game's edges, and at the right of the wide stage's foot, where the map key's button is. */
const EDGE = 16;
const KEY_W = 150;

/** Where along the foot of the game he may come up: the least and the most his box's left edge may be. */
function room({ portrait, side, width, stageW }: Layout): [number, number] {
  // On its side a phone has the start button along the stage's foot: he comes up under the panel beside it.
  if (side) return [stageW + EDGE, width - SIZE - EDGE];
  if (portrait) return [EDGE, width - SIZE - EDGE];
  return [EDGE, stageW - SIZE - KEY_W];
}

/** One of his gloves, resting on the edge: 8 by 5 of his own pixels. */
function Glove({ hand }: { hand: 'left' | 'right' }) {
  return (
    <svg class={`peek-glove ${hand}`} viewBox="0 0 8 5" width={SIZE / 4} height={(SIZE * 5) / 32} aria-hidden="true">
      <path fill="#e4dff4" d="M2 0h4v1h1v1h1v3h-8v-3h1v-1h1z" />
      <path fill="#ffffff" d="M2 0h4v1h1v2h-6v1h-1v-2h1v-1h1z" />
      <path fill="#bab5d6" d="M7 3h1v2h-2v-1h1z" />
      <path fill="#68628c" d="M2 1h1v3h-1zM5 1h1v3h-1z" />
    </svg>
  );
}

export function ClownPeek() {
  const peek = ui.peek;
  if (!peek) return null;
  const { heroName, name } = CLASSES.clown;
  const { caught, acts } = peek;
  const [from, to] = room(ui.layout);
  const left = Math.round(from + peek.x * (to - from));
  // Over his head, as far as the game's edges let it.
  const bubble = Math.max(EDGE, Math.min(left + (SIZE - BUBBLE_W) / 2, ui.layout.width - BUBBLE_W - EDGE)) - left;
  return (
    <div class={`clown-peek ${caught ? 'caught' : ''}`} style={css({ left, width: SIZE, height: SIZE, '--stay': `${caught ? BOW_SECONDS : PEEK_SECONDS}s` })}>
      {caught && <Confetti />}
      <div class="peek-body">
        {/* The whole of him, out of sight until he is caught, so he is there in the frame he leaps in. */}
        <HeroFigure classId="clown" size={SIZE} act={PEEK_ACTS[acts - 1]?.act ?? null} actId={acts} />
        {!caught && <Sprite name="clownBody" size={SIZE} />}
        {!caught && <Sprite name="clownHead" size={SIZE} />}
        {!caught && <Sprite name="clownHat" size={SIZE} class="peek-hat" />}
        {!caught && <button type="button" class="peek-hit" aria-label="Someone peeking up" data-track="peek" onClick={catchPeek} />}
      </div>
      {!caught && <Glove hand="left" />}
      {!caught && <Glove hand="right" />}
      {caught && (
        <div class="peek-bubble" role="status" style={css({ left: bubble, width: BUBBLE_W, '--tail': `${SIZE / 2 - bubble}px` })}>
          Honk! You found {heroName} the {name}. Climb as him from Settings, Change class.
        </div>
      )}
    </div>
  );
}
