/**
 * The simulation's shared types: stats, gear, the climber, the save, the run
 * (enemies, moves, effects, the log) and the game.
 */

import type { AlteredMoveId, ChestBonus, CooldownSkillId, NthSkillId, PactId, ShownPassiveId, StoneKind } from './data';

export type ClassId = 'knight' | 'spellwright' | 'hunter' | 'clown';
/** The four fighting stats: points, growth and gear all add to them. */
export type StatId = 'health' | 'armor' | 'power' | 'speed';
/** Stats that only take points and do not fight: wisdom (more experience) and luck (more gold and drops). See docs/wisdom-luck.md. */
export type BoonId = 'wisdom' | 'luck';
/** Everything the player can put a stat point into. */
export type PointId = StatId | BoonId;
/** Every stat gear can grant: the four core stats plus two gear-only ones. */
export type BonusStat = StatId | 'crit' | 'regen';
/** The three pieces of gear every climber owns. */
export type Piece = 'weapon' | 'offhand' | 'armor';
export type RoomType = 'gate' | 'combat' | 'corridor' | 'bridge' | 'treasure' | 'elite' | 'boss';
export type Phase = 'gate' | 'intro' | 'walk' | 'fight' | 'loot' | 'climb' | 'dead' | 'victory';
export type Outcome = 'fell' | 'retreated' | 'cleared';

export const STAT_IDS: StatId[] = ['health', 'armor', 'power', 'speed'];
export const BOON_IDS: BoonId[] = ['wisdom', 'luck'];
export const POINT_IDS: PointId[] = [...STAT_IDS, ...BOON_IDS];
export const BONUS_STATS: BonusStat[] = ['health', 'armor', 'power', 'speed', 'crit', 'regen'];
export const PIECES: Piece[] = ['weapon', 'offhand', 'armor'];

/**
 * Things gear does beyond raw stats (its forms' effects and its skill lines).
 * Each is a plain number that adds up across the pieces; what the number
 * means is noted on each.
 */
export interface Effects {
  /** Extra damage, as a share, for skills that fire on a cooldown. */
  spellPower: number;
  /** Share by which skill cooldowns are shortened. */
  haste: number;
  /** Share of health added to every ward the climber has: Ward Page's, Mirror Page's at the door and the most Lifebind builds. */
  wardBoost: number;
}

export type EffectId = keyof Effects;

export type GearStats = Partial<Record<BonusStat, number>>;

/** One step of a farming plan: gather `n` of `what` (a material, or 'gold' or 'xp') in `tower`; `got` so far. */
export interface PlanStep {
  id: number;
  what: string;
  n: number;
  got: number;
  tower: string;
}
/** A climber's farming plan (docs/specs/plan.md): the steps left, in order, and the slots it has. */
export interface Plan {
  steps: PlanStep[];
  /** Steps the plan can hold: the free ones and those bought with experience. */
  slots: number;
  /** Followed: the climbs go where the first step needs them, and the steps are counted. */
  on: boolean;
  /** The next step's id. */
  next: number;
  /** The steps finished so far, counted, and the last of them, for the toast that says so. */
  finished?: number;
  last?: { what: string; n: number; tower: string };
}

export interface Character {
  classId: ClassId;
  name: string;
  level: number;
  xp: number;
  /** Stat points the player has spent. */
  points: Record<PointId, number>;
  /** The skills in use: the class's five, and every alteration learned for them. */
  skills: string[];
  /**
   * The rank of each of the five skills, by skill id. One not named is at
   * rank 1. Replaced, never changed in place (`rankUp` makes a new object):
   * `heroStats` and the skill tips' cache (`common.tsx`) notice a rank-up by
   * the new object.
   */
  skillRanks: Readonly<Record<string, number>>;
  /** Trainings done: every one gave a skill point. What is not spent on ranks and alterations is free to spend. */
  trained: number;
  /** Ranks bought in each line of the gear (`GEAR_LINES`), by line id. */
  ranks: Record<string, number>;
  /** Each piece's tier (its look), bought with boss drops: each makes its lines bigger and opens the next band of their ranks. */
  tiers: Record<Piece, number>;
  /** Materials held, by material id. */
  mats: Record<string, number>;
  /** Kills of each monster since it last dropped its rare, for the guarantee. */
  dry: Record<string, number>;
  /** The Hunt: the rank of each perk bought, by perk id (`PERKS`). Replaced, never changed in place. */
  perks: Readonly<Record<string, number>>;
  /** Trophies held, by the monster kind that drops them (`TROPHIES`). They pay for perks and nothing else. */
  trophies: Record<string, number>;
  /** The rift: what it craves, its gauge and the warps it has readied (`rift.ts`). */
  rift: Rift;
  /** The gold this climber holds. Like everything here it is the climber's own: nothing moves between climbers. */
  gold: number;
  /** The tower this climber stands at. */
  towerId: string;
  /** This climber's own progress in every stage (`STAGES`): a tower opens for the climber who cleared the one before it. */
  towers: Record<string, TowerProgress>;
  /** The cleared towers the player has chosen to hunt in with this climber (docs/specs/perks.md): the next climb there seeks out the tainted. */
  hunt?: Record<string, boolean>;
  /** One-time milestones this climber has already been shown at the gate (see src/milestones.ts), and its other firsts: `meditated` once it has meditated (src/meditating.ts). */
  firsts?: string[];
  /** A tower this climber cleared for the first time that the player has not yet seen: the gate shows it (and what it opened) until they dismiss it or travel (`seeClear`). It holds nothing up. */
  newClear?: string;
  /**
   * The climber's offense on the sheet at its win over the final boss, kept when it was more than its class's
   * (`MOON_FROM`): the Blood Moon's slowing starts from it, so no hit falls as the moon rises (`moonMeasureOf`).
   */
  moonFrom?: number;
  /**
   * Set when the climber moves on by itself: from the gate of a tower it has cleared, the next climb sets off in
   * the tower that clear opened (`onwardTower` in `run.ts`). Unset, it farms the tower it stands at.
   */
  onward?: boolean;
  /** The farming plan (docs/specs/plan.md): steps of what to farm and how many, worked through in order (`plan.ts`). Missing until first used. */
  plan?: Plan;
  /** The Pentagram (docs/specs/blood-moon.md, B16): given when the Blood Moon rises, kept for good (`pentagram.ts`). */
  penta?: Penta;
  /** The alchemist (docs/specs/alchemy.md): knowledge, the potions on the shelf and those working. Missing until first used. */
  alchemy?: Alchemy;
  /** The merchant (docs/specs/merchant.md): his stall, when he is back, and how the climber's trades moved his prices. Missing until he first comes. */
  merchant?: Merchant;
  /** Game seconds this climber has spent climbing, live and away, counted since it was first kept (the act's ending shows it, blood-moon.md B22). Missing until the first climb ends. */
  climbed?: number;
  /** What this climber has done, for the end screen (`deedsOf` in character.ts): counted since it was first kept. Missing until the first. */
  deeds?: Deeds;
}

/** A climber's deeds: the counters the end screen shows (`src/endStats.ts`). Plain data; nothing in a fight reads them. */
export interface Deeds {
  /** The game seconds this climber had climbed when its deeds were first kept (0 for one counted from its first climb). */
  since: number;
  /** Climbs ended, attempts on a final boss counted, live and away. */
  climbs: number;
  /** Climbs that ended with the climber felled. */
  falls: number;
  kills: number;
  /** Tower bosses and final bosses felled. */
  bosses: number;
  /** Gold earned by climbing: kills, chests and floor rewards. */
  gold: number;
  chests: number;
  /** The hardest hit dealt, as the fights count it. */
  hit: number;
  /** Falls by the name of the monster that struck last. */
  fellTo: Record<string, number>;
  /** Each stage's first clear, by stage id: the game seconds climbed by then (`climbed`) and the climber's level. */
  at: Record<string, [climbed: number, level: number]>;
}

/** One side of a trade: a material by id, or gold, and how many. */
export interface TradeSide {
  mat: string;
  n: number;
}

/** What an offer is: he buys (gold for a material), sells (a material for gold), a swap, a rare find, or a clear-out. */
export const OFFER_KINDS = ['buys', 'sells', 'swap', 'find', 'clear'] as const;
export type OfferKind = (typeof OFFER_KINDS)[number];

/** One of the merchant's offers: a lot, whether it is still there (each is traded once; older saves may hold more), and the material whose price moves when it is traded. */
export interface MerchantOffer {
  id: number;
  kind: OfferKind;
  /** The material priced (what he buys or sells; for a swap, what you get). */
  mat: string;
  /** What the climber gives and gets for one lot. For `buys` and `sells` the gold is worked out from the price as it stands (`offerSides`); sold out, what it was traded at. */
  give: TradeSide[];
  get: TradeSide[];
  /** The visit's mood for `mat`: today's price against its usual price, before trading moved it; sold out, as it was traded. */
  mood: number;
  left: number;
}

/** The merchant of one climber (`merchant.ts`). Plain data, saved with the climber. */
export interface Merchant {
  /** His own luck, stepped by `randOf`, so a reload brings the same stall. */
  seed: number;
  /** Game seconds until he is back (0: he is here). */
  away: number;
  offers: MerchantOffer[];
  /** How the climber's trades moved each material's price (1: not at all), drifting back to 1 (`MARKET_MEMORY_HOURS`). */
  glut: Record<string, number>;
  /** Visits so far. */
  visits: number;
}

/** A climber's alchemy (`alchemy.ts`): plain data, by recipe id (`POTIONS`). */
export interface Alchemy {
  /** Condensed knowledge held. */
  know: number;
  /** Knowledge paid for and still condensing, one at a time; the first has `condenseLeft` game seconds to go. */
  condensing?: number;
  condenseLeft?: number;
  /** Potions on the shelf. */
  shelf: Record<string, number>;
  /** Game seconds of climbing each working potion has left. */
  active: Record<string, number>;
  /** Recipes kept up: the next is drunk when one runs out. */
  keep: Record<string, boolean>;
  /** Recipes in the book (discovered by research). Missing on a save from before the book: see `repairAlchemy`. */
  known?: string[];
  /** Research under way: the materials studied (one batch each) and the game seconds left. */
  research?: { mats: string[]; left: number; more?: number };
  /** What the last research found (recipe ids; empty when it found nothing), until the next starts. */
  found?: string[];
  /** The lasting gifts of the legendary finds researched (find ids, `BOONS`). */
  boons?: string[];
  /** The finds this climber has ever held (shown as "?" until then). */
  seen?: string[];
  /** The finds' own luck and clocks: game seconds of climbing in its tower until each next one, and how many were found. */
  finds?: { seed: number; due: Record<string, number>; n: number; last?: string };
  studied?: string[];
  /** The researches done, newest first (`JOURNAL_KEPT` at most): what was studied, the recipes and the additions it found. */
  journal?: { mats: string[]; found: string[]; adds: string[]; up?: Record<string, number> }[];
  /** Research passes each material has had: its gauge and tier (`researchTier`). Missing on a save from before the tiers: see `repairAlchemy`. */
  passes?: Record<string, number>;
  /** Research the same materials again when a research ends (`setRepeat`). */
  repeat?: boolean;
  /** Additions known (chest materials researched, `ADDITIONS`). */
  adds?: string[];
  /** The addition set on a recipe: every brew of it takes that chest material too. */
  plus?: Record<string, string>;
  /** Bottles on the shelf that carry an addition, by recipe and addition (they are counted in `shelf` too). */
  infused?: Record<string, Record<string, number>>;
  /** Game seconds of climbing each working addition has left, by recipe and addition. */
  plusActive?: Record<string, Record<string, number>>;
  /** The alchemist's upgrades, bought with what chests hold (`buyUpgrade`): levels of bellows, and stills beyond the first. */
  bellows?: number;
  stills?: number;
  /** Brews made of each recipe (its mastery). */
  brewed: Record<string, number>;
  /** The still: brews paid for and waiting, in order; the first is brewing, with `left` game seconds to go. */
  still: { id: string; left: number; plus?: string; steep?: boolean }[];
  /** Bumped when a potion starts or ends or a mastery is reached, so `heroStats` notices. */
  rev: number;
}

/** What a chest held (`openChest` in chest.ts): its gold (a jackpot counted), materials, a stone under the moon, and its bonus if it had one. */
export interface ChestLoot {
  gold: number;
  mats: Record<string, number>;
  stone?: { kind: StoneKind; tier: number };
  bonus?: ChestBonus;
  /** The recipe of the potion a bonus put on the shelf. */
  potion?: string;
}

/** A stone of power: its kind, tier (1 to `STONE_TIERS`) and four shards, each a colour (0 to `COLOURS` - 1, or `PRISM`). */
export interface Stone {
  id: number;
  kind: StoneKind;
  tier: number;
  shards: number[];
  /** In the junk box: it waits there, still in the pouch, until the junk is ground. */
  junk?: boolean;
}

/** The Pentagram: every stone held, which is set in each of its ten places, and the dust ground from stones. */
export interface Penta {
  stones: Stone[];
  /** The stone set in each place (`PLACES`), by id, or null. */
  board: (number | null)[];
  dust: number;
  /** The next stone's id. */
  next: number;
  /** Its own luck (stones found, colours recut), stepped like the save's seed (`randOf`). */
  seed: number;
  /** Bumped on every change, so what is worked out from it (`stonePowers`, `heroStats`) can be kept until then. */
  rev: number;
  /** Moon Chisels held: each carves one shard to a colour picked (`carve`). A chest's bonus under the moon. */
  chisels?: number;
  /** The player's switch: a stone that is spare as it drops is ground on the spot (`setAuto`, `findStone`). */
  auto?: boolean;
  /** What the last grind took, until dust is next spent (`undoGrind`). */
  ground?: Stone[];
  /** How the shards are turned to light the most (`settle`): an index into the turns of four shards per place,
   * kept with the shards they were worked out for, so they are searched for again only when those change. */
  turns?: { key: string; order: number[] };
  /** Soul power, from kills in the blood towers: it binds and rerolls pacts. Missing until the first. */
  soul?: number;
  /** The pacts offered by the demons that have answered, three each, with their rolls (0 the worst, 1 the best, per figure). */
  pacts?: Pact[];
  /** The pact bound now (one at a time), and how many binds have been made (the first is free). */
  bound?: PactId;
  binds?: number;
  /** How many of the demons that answered the player has seen on the Pacts tab (its dot). Missing for none. */
  seen?: number;
  /** The arrangement the last vision found (`seekVision`), until it is taken or let go: the stone for each place. */
  vision?: { board: (number | null)[] };
  /** What the last vision of the pacts found (`keepPactVision`): which pact and roll took the climber deepest. */
  pactVision?: PactVision;
}

/** A pact or roll the vision of the pacts weighs: a pact's own figures, or a reroll's waiting on offer. */
export interface PactChoice {
  id: PactId;
  q: number[];
  /** True for a reroll's figures on offer (`Pact.offer`), not yet kept. */
  offer: boolean;
}

/** What the vision of the pacts found for one choice: how much deeper a climb goes with it bound than with none. */
export interface PactWeighed extends PactChoice {
  /** Rooms a climb gains on average over no pact, climb by climb on the same dice (at a summit, the share of the boss's health). */
  gain: number;
  /** How far luck alone could move `gain` (its standard error). */
  error: number;
}

/** The last vision of the pacts: the place it was weighed in and every choice weighed there. */
export interface PactVision {
  tower: string;
  climbs: number;
  rows: PactWeighed[];
}

/** A pact a demon offers: which, and where each of its figures fell in its range. */
export interface Pact {
  id: PactId;
  q: number[];
  /** A reroll's figures, waiting for the player to keep them or go back to `q` (`keepRoll`, `dropRoll`). */
  offer?: number[];
}

/** What the rift asks for: `want` of a material the climber can spare. */
export interface Craving {
  id: string;
  want: number;
  /** Percent of the gauge it fills once fed. */
  fill: number;
}

/** The rift of one climber (docs/specs/time-magic.md). Plain data, saved with the climber. */
export interface Rift {
  /** Percent, 0 to 100: a full gauge readies a warp. */
  gauge: number;
  /** Warps readied and not yet activated. */
  warps: number;
  /** The rift's own luck, stepped by `randOf`: cravings come from it, so a reload brings the same ones. */
  seed: number;
  cravings: Craving[];
  /** Game seconds of climbing each resting place still waits before the rift craves there again (`restRift`). */
  resting: number[];
  /** Game seconds the running warp still gains beyond 1x, or null when none runs. */
  running: number | null;
}

/** The part of a climber the player is free to change back and forth: where the stat points go. */
export type Build = Pick<Character, 'points'>;

export interface TowerProgress {
  /** Highest floor reached (1-based), 0 if never entered. */
  best: number;
  cleared: boolean;
  lastDeath: { floor: number; room: number } | null;
  /** The summit only: attempts made on the final boss, the largest share of its health an attempt took (0 to 1) and the furthest phase reached (from 1). */
  attempts?: number;
  share?: number;
  phase?: number;
}

/**
 * One climb as the progress chart remembers it, kept in `save.climbs`. Written
 * by the UI when a climb ends (`recordClimb`), never read by the simulation.
 */
export interface ClimbRecord {
  /** The climb's number (`save.runCount` when it set off). */
  n: number;
  classId: ClassId;
  towerId: string;
  /** The climber's level when the climb set off. */
  level: number;
  outcome: Outcome;
  /** How deep the climb got, in rooms, counted as forecasts count it: a cleared tower is all its rooms. */
  depth: number;
  /** Floor reached, 1-based, and the room it ended in. */
  floor: number;
  roomName: string;
  /** The enemy that felled the climber, if one did. */
  foe: string | null;
  /** Seconds of game time the climb lasted. */
  time: number;
  /** Gold picked up plus the floor reward. */
  gold: number;
  xp: number;
  kills: number;
  newBest: boolean;
  /** A short fingerprint of the build it ended with, to mark where the build changed. */
  build: string;
  /**
   * A climb that did not end in play: the game closed under it (it ends where it stood, `resumeClimb`), or one of
   * the climbs time away with the game closed was paid from (`payAbsence`). Shown as such, and a closed one is left
   * out of the averages (R2 ux T2).
   */
  ended?: 'closed' | 'away';
}

export interface Save {
  version: 25;
  classId: ClassId | null;
  /** The climbers, one a class. Gold, towers and every other kind of progress are each climber's own (docs/specs/character-progress.md). */
  chars: Record<ClassId, Character>;
  /**
   * The account record: for each stage (`STAGES`), the classes whose climber
   * has cleared it. Written when a climber clears one (`noteCleared`), never
   * taken back, and the only thing that counts across climbers; ask it with
   * `clearedBy`.
   */
  cleared: Record<string, ClassId[]>;
  runCount: number;
  speed: number;
  seed: number;
  /** The last climbs, oldest first, at most `CLIMBS_KEPT` for each class in each tower. */
  climbs: ClimbRecord[];
  /** The climb that was underway when the game last saved, if one was: written by the page as it saves, read once as it loads. */
  underway?: Underway;
  /**
   * The classes that join later (`joins` on the class) whose card the player has seen on the class select since it
   * opened to them (`newClassWaiting`). Missing until the first; no migration, since missing means none seen.
   */
  classesSeen?: ClassId[];
  /**
   * The secret classes the player has found (`joins: 'found'`): the player's, not a climber's, and never taken back. It
   * is kept through a progress reset and a save loaded in this one's place. Missing until the first; no migration,
   * since missing means none found.
   */
  found?: ClassId[];
}

export interface Enemy {
  type: string;
  name: string;
  elite: boolean;
  boss: boolean;
  hp: number;
  maxHp: number;
  power: number;
  /** The usual enemy hit at this depth (base power × USUAL_HIT): a hit this big counts as HIT_SIZE against armor. */
  scale: number;
  /** How big that usual hit counts against armor at this depth (`hitSize`); missing in older saves, where it was HIT_SIZE. */
  heft?: number;
  /** Seconds this enemy has been fighting. The hard enrage counts from here, and nothing sets it back. */
  age: number;
  /** When its fury was last knocked out of it (Shield Bash), in `age` seconds: fury counts from here. Missing until then. */
  calmed?: number;
  /** Swings made enraged (past `ENRAGE_AFTER`): each doubles the hit. Missing until the first. */
  rage?: number;
  armor: number;
  interval: number;
  timer: number;
  stun: number;
  /** Seconds after a stun wears off in which a new one does not take (`STUN_GUARD`); missing in older saves. */
  steady?: number;
  slow: number;
  venom: boolean;
  /** Seconds left of War Cry: the enemy deals less damage meanwhile. */
  weak: number;
  /** Seconds left of Rend's open wound: the enemy takes more damage meanwhile. */
  open: number;
  /** Seconds left frozen by Glacial Tomb. The stun does the holding; this only says how it looks. */
  frozen: number;
  /** Seconds left seared by Ember Glyph, a Hallowed Bolt or a Custard Pie, which holds off the Beacon's mending. */
  sear?: number;
  /** Custard in its eyes (Custard Pie): its next blow misses, and wipes them clear. */
  blind?: boolean;
  /** Its last blow missed through custard, so its next one does not, whatever is in its eyes: never two misses in a row. */
  wary?: boolean;
  /**
   * How its last swing ended, when a gag had it end some other way than on the climber, for the room to draw: wide of
   * him through custard, or on his whoopee cushion. (A moon move made in a blow's place is a swing too, and neither.)
   */
  swung?: 'wide' | 'cushion';
  /** Seconds left lying where it slipped on a Banana Peel, taking more from everything. The stun does the holding. */
  down?: number;
  /** Health mended and not yet shown, so the floating number comes once a second. */
  mended?: number;
  /** Burning (Wildfire): damage per tick, ticks left, seconds to the next tick. Ignores armor. */
  burn: Dot | null;
  xp: number;
  gold: number;
  /** Touched by the thing beneath (docs/specs/perks.md): stronger, drops its kind's trophy, and the Hunt's perks act against it. Missing on an ordinary monster. */
  tainted?: boolean;
  /** Met in a tower of the Blood Moon (docs/specs/blood-moon.md, B6): the Hunt's perks act against it as against the tainted, and it drops no trophy. Missing elsewhere. */
  moon?: boolean;
  /** The final boss itself (docs/specs/final-boss.md), and the phase it is in, from 1. Missing on every other enemy. */
  final?: boolean;
  phase?: number;
  /** The final boss's echoed blow still to land (phase 5): when, in run seconds. */
  echoAt?: number;
  /** The final boss: blows it has struck in its phase so far. A phase's own pressure grows with each, for a climber without its keystone. */
  press?: number;
  /** A member of a pack (docs/specs/blood-moon.md, B9): its own number for the room's view, which follows it as it steps forward. Missing on a monster met alone. */
  uid?: number;
  /** A pack member's part of what a lone monster pays and drops: its share of health, times `PACK_PAY`. Missing means all of it. */
  part?: number;
  /** A pack's lead while it waits in the room's queue: the others that come in with it (`Run.pack` once it steps up). */
  with?: Enemy[];
  /** Blows a moon-touched monster has struck, which its moon move counts (`MOON_MOVES`). Missing until the first. */
  blows?: number;
  /** A moon-touched monster's charged blow (Anchor Throw, Stare) is under way and lands when its timer runs out. */
  charging?: boolean;
  /** Seconds left turned to stone (Petrify): its armor counts `n.armor` times. */
  stone?: number;
  /** How many times a moon move that comes once (or at a few marks of health) has come: Split, Reknit, the bosses'. */
  moved?: number;
  /** Mirror has thrown a shard back since this monster's last blow. */
  mirrored?: boolean;
  /** A monster's own summons (Toll for the Pack, Brood, Crown of Chains, Call): it pays and drops nothing. */
  summoned?: boolean;
  /** One of the shards the Eclipse withdraws behind (blood-moon.md, B21): its glass throws nothing back (no Mirror). */
  veil?: boolean;
  /** A pack member's blows struck, and times it was hurt, while it stood behind the one in front (the room replays them). */
  swings?: number;
  hurts?: number;
}

/** Damage that keeps landing once a second for a few seconds. */
export interface Dot {
  dmg: number;
  ticks: number;
  next: number;
}

export type FxKind = 'dmg' | 'big' | 'crit' | 'hurt' | 'block' | 'heal' | 'ward' | 'gold' | 'poison' | 'burn' | 'status';

/** A short-lived floating number / word in the room view. */
export interface Fx {
  id: number;
  target: 'hero' | 'enemy';
  kind: FxKind;
  text: string;
  /** Run time (seconds) at which it appeared. */
  at: number;
}

/**
 * A move the climber just made: the plain attack, every skill that fires (on
 * a cooldown or every so many hits, read from the skills' kinds in data.ts),
 * the alterations that change how a skill's move looks (Cleave with Rend is
 * a 'rend'), the passives that show themselves when they work (Pratfall's fall),
 * and the block a raised Bulwark makes. The room view plays the matching
 * class animation for it; the simulation itself never reads these back.
 */
export type ActKind = 'attack' | 'block' | CooldownSkillId | NthSkillId | AlteredMoveId | ShownPassiveId;

export interface Act {
  id: number;
  kind: ActKind;
  /** Run time (seconds) at which it happened. */
  at: number;
  /** An echo of the move (the Needle's rule): drawn again in glass, without the climber moving. */
  echo?: boolean;
}

/** A skill's echo, waiting to land (the Needle's rule), or a move that comes a moment after the one that began it (Encore's second pie). */
export interface Echo {
  skill: string;
  /** Run time at which it lands. */
  at: number;
}

export interface LogLine {
  id: number;
  text: string;
  tone: 'plain' | 'good' | 'bad' | 'gold';
  /** A routine line (an ordinary kill) that only repeats what the scene and the tallies already show. */
  minor?: boolean;
  /** Its first number is an amount of the climber's damage ('dmg') or of its health ('hp'): the feed shows it on the climber's scale (`shown.ts`). */
  unit?: 'dmg' | 'hp';
  /** Run time (seconds) it was said, and the number of the enemy in front then (`Enemy.uid`): the feed dims what is past. */
  at?: number;
  foe?: number;
}

export interface LastHit {
  enemy: string;
  enemyType: string;
  damage: number;
  blocked: number;
}

/** Summary of the climb that just ended, shown at the gate. */
export interface RunResult {
  outcome: Outcome;
  runNumber: number;
  /** Floor reached, 1-based. */
  floor: number;
  roomName: string;
  /** How deep the climb got, in rooms, as forecasts count it (a cleared tower is all its rooms). */
  depth: number;
  lastHit: LastHit | null;
  time: number;
  kills: number;
  xp: number;
  /** Gold picked up during the climb. */
  gold: number;
  /** Bonus gold paid for the floor reached. */
  reward: number;
  /** Materials gathered on the climb, by material id. */
  mats: Record<string, number>;
  /** Trophies taken from the tainted on the climb, by monster kind. */
  trophies: Record<string, number>;
  /** Where the climb was: a tower, or the summit for an attempt on the final boss. */
  towerId: string;
  /** For an attempt on the final boss: the share of its health taken (0 to 1) and the phase reached (from 1). */
  final?: { share: number; phase: number };
  /** This climb beat a floor no earlier climb had beaten. */
  newBest: boolean;
  /** For a clear: the share of the climber's health left as the boss fell (the clear card names the moment). */
  hpLeft?: number;
  /** The climb was underway when the game closed, and ended where it stood when it opened again (`resumeClimb`). */
  left?: boolean;
}

/**
 * A climb underway, as it stood when the game last saved (`underwayOf`): the
 * page writes it beside the save so that a climb the game closed on is not
 * lost, and ends it where it stood when the game opens again (`resumeClimb`).
 */
export interface Underway {
  towerId: string;
  /** The climb's number (`save.runCount` when it set off). */
  n: number;
  /** How it ends: a fall or a clear the game closed on while it was shown, or else where it stood. */
  outcome: Outcome;
  /** Floor and room, 0-based, and the depth in rooms as forecasts count it. */
  floor: number;
  room: number;
  depth: number;
  /** Floors beaten before it set off. */
  beatenBefore: number;
  /** The climber's level when it set off. */
  level: number;
  time: number;
  kills: number;
  xp: number;
  gold: number;
  mats: Record<string, number>;
  trophies: Record<string, number>;
  lastHit: LastHit | null;
}

/** An enemy that just died, kept briefly so the room can play its death. */
export interface Dying {
  id: number;
  type: string;
  elite: boolean;
  boss: boolean;
  at: number;
  /** Where it stood: 0 in front, 1 and 2 behind it in a pack. Missing means in front. */
  slot?: number;
}

export interface Run {
  towerId: string;
  /** The climb's own seed, set as it begins: each room's luck starts from it. */
  luck?: number;
  /** Floors beaten by earlier climbs when this one started: the personal best this climb is measured against. */
  beatenBefore: number;
  /** 0-based floor index. */
  floor: number;
  /** Index into the floor's room path. */
  room: number;
  phase: Phase;
  /** Seconds left in the current timed phase. */
  timer: number;
  phaseDuration: number;
  hp: number;
  ward: number;
  /** Poison currently eating at the climber: damage per second and seconds left. */
  poison: { dps: number; time: number; from: string; fromType: string; stacks?: { dps: number; time: number }[]; /** The final boss's Venom: a phase's own harm, which no ward or Iron Will meets (only Clean Blood). */ final?: boolean; /** Laid on without Clean Blood: while it runs, no healing takes (`healHero`). */ sours?: boolean } | null;
  /** Skill echoes still to land (the Needle's rule), and Encore's second pie. */
  echoes?: Echo[];
  /** The Needle's glass shield: Bulwark's echo, halving the next hit. */
  glassGuard?: boolean;
  /** A whoopee cushion lies in front of the climber (Human Cannonball's landing): the next blow lands on it, softened, and startles the enemy. */
  cushion?: boolean;
  /** How near the climber is to the next Pratfall, 0 to 1: every blow that custard did not turn brings it nearer. */
  trip?: number;
  /** The crowd is with the climber after a Pratfall: the next gag that strikes is a sure crit. */
  tada?: boolean;
  /** Progress to the next basic hit, 0..1. */
  swing: number;
  hits: number;
  /** The plain hits the climb's swings have stood for (`swingOf`): what comes every nth hit counts these. Missing until the first swing; the same as `hits` under the knee. */
  plain?: number;
  /** Hits counted towards the next Cleave (a form can bring it a fraction of a hit sooner). Missing in older saves. */
  cleave?: number;
  cds: Record<string, number>;
  /** Seconds the climber still stands on Hallowed Ground. Missing elsewhere. */
  hallowed?: number;
  /** Seconds Quickened Ink still hurries the other spells. Missing in older saves. */
  quick?: number;
  bulwark: boolean;
  /** Blows the raised Bulwark still holds after the next, and the fraction carried to the next raise (`bulwarkBlows` need not be whole). Missing in older saves. */
  bulwarkHolds?: number;
  bulwarkCarry?: number;
  /** Last Stand, or the Clown Car, has saved the climber already on this floor. */
  lastStand: boolean;
  enemy: Enemy | null;
  /**
   * The rest of the pack fighting beside the enemy in front, nearest first (docs/specs/blood-moon.md, B9): each
   * strikes on its own timer, and the next steps up when the one in front falls. Missing outside a pack.
   */
  pack?: Enemy[];
  /** Pack members felled behind the one in front in this room (by a sweep or a burn): counted with `roomIndex`. */
  backKills?: number;
  /** Counts the blows struck by pack members behind the one in front, for the room's sounds. */
  packSeq?: number;
  /** Counts the moon moves made in the room (`MOON_MOVES`), for its sounds. */
  moonSeq?: number;
  /** The last moon move made, for its effect: the monster's type and `uid`, and whether it was a charged blow landing, and which of its moves when it has more than one (the Eclipse's `ECLIPSE`). */
  moonBy?: { type: string; uid?: number; landed?: boolean; move?: string };
  /** Moon moves on the climber: Hex Flame's mark (the next blow lands harder), and seconds left of Web (slower swings), Coil (no swings) and the Red Beam's burn (a share of health a second). */
  hex?: boolean;
  web?: number;
  coil?: number;
  beam?: { share: number; time: number; from: string; fromType: string };
  dying: Dying | null;
  queue: Enemy[];
  /** The Bloodstone: what is still owed of blows taken, bleeding out a second at a time; forgiven when the room is cleared or Last Vigil holds. */
  bleed?: { dps: number; time: number }[];
  /** The bound pact's clock (Dirge, Undertow, Judgement, Stillness): seconds since it last struck. */
  pactClock?: number;
  /** Requiem's speed: seconds left of it. Tidebound: rooms cleared above half health this climb. */
  requiem?: number;
  tide?: number;
  /** The Soulstone: elites and bosses slain on this climb, each giving it health and power until the climb ends. */
  souls?: number;
  /** What the last chest opened on this climb held, for the room to show (`openChest`). */
  chest?: ChestLoot;
  /** The sum of the chances of a bonus the chests opened on this climb had: what time away draws its bonuses from. */
  bonusChance?: number;
  /** Stones of power found on this climb. */
  stones?: number;
  /**
   * What this climb's ordinary kills (not its boss) were worth to the Pentagram: the sum of each kill's chance of a
   * stone (elites counted), and the soul power gained. What time away pays stones and soul by (`payAbsence`), the
   * boss being paid kill by kill apart.
   */
  stoneChance?: number;
  soul?: number;
  roomTotal: number;
  roomIndex: number;
  time: number;
  kills: number;
  gold: number;
  xp: number;
  /** Materials gathered on this climb, by material id. */
  mats: Record<string, number>;
  /** Trophies taken from the tainted on this climb, by monster kind. */
  trophies: Record<string, number>;
  /** This climb is a hunt: the tainted come up, and ordinary kills drop no common materials. Set as the climb begins. */
  hunt?: boolean;
  /** An attempt on the final boss: the tower to go back to when it ends. Missing on a climb. */
  backTo?: string;
  /** Seconds the climber is still stunned (the final boss's Toll): no swings and no skills meanwhile. */
  stunned?: number;
  /** Last Vigil has saved the climber already in this room. */
  vigil?: boolean;
  /** Seconds no blow can land on the climber (Last Vigil's ward). */
  safe?: number;
  /** The furthest phase of the final boss this attempt reached, from 1, and the largest share of its health taken. */
  finalPhase?: number;
  finalShare?: number;
  log: LogLine[];
  fx: Fx[];
  /** Recent moves by the climber, oldest first. */
  acts: Act[];
  /** Numbers the moves, so two in a row can alternate their animation. */
  actSeq: number;
  seq: number;
  lastHit: LastHit | null;
  /** The previous climb's summary while waiting at the gate. */
  result: RunResult | null;
  /**
   * For each monster kind with a rare that was killed on this climb: the kills, and the sum of the rare's chance
   * at each (floor, elite and luck counted; `dropMaterials`). What time away pays rares by (`payAbsence`).
   */
  odds?: Record<string, [kills: number, chance: number]>;
  /** Counters the UI watches to replay attack / hurt animations. */
  heroHurtSeq: number;
  enemyAttackSeq: number;
  enemyHurtSeq: number;
  leveledAt: number;
}

export interface Game {
  save: Save;
  run: Run | null;
  /**
   * Real seconds since the player was last seen, set by the game loop and
   * never saved (docs/specs/idle.md). Unset means present: forecasts, the
   * bot and tests leave it so. Earnings fall with it (`earnRate`).
   */
  away?: number;
}

export interface HeroStats {
  maxHp: number;
  /** What a hit of its plain damage is times on the fights' damage scale (`realPower`). 1 when unset. */
  dmgScale?: number;
  /** What the armor weighs against a hit (`blockShare`): the plain total, where `armor` is the small number the climber has (`realArmor`). Missing: the armor itself. */
  armorWeight?: number;
  /** What its health is of its plain total on the fights' scale (`realHealth`): what turns an amount of damage dealt into health (Siphon Verse, Blood Tithe). 1 when unset. */
  hpScale?: number;
  armor: number;
  power: number;
  speed: number;
  /** How many times faster skills recharge thanks to speed: the square root of speed over the class's base speed. */
  tempo: number;
  /** Chance in percent that a hit deals double damage. */
  crit: number;
  /** What crit past its cap adds to a crit's multiple (`CRIT_OVER` a point over `MAX_CRIT`). */
  critOver: number;
  /** Health restored per second while climbing. */
  regen: number;
  /** What the gear does beyond stats. */
  fx: Effects;
  /** The climber's skill ranks, by skill id (one not named is at rank 1). */
  ranks: Record<string, number>;
}
