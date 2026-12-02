import type { ComponentChildren } from 'preact';
import type { Act, ClassId } from '../game/types';
import { Sprite } from './sprites';
import { css } from './css';

/** A sprite centred on its anchor point. */
function Bit({ name, size, class: cls }: { name: string; size: number; class?: string }) {
  return (
    <div class={`bit ${cls ?? ''}`} style={css({ left: -size / 2, top: -size / 2, width: size, height: size })}>
      <Sprite name={name} size={size} />
    </div>
  );
}

/** Red motes drawn out of the enemy and back to the caster (Siphon Verse). */
function Siphon() {
  return (
    <div class="fx at-enemy w-siphon">
      {[0, 1, 2].map((i) => (
        <div key={i} class={`mote m${i}`}>
          <i />
        </div>
      ))}
    </div>
  );
}

/** The spellwright's basic attack: a bolt thrown from the book, bursting on the enemy. */
function Bolt({ alt }: { alt: boolean }) {
  return (
    <>
      <div class={`fx at-book w-bolt ${alt ? 'alt' : ''}`}>
        <div class="arc">
          <Bit name="bolt" size={72} />
        </div>
      </div>
      <div class="fx at-enemy w-pop">
        <Bit name="burst" size={120} />
      </div>
    </>
  );
}

/**
 * The one-shot effect for a single move. Mounted when the move happens and
 * left to play out; every animation here ends invisible.
 */
function ActFx({ classId, act, siphon }: { classId: ClassId; act: Act; siphon: boolean }) {
  const alt = act.id % 2 ? 'alt' : '';
  let body: ComponentChildren = null;
  switch (act.kind) {
    case 'attack':
      body =
        classId === 'knight' ? (
          <div class={`fx at-enemy k-slash ${alt}`}>
            <Bit name="slash" size={132} />
          </div>
        ) : (
          <Bolt alt={alt !== ''} />
        );
      break;

    /* ---- knight ---- */
    case 'cleave':
      body = (
        <div class="fx at-enemy k-cleave">
          <div class="line" />
          <Bit name="slash" size={250} class="arc ghost" />
          <Bit name="slash" size={250} class="arc" />
        </div>
      );
      break;
    case 'bash':
      body = (
        <div class="fx at-enemy k-bash">
          <div class="ring" />
          <Bit name="impact" size={170} class="pow" />
        </div>
      );
      break;
    case 'block':
      body = (
        <div class="fx at-guard k-block">
          <Bit name="bulwark" size={132} class="barrier" />
          <Bit name="impact" size={110} class="clang" />
        </div>
      );
      break;
    case 'rend':
      body = (
        <div class="fx at-enemy k-rend">
          {[0, 1, 2].map((i) => (
            <div key={i} class={`gash g${i}`}>
              <Bit name="gash" size={150} />
            </div>
          ))}
          <div class="drops" />
        </div>
      );
      break;
    case 'warcry':
      body = (
        <div class="fx at-head k-cry">
          {[0, 1, 2].map((i) => (
            <i key={i} class={`wave w${i}`} />
          ))}
          <div class="breath" />
        </div>
      );
      break;
    case 'secondwind':
      body = (
        <div class="fx at-feet k-wind">
          <Bit name="rune" size={210} class="ring" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} class={`gust g${i}`} />
          ))}
          {[0, 1, 2].map((i) => (
            <div key={i} class={`plus p${i}`}>
              <Sprite name="secondwind" size={40} />
            </div>
          ))}
        </div>
      );
      break;

    /* ---- spellwright ---- */
    case 'ember':
      body = (
        <div class="fx at-ground w-ember">
          <div class="glyph">
            <Bit name="rune" size={230} />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} class={`flare f${i}`}>
              <Sprite name="flame" size={i === 1 ? 150 : 104} />
            </div>
          ))}
          <div class="cinders" />
        </div>
      );
      break;
    case 'frost':
      body = (
        <div class="fx at-enemy w-frost">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} class={`shard s${i}`}>
              <Sprite name="shard" size={56} />
            </div>
          ))}
          <Bit name="frost" size={150} class="crystal" />
          <div class="flakes" />
        </div>
      );
      break;
    case 'meteor':
      body = (
        <div class="fx at-enemy w-meteor">
          <div class="fall">
            <div class="trail" />
            <Bit name="flame" size={120} class="rock" />
          </div>
          <Bit name="impact" size={210} class="boom" />
          <div class="embers" />
        </div>
      );
      break;
    case 'tomb':
      body = (
        <div class="fx at-enemy w-tomb">
          <Bit name="rune" size={200} class="seal" />
          <div class="slab" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} class={`shard s${i}`}>
              <Sprite name="shard" size={48} />
            </div>
          ))}
        </div>
      );
      break;
    case 'ward':
      body = (
        <div class="fx at-feet w-ward">
          <div class="glyph">
            <Bit name="rune" size={220} />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} class={`orbit o${i}`}>
              <div class="leaf">
                <Sprite name="page" size={30} />
              </div>
            </div>
          ))}
        </div>
      );
      break;
    case 'storm':
      body = (
        <div class="fx at-enemy w-storm">
          <div class="sky" />
          <div class="strike-bolt">
            <Sprite name="lightning" size={170} />
            <Sprite name="lightning" size={170} />
            <Sprite name="lightning" size={170} />
          </div>
          <Bit name="impact" size={150} class="zap" />
        </div>
      );
      break;
    default:
      return null;
  }
  const drains = siphon && (act.kind === 'attack' || act.kind === 'ember' || act.kind === 'frost' || act.kind === 'storm' || act.kind === 'meteor' || act.kind === 'tomb');
  return (
    <>
      {body}
      {drains && <Siphon />}
    </>
  );
}

interface ClassFxProps {
  classId: ClassId;
  acts: Act[];
  /** Siphon Verse is equipped: damaging moves also draw health back. */
  siphon: boolean;
  /** Height of the middle of the enemy above the bottom of the room. */
  enemyY: number;
}

/** Every move effect currently playing in the room, in room coordinates. */
export function ClassFx({ classId, acts, siphon, enemyY }: ClassFxProps) {
  return (
    <div class={`class-fx ${classId}`} style={css({ '--ey': enemyY })}>
      {acts.map((act) => (
        <ActFx key={act.id} classId={classId} act={act} siphon={siphon} />
      ))}
    </div>
  );
}
