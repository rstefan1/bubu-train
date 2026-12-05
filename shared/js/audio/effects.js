/**
 * @file The game's sound effects: a mission won, the stars, a gentle
 * "oops", a button click, the fanfares, the station chime, and the sounds
 * of the missions (things collected, a camera, a match, the wind…).
 *
 * The bell-like sounds are played on the same music box and hand bell as
 * the carols, so they all belong to one family; the others are made of
 * short puffs of filtered noise. A recording registered with an effect's
 * name (e.g. "success") is played instead, if there is one.
 *
 * What makes them sound finished, as in a professional game:
 *
 *   variation   every time a sound plays, its pitch and volume change a
 *               tiny bit at random, so a sound heard twenty times in a row
 *               never sounds mechanical;
 *   balance     the first time sound is allowed, every effect is rendered
 *               once, silently, and its loudness measured; each one is then
 *               scaled so that all have the loudness written in MIX —
 *               the mix is decided in one table, not by guessing volumes;
 *   panning     a sound can come from where it happens on screen (left or
 *               right speaker);
 *   ducking     the important sounds lower the music for a moment.
 */

import { churchBell, freqOf, handBell, musicBox, stationChime } from './instruments.js';

/**
 * A melody for the music box: [note, start beat, length in beats].
 * @typedef {Array<[string, number, number]>} Phrase
 */

/** A quick rising arpeggio: the mission is won. @type {Phrase} */
const SUCCESS = [['C5', 0, 1], ['E5', 1, 1], ['G5', 2, 1], ['C6', 3, 3]];
/** The high bell of each star, rising (first, second, third). */
const STAR_NOTES = ['E6', 'G6', 'C7'];
/** Two soft falling notes, low and quiet: not a buzzer. @type {Phrase} */
const OOPS = [['E4', 0, 1], ['C4', 1, 2]];
/** End of a chapter: a small fanfare. @type {Phrase} */
const CHAPTER = [
  ['G4', 0, 1], ['C5', 1, 1], ['E5', 2, 1], ['G5', 3, 2],
  ['E5', 5, 1], ['G5', 6, 4],
];
/** End of the journey: a longer fanfare, with the bells joining in. @type {Phrase} */
const FINALE = [
  ['C5', 0, 1], ['E5', 1, 1], ['G5', 2, 1], ['C6', 3, 2],
  ['G5', 5, 1], ['C6', 6, 1], ['E6', 7, 2],
  ['D6', 9, 1], ['C6', 10, 1], ['G5', 11, 1], ['C6', 12, 4],
];
/** The ladder of notes a run of things collected climbs (a pentatonic scale). */
const COLLECT = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7'];
/** A run of collected things ends after this pause (seconds): back to the first note. */
const COLLECT_RUN = 2.5;

/**
 * The mix: how loud every effect is, in decibels around the reference
 * (0 dB = as loud as the "mission won" sound). Quiet, frequent sounds sit
 * low; the big moments sit high.
 * @type {Record<string, number>}
 */
const MIX = {
  // the interface: discreet
  click: -12, tock: -8,
  // small feedback, heard often
  collect: -3, oops: -5, star: -2, chirp: -8, crunch: -10, shovel: -3, brush: -12, shutter: -3,
  hop: -4, bubuSpin: -5, flame: -5, whoosh: -6, ding: -5, drum: -2, thud: -5, refereeWhistle: -3,
  // work on the line and at the locomotive: each its own sound
  hammer: -3, plank: -4, punch: -3, stone: -4, wheelTing: -2, wheelBonk: -2, logToss: -5, steamHiss: -6,
  fuse: -8, cup: -8, snowStep: -14, crackle: -16,
  // the fireworks at midnight: the rockets softly under their bursts, the bursts loud (the big moment)
  rocketLaunch: -8, rocketBurst: 5,
  // things around the train
  doorsOpen: -9, doorsClose: -9, gust: -6, plough: -4, ploughEngine: -6, couple: -2,
  // the big moments
  success: 0, sparkle: -4, chime: 0, chapterEnd: 1, finale: 2, churchBell: 10,
  // the sounds of places (heard now and then, far away, under everything)
  birdsong: -16, sleigh: -11,
  // the sounds of the landscape on the way (far away, under the train)
  owl: -13, crow: -16, twig: -17,
  // the sounds of the winter forest in the mountains
  woodpecker: -15, jay: -17, bullfinch: -16, snowPlop: -15, fox: -16,
  // the tunnel of the bats: their squeaks and wings close by, water dripping far in the dark
  batSqueak: -9, batWings: -8, drip: -14,
  // the dolphins by the train: their whistle, and the splash when they dive back
  dolphin: -9, splash: -8,
};
/** The effects that lower the music while they play, and for how long (seconds). */
const DUCK = { success: 1, chime: 1.6, chapterEnd: 2, finale: 3, star: 0.5 };
/** Least time between two of the same sound (rubbing snow would make dozens a second). */
const MIN_GAP = { crunch: 0.11, shovel: 0.2, tock: 0.04, brush: 0.15, snowStep: 0.06 };
/** Random variation of every sound: pitch (± share) and volume (± dB). */
const VARY_PITCH = 0.04;
const VARY_DB = 1.5;
/** Effects whose pitch must not vary (melodies that go with the music, or notes in a scale). */
const FIXED_PITCH = new Set(['success', 'chapterEnd', 'finale', 'chime', 'collect', 'star', 'hop', 'churchBell', 'wheelTing']);

/** "Reduce motion" is on: Bubu only wiggles when tapped, so her spin sound is only the "boing". */
const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** @type {WeakMap<BaseAudioContext, AudioBuffer>} one second of white noise per context */
const noiseBuffers = new WeakMap();
/** @type {Map<string, number>} when each sound was last played */
const lastPlayed = new Map();
/** @type {Map<string, number>} the gain that brings each effect to its loudness in MIX */
const balance = new Map();
let collectStep = 0;
let starIndex = 0;
/** The pitch factor of the sound being made (varies a little at every play). */
let pitch = 1;

/**
 * Frequency of a note, with the current pitch variation.
 * @param {string} note
 */
const fq = note => freqOf(note) * pitch;
/**
 * A frequency in hertz, with the current pitch variation.
 * @param {number} f
 */
const hz = f => f * pitch;


/** @param {BaseAudioContext} ctx */
function noiseOf(ctx) {
  let b = noiseBuffers.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, b);
  }
  return b;
}

/**
 * A frequency the context can play (under its Nyquist limit: the effects are
 * also rendered at a low rate, to measure them).
 * @param {BaseAudioContext} ctx
 * @param {number} f
 */
const playable = (ctx, f) => Math.min(f, ctx.sampleRate * 0.45);

/**
 * Struck metal: a few inharmonic partials that ring and fade, the high ones
 * first (a hammer on steel, a bell-like wheel).
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {number} t
 * @param {number} f       the lowest partial (Hz)
 * @param {Array<[number, number, number]>} partials  [ratio, amount, seconds to fade]
 * @param {number} level
 */
function strike(ctx, out, t, f, partials, level) {
  for (const [ratio, amount, decay] of partials) {
    sweep(ctx, out, { t, from: f * ratio, to: f * ratio * 0.998, slide: decay, level: level * amount, length: decay, attack: 0.001 });
  }
}

/**
 * A diesel engine's throb: a buzzing tone, bright enough for a phone's small
 * speaker to play it, beating a few times a second.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {number} t
 * @param {number} length  seconds
 * @param {number} level
 * @param {number} from    engine tone at the start (Hz)…
 * @param {number} to      …and at the end
 * @param {number} [swell] seconds to grow to full loudness (a short attack if not given)
 */
function dieselThrob(ctx, out, t, length, level, from, to, swell = 0.15) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(hz(from), t);
  osc.frequency.linearRampToValueAtTime(hz(to), t + length);
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = playable(ctx, 900);
  tone.Q.value = 2;
  // the beat of the cylinders
  const beat = ctx.createGain();
  beat.gain.value = 0.65;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 9;
  const depth = ctx.createGain();
  depth.gain.value = 0.35;
  lfo.connect(depth).connect(beat.gain);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + swell);
  g.gain.setValueAtTime(level, t + Math.max(swell, length - 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.5);
  osc.connect(tone).connect(beat).connect(g).connect(out);
  osc.start(t);
  lfo.start(t);
  osc.stop(t + length + 0.6);
  lfo.stop(t + length + 0.6);
}

/**
 * A puff of filtered noise (the raw material of whooshes, crunches, wind…).
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {object} o
 * @param {number} o.t          start time
 * @param {number} o.length     seconds
 * @param {number} o.level
 * @param {BiquadFilterType} o.type
 * @param {number} o.from       filter frequency at the start…
 * @param {number} [o.to]       …and at the end
 * @param {number} [o.q=1]
 * @param {number} [o.attack=0.005]
 * @param {boolean} [o.loop=false]  repeat the second of noise, for a puff longer than it
 *        (otherwise the noise ends with the buffer, at most a second in)
 */
function noisePuff(ctx, out, { t, length, level, type, from, to = from, q = 1, attack = 0.005, loop = false }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseOf(ctx);
  src.loop = loop;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(playable(ctx, hz(from)), t);
  f.frequency.exponentialRampToValueAtTime(playable(ctx, hz(to)), t + length);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5, length + 0.05);
}

/**
 * A short tone whose pitch slides (clicks, tocks, drums, chirps, thuds).
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {object} o
 * @param {number} o.t
 * @param {number} o.from     frequency at the start (Hz)…
 * @param {number} o.to       …and at the end
 * @param {number} o.slide    seconds of the slide
 * @param {number} o.level
 * @param {number} o.length   seconds until silent
 * @param {OscillatorType} [o.type='sine']
 * @param {number} [o.attack=0.003]
 */
function sweep(ctx, out, { t, from, to, slide, level, length, type = 'sine', attack = 0.003 }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(playable(ctx, hz(from)), t);
  osc.frequency.exponentialRampToValueAtTime(playable(ctx, hz(to)), t + slide);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/**
 * A tone whose pitch slides and wobbles (vibrato), for Bubu's "wheee" and "boing".
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {object} o
 * @param {number} o.t
 * @param {OscillatorType} o.type
 * @param {number} o.from     frequency at the start (Hz)…
 * @param {number} o.to       …and at the end of the slide
 * @param {number} o.slide    seconds of the slide
 * @param {number} o.wobble   vibrato: speed (Hz)…
 * @param {number} o.depth    …and depth (Hz)
 * @param {number} o.level
 * @param {number} o.attack
 * @param {number} o.hold     seconds at full level after the attack
 * @param {number} o.length   seconds until silent
 */
function wobbleTone(ctx, out, { t, type, from, to, slide, wobble, depth, level, attack, hold, length }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(playable(ctx, hz(from)), t);
  osc.frequency.exponentialRampToValueAtTime(playable(ctx, hz(to)), t + slide);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = wobble;
  const amount = ctx.createGain();
  amount.gain.value = depth;
  lfo.connect(amount).connect(osc.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + attack);
  g.gain.setValueAtTime(level, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(g).connect(out);
  osc.start(t);
  lfo.start(t);
  osc.stop(t + length + 0.05);
  lfo.stop(t + length + 0.05);
}

/**
 * One blast of a pea whistle, like a football referee's: a shrill tone whose
 * level and pitch flutter fast as the little ball rattles inside, with a
 * breath of air around it.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {number} t
 * @param {number} length  seconds of the blast
 * @param {number} level
 */
function peaBlast(ctx, out, t, length, level) {
  const f = hz(2850);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(playable(ctx, f * 0.97), t);
  osc.frequency.exponentialRampToValueAtTime(playable(ctx, f), t + 0.04);
  // the rattle of the pea: a fast flutter of level and pitch
  const pea = ctx.createOscillator();
  pea.frequency.value = 26 + Math.random() * 6;
  const wobble = ctx.createGain();
  wobble.gain.value = 70;
  pea.connect(wobble).connect(osc.frequency);
  const flutter = ctx.createGain();
  flutter.gain.value = 0.6;
  const depth = ctx.createGain();
  depth.gain.value = 0.4;
  pea.connect(depth).connect(flutter.gain);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.02);
  g.gain.setValueAtTime(level, t + length - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(flutter).connect(g).connect(out);
  osc.start(t);
  pea.start(t);
  osc.stop(t + length + 0.02);
  pea.stop(t + length + 0.02);
  noisePuff(ctx, out, { t, length, level: level * 0.25, type: 'bandpass', from: 2850, q: 6, attack: 0.02 });
}

/**
 * Bubu's "boing" when she lands: a low note that drops and wobbles, like a spring.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {number} t
 */
function boing(ctx, out, t) {
  wobbleTone(ctx, out, { t, type: 'sine', from: 260, to: 110, slide: 0.35, wobble: 14, depth: 18, level: 0.3, attack: 0.015, hold: 0, length: 0.4 });
}

/**
 * Plays a phrase on the music box.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} out
 * @param {number} t
 * @param {Phrase} phrase
 * @param {number} beat   seconds per beat
 * @param {number} level
 */
function playPhrase(ctx, out, t, phrase, beat, level) {
  for (const [note, at, length] of phrase) musicBox(ctx, out, fq(note), t + at * beat, length * beat, level);
}

/**
 * Every effect, made from the instruments or from puffs of noise.
 * @type {Record<string, (ctx: BaseAudioContext, out: AudioNode, t: number) => void>}
 */
const SOUNDS = {
  // ------------------------------------------------------------ general
  /** A mission is won: a quick rising arpeggio. */
  success(ctx, out, t) {
    playPhrase(ctx, out, t, SUCCESS, 0.09, 0.2);
  },
  /** One star of the result, each one higher. */
  star(ctx, out, t) {
    handBell(ctx, out, fq(STAR_NOTES[Math.min(starIndex, STAR_NOTES.length - 1)]), t, 0.12);
  },
  /** A gentle "oops": two soft falling notes. */
  oops(ctx, out, t) {
    playPhrase(ctx, out, t, OOPS, 0.13, 0.16);
  },
  /** A button: a tiny wooden "tock". */
  click(ctx, out, t) {
    sweep(ctx, out, { t, from: 1500, to: 700, slide: 0.04, level: 0.12, length: 0.06 });
  },
  /** A chapter is finished: a small fanfare. */
  chapterEnd(ctx, out, t) {
    playPhrase(ctx, out, t, CHAPTER, 0.16, 0.22);
  },
  /** The whole journey is over: a longer fanfare, crowned by the bells. */
  finale(ctx, out, t) {
    const beat = 0.16;
    playPhrase(ctx, out, t, FINALE, beat, 0.22);
    [['C6', 0], ['G5', 0.35], ['C5', 0.7]].forEach(([note, dt]) => {
      handBell(ctx, out, fq(String(note)), t + 12 * beat + Number(dt), 0.14);
    });
  },
  /** A station: the chime before the announcements. */
  chime(ctx, out, t) {
    stationChime(ctx, out, t, 0.4, pitch);
  },

  // ------------------------------------------------------------ missions
  /** Something collected: one note higher for every thing in a quick run. */
  collect(ctx, out, t) {
    musicBox(ctx, out, fq(COLLECT[collectStep]), t, 0.3, 0.15);
  },
  /** A bigger moment inside a mission (a shape finished, the right train). */
  sparkle(ctx, out, t) {
    ['G6', 'C7', 'E7', 'G7'].forEach((n, i) => musicBox(ctx, out, fq(n), t + i * 0.05, 0.25, 0.1));
  },
  /** A piece turned, a switch thrown: a small wooden tock. */
  tock(ctx, out, t) {
    sweep(ctx, out, { t, from: 900, to: 420, slide: 0.05, level: 0.16, length: 0.08 });
  },
  /** A gift thrown: a short whoosh. */
  whoosh(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.35, level: 0.12, type: 'bandpass', from: 2400, to: 500, q: 1.5, attack: 0.08 });
  },
  /** A candle or a torch catches fire: the scratch of a match, then the flame. */
  flame(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.06, level: 0.08, type: 'highpass', from: 3500 });
    noisePuff(ctx, out, { t: t + 0.05, length: 0.5, level: 0.07, type: 'bandpass', from: 700, to: 450, q: 0.8, attack: 0.08 });
    musicBox(ctx, out, fq('E6'), t + 0.08, 0.3, 0.08);
  },
  /** A photo: "click" (the shutter opens, the mirror slaps up) … "clack" (it closes). */
  shutter(ctx, out, t) {
    for (const [at, level, freq] of [[0, 0.5, 3200], [0.09, 0.4, 2400]]) {
      noisePuff(ctx, out, { t: t + at, length: 0.025, level, type: 'highpass', from: freq, attack: 0.001 });
      sweep(ctx, out, { t: t + at, from: 220, to: 90, slide: 0.05, level: level * 0.6, length: 0.06, attack: 0.002 });
    }
  },
  /** A bird fed: two or three quick chirps. */
  chirp(ctx, out, t) {
    const n = 2 + Math.round(Math.random());
    for (let i = 0; i < n; i++) {
      const base = 3000 + Math.random() * 600;
      sweep(ctx, out, { t: t + i * 0.11, from: base, to: base * 1.45, slide: 0.05, level: 0.06, length: 0.07, attack: 0.01 });
    }
  },
  /**
   * A bat waking up: a quick run of very short, high squeaks, each falling
   * a little (real bats are higher still: this is the part children hear).
   */
  batSqueak(ctx, out, t) {
    const n = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const base = 4200 + Math.random() * 900;
      sweep(ctx, out, { t: t + i * 0.075, from: base, to: base * 0.7, slide: 0.035, level: 0.06, length: 0.045, attack: 0.004 });
    }
  },
  /** A bat flying off: its leathery wings, a quick flutter that goes away. */
  batWings(ctx, out, t) {
    for (let i = 0; i < 8; i++) {
      const level = 0.11 * (1 - i / 9);
      noisePuff(ctx, out, { t: t + i * 0.085, length: 0.06, level, type: 'bandpass', from: 1500, to: 700, q: 1.2, attack: 0.01 });
    }
  },
  /** A drop of water falling from the vault of the tunnel into a puddle: a bright "plink". */
  drip(ctx, out, t) {
    const base = 1300 + Math.random() * 500;
    sweep(ctx, out, { t, from: base, to: base * 2.1, slide: 0.05, level: 0.08, length: 0.12, attack: 0.002 });
  },
  /** A dolphin calling: a quick whistle that rises, falls and rises again. */
  dolphin(ctx, out, t) {
    const base = 2600 + Math.random() * 500;
    sweep(ctx, out, { t, from: base, to: base * 1.45, slide: 0.09, level: 0.07, length: 0.11, attack: 0.01 });
    sweep(ctx, out, { t: t + 0.1, from: base * 1.45, to: base * 0.9, slide: 0.1, level: 0.06, length: 0.12, attack: 0.005 });
    sweep(ctx, out, { t: t + 0.21, from: base * 0.9, to: base * 1.6, slide: 0.12, level: 0.06, length: 0.14, attack: 0.005 });
  },
  /** Something diving into the sea: a bright splash of water. */
  splash(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.35, level: 0.14, type: 'bandpass', from: 2400, to: 900, q: 0.8, attack: 0.01 });
    noisePuff(ctx, out, { t: t + 0.05, length: 0.25, level: 0.08, type: 'highpass', from: 3500, to: 2500, attack: 0.01 });
  },
  /** Snow dug or a gift landing in the snow: a soft crunch. */
  crunch(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.12, level: 0.1, type: 'lowpass', from: 1400 + Math.random() * 800, to: 500 });
  },
  /**
   * A shovel in the snow (heard over the wind of a snowstorm, also on a
   * phone's small speaker): the blade scraping in, then the snow's crunch
   * in a few quick grains, all high enough not to blend with the wind.
   */
  shovel(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.16, level: 0.16, type: 'bandpass', from: 2600, to: 1500, q: 1.4, attack: 0.02 });
    for (let i = 0; i < 3; i++) {
      noisePuff(ctx, out, { t: t + 0.07 + i * 0.045 + Math.random() * 0.015, length: 0.06, level: 0.14, type: 'bandpass', from: 3400 - i * 500, to: 1800, q: 1.1 });
    }
  },
  /** A gust of wind (blows out a torch). */
  gust(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 1.4, level: 0.1, type: 'bandpass', from: 400, to: 900, q: 0.7, attack: 0.5 });
  },
  /** A stroke of the paintbrush. */
  brush(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.25, level: 0.06, type: 'bandpass', from: 1600, to: 1100, q: 0.9, attack: 0.06 });
  },
  /** An animal hops on board: a little springy "boing", then a note. */
  hop(ctx, out, t) {
    sweep(ctx, out, { t, from: 280, to: 760, slide: 0.12, level: 0.12, length: 0.16, attack: 0.01 });
    musicBox(ctx, out, fq(COLLECT[collectStep]), t + 0.12, 0.3, 0.12);
  },
  /**
   * Bubu spins at her window (she was tapped), as on the class site: a funny
   * "wheee" going up while she spins, a "whoosh" for each of her 3 turns and a
   * "boing" when she lands, in time with her spin (1.4 s; see train-renderer.js).
   * With "reduce motion" on she only wiggles: only the "boing".
   */
  bubuSpin(ctx, out, t) {
    if (REDUCED_MOTION) {
      boing(ctx, out, t + 0.1);
      return;
    }
    wobbleTone(ctx, out, { t, type: 'triangle', from: 330, to: 990, slide: 1, wobble: 9, depth: 22, level: 0.14, attack: 0.06, hold: 0.74, length: 1.1 });
    for (const dt of [0.22, 0.52, 0.82]) {
      noisePuff(ctx, out, { t: t + dt, length: 0.3, level: 0.3, type: 'bandpass', from: 600, to: 2400, q: 1.2, attack: 0.12 });
    }
    boing(ctx, out, t + 1.24);
  },
  /** The carollers' drum: a deep, round thump with the skin's slap. */
  drum(ctx, out, t) {
    sweep(ctx, out, { t, from: 150, to: 55, slide: 0.25, level: 0.35, length: 0.35, attack: 0.004 });
    noisePuff(ctx, out, { t, length: 0.05, level: 0.08, type: 'bandpass', from: 1200, q: 0.8, attack: 0.001 });
  },
  /**
   * A firework rocket goes up: the hiss of its burning fuel, rising, with a
   * thin whistle climbing over it, both fading as it flies higher.
   */
  rocketLaunch(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 1.3, level: 0.09, type: 'bandpass', from: 1300, to: 4200, q: 1.2, attack: 0.04 });
    sweep(ctx, out, { t: t + 0.05, from: 1100, to: 2900, slide: 1.1, level: 0.035, length: 1.2, attack: 0.15 });
  },
  /**
   * A firework bursts high in the sky: a simple, deep boom (a low thump,
   * a knock a phone's small speaker can play, and a soft rumble of air).
   * No bright crack or echoes: made in code, they rattled like stones on tin.
   */
  rocketBurst(ctx, out, t) {
    sweep(ctx, out, { t, from: 110, to: 40, slide: 0.5, level: 0.5, length: 0.9, attack: 0.004 });
    sweep(ctx, out, { t, from: 220, to: 90, slide: 0.25, level: 0.25, length: 0.4, attack: 0.004 });
    noisePuff(ctx, out, { t, length: 1.2, level: 0.35, type: 'lowpass', from: 500, to: 120, attack: 0.004 });
  },
  /** A hammer drives a nail or a spike: the bright "tink" of steel on steel and the knock of the wood. */
  hammer(ctx, out, t) {
    strike(ctx, out, t, 2100, [[1, 1, 0.12], [1.48, 0.6, 0.08], [2.3, 0.4, 0.05]], 0.16);
    noisePuff(ctx, out, { t, length: 0.03, level: 0.35, type: 'highpass', from: 3000, attack: 0.001 });
    noisePuff(ctx, out, { t, length: 0.08, level: 0.3, type: 'bandpass', from: 850, to: 600, q: 2.5, attack: 0.001 });
    sweep(ctx, out, { t, from: 420, to: 220, slide: 0.06, level: 0.2, length: 0.09, attack: 0.002 });
  },
  /**
   * A ticket punched by the conductor's punch: "clanc!" — the steel jaws
   * snap shut through the card (a crisp snip and a metal clack), then the
   * spring lets them open again with a lighter click.
   */
  punch(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.03, level: 0.4, type: 'highpass', from: 3800, attack: 0.001 });
    strike(ctx, out, t, 1650, [[1, 1, 0.07], [1.9, 0.55, 0.05], [3.1, 0.3, 0.03]], 0.14);
    noisePuff(ctx, out, { t, length: 0.06, level: 0.28, type: 'bandpass', from: 1300, to: 800, q: 2.2, attack: 0.001 });
    sweep(ctx, out, { t, from: 360, to: 180, slide: 0.05, level: 0.2, length: 0.08, attack: 0.002 });
    // the spring opens the jaws again
    noisePuff(ctx, out, { t: t + 0.13, length: 0.02, level: 0.2, type: 'highpass', from: 4500, attack: 0.001 });
    strike(ctx, out, t + 0.13, 2600, [[1, 1, 0.04], [1.7, 0.4, 0.03]], 0.06);
  },
  /** A wooden plank (or a sleeper) laid in its place: a hollow wooden clack, and a smaller one as it settles. */
  plank(ctx, out, t) {
    for (const [at, level] of [[0, 1], [0.09, 0.45]]) {
      noisePuff(ctx, out, { t: t + at, length: 0.07, level: 0.3 * level, type: 'bandpass', from: 1100, to: 700, q: 3, attack: 0.001 });
      sweep(ctx, out, { t: t + at, from: 520, to: 300, slide: 0.05, level: 0.22 * level, length: 0.1, type: 'triangle', attack: 0.001 });
    }
  },
  /** A stone pushed off the line rolls down the slope: knocks of rock on rock, fading away. */
  stone(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.12, level: 0.3, type: 'bandpass', from: 1600, to: 900, q: 1.5, attack: 0.001 });
    sweep(ctx, out, { t, from: 300, to: 160, slide: 0.08, level: 0.2, length: 0.12, attack: 0.002 });
    for (let k = 1; k < 7; k++) {
      const at = t + k * (0.11 + Math.random() * 0.06);
      noisePuff(ctx, out, { t: at, length: 0.05, level: 0.22 * (1 - k / 8), type: 'bandpass', from: 1300 + Math.random() * 1500, q: 2, attack: 0.001 });
    }
    noisePuff(ctx, out, { t, length: 0.9, level: 0.06, type: 'lowpass', from: 900, to: 300, attack: 0.05 });
  },
  /** A hammer on a sound wheel: a clear, ringing "ting!", like a bell. */
  wheelTing(ctx, out, t) {
    strike(ctx, out, t, 1250, [[1, 1, 1.1], [2.76, 0.5, 0.6], [5.4, 0.25, 0.3], [8.9, 0.1, 0.15]], 0.14);
    noisePuff(ctx, out, { t, length: 0.02, level: 0.25, type: 'highpass', from: 4000, attack: 0.001 });
  },
  /** A hammer on a cracked wheel: a short, dull "bonc" that dies at once (still heard on a phone). */
  wheelBonk(ctx, out, t) {
    sweep(ctx, out, { t, from: 380, to: 300, slide: 0.08, level: 0.3, length: 0.12, type: 'triangle', attack: 0.001 });
    noisePuff(ctx, out, { t, length: 0.07, level: 0.3, type: 'bandpass', from: 600, to: 450, q: 2, attack: 0.001 });
    strike(ctx, out, t, 700, [[1, 1, 0.09], [1.7, 0.6, 0.06]], 0.1);
  },
  /** A log thrown into the firebox: it flies, then lands with a wooden thump on the embers. */
  logToss(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.25, level: 0.07, type: 'bandpass', from: 1800, to: 700, q: 1.2, attack: 0.05 });
    noisePuff(ctx, out, { t: t + 0.3, length: 0.09, level: 0.3, type: 'bandpass', from: 700, to: 450, q: 2, attack: 0.001 });
    sweep(ctx, out, { t: t + 0.3, from: 260, to: 140, slide: 0.08, level: 0.22, length: 0.14, attack: 0.002 });
  },
  /** Steam let out by the safety valve: a loud hiss that fades. */
  steamHiss(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 1.2, level: 0.16, type: 'highpass', from: 3500, to: 2600, attack: 0.03 });
    noisePuff(ctx, out, { t, length: 1, level: 0.06, type: 'bandpass', from: 1500, q: 0.8, attack: 0.05 });
  },
  /** A fuse catching and fizzing along (a soft hiss: tiny clicks over it rattled like metal). */
  fuse(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 1.2, level: 0.08, type: 'highpass', from: 5000, to: 4000, attack: 0.02 });
  },
  /** A mug of hot tea handed over: the soft clink of a porcelain mug set down on its saucer. */
  cup(ctx, out, t) {
    strike(ctx, out, t, 2350, [[1, 1, 0.18], [2.1, 0.45, 0.1], [3.9, 0.2, 0.06]], 0.12);
    strike(ctx, out, t + 0.11, 2350, [[1, 1, 0.12], [2.1, 0.4, 0.07]], 0.06);
  },
  /** A boot in the deep snow: a soft crunch. */
  snowStep(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.09, level: 0.12, type: 'bandpass', from: 1800 + Math.random() * 600, to: 900, q: 1.2, attack: 0.008 });
  },
  /** The campfire: a log cracks and a few sparks pop. */
  crackle(ctx, out, t) {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      noisePuff(ctx, out, { t: t + k * (0.04 + Math.random() * 0.08), length: 0.02, level: 0.2, type: 'bandpass', from: 1500 + Math.random() * 2500, q: 1.5, attack: 0.001 });
    }
  },
  /** Something heavy set down (the tree on its wagon). */
  thud(ctx, out, t) {
    sweep(ctx, out, { t, from: 120, to: 45, slide: 0.18, level: 0.3, length: 0.25, attack: 0.005 });
    // (and a knock a phone's small speaker can play: without it, only a muffled puff is heard there)
    sweep(ctx, out, { t, from: 240, to: 120, slide: 0.1, level: 0.18, length: 0.16, attack: 0.003 });
    noisePuff(ctx, out, { t, length: 0.08, level: 0.18, type: 'bandpass', from: 750, to: 450, q: 1.6, attack: 0.002 });
  },
  /**
   * Two railway cars coupled: the buffers meet with a heavy clunk, the steel
   * coupler hook drops into place with a ringing clank, and the brake hoses
   * are joined with a hiss of air.
   */
  couple(ctx, out, t) {
    // the buffers
    sweep(ctx, out, { t, from: 140, to: 50, slide: 0.16, level: 0.32, length: 0.3, attack: 0.002 });
    noisePuff(ctx, out, { t, length: 0.12, level: 0.12, type: 'bandpass', from: 900, to: 400, q: 0.9, attack: 0.001 });
    // the hook: struck steel, with the inharmonic ring of a heavy bar
    for (const [at, level] of [[0.09, 0.1], [0.2, 0.05]]) {
      noisePuff(ctx, out, { t: t + at, length: 0.05, level: level * 1.4, type: 'highpass', from: 2500, attack: 0.001 });
      for (const [f, decay] of [[523, 0.45], [1347, 0.3], [2290, 0.2], [3410, 0.12]]) {
        sweep(ctx, out, { t: t + at, from: f, to: f * 0.99, slide: decay, level: level * (600 / f), length: decay, type: 'triangle', attack: 0.001 });
      }
    }
    // the brake hoses joined: a short hiss of air
    noisePuff(ctx, out, { t: t + 0.55, length: 0.5, level: 0.06, type: 'highpass', from: 4000, to: 3000, attack: 0.03 });
  },
  /** The snow plough going by: a long rumble with snow thrown aside. */
  plough(ctx, out, t) {
    // the blade pushing through the snow: a heavy rush for the whole push…
    noisePuff(ctx, out, { t, length: 2.4, level: 0.3, type: 'lowpass', from: 500, to: 900, q: 0.7, attack: 0.25, loop: true });
    // …the engine working hard behind it…
    dieselThrob(ctx, out, t, 2.4, 0.16, 92, 84);
    // …and the snow thrown aside in heaps
    for (let i = 0; i < 9; i++) {
      noisePuff(ctx, out, { t: t + 0.1 + i * 0.24 + Math.random() * 0.08, length: 0.18, level: 0.12, type: 'bandpass', from: 1600, to: 700, q: 0.8 });
    }
  },
  /** The plough engine coming down the line: a diesel's throb that grows. */
  ploughEngine(ctx, out, t) {
    const length = 2.6;
    dieselThrob(ctx, out, t, length, 0.2, 70, 86, length * 0.75);
    noisePuff(ctx, out, { t, length: length + 0.4, level: 0.08, type: 'lowpass', from: 600, to: 900, attack: length * 0.6, loop: true });
  },
  /** The big bell of a monastery's bell tower. */
  churchBell(ctx, out, t) {
    churchBell(ctx, out, fq('E3'), t);
  },
  /**
   * The station's traffic controller blows the whistle as the paddle goes up,
   * like a football referee: a short blast, then a long one ("fi-fiuuu").
   */
  refereeWhistle(ctx, out, t) {
    peaBlast(ctx, out, t, 0.14, 0.2);
    peaBlast(ctx, out, t + 0.22, 0.6, 0.2);
  },
  /** A small bell: the lantern's signal is seen. */
  ding(ctx, out, t) {
    handBell(ctx, out, fq('A5'), t, 0.12);
  },
  /** The train's doors open: a puff of air, then the doors slide. */
  doorsOpen(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.5, level: 0.1, type: 'highpass', from: 2500, to: 4000, attack: 0.02 });
    noisePuff(ctx, out, { t: t + 0.3, length: 0.6, level: 0.07, type: 'bandpass', from: 350, to: 250, q: 1.2, attack: 0.1 });
  },
  /**
   * A horse sleigh going by: its bells (zurgălăi) jingle at the horse's trot,
   * coming from one side, passing in front and going away on the other,
   * with the soft steps of the hooves in the snow.
   */
  sleigh(ctx, out, t) {
    const length = 8;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const pass = ctx.createGain();
    pass.gain.setValueAtTime(0.0001, t);
    pass.gain.exponentialRampToValueAtTime(1, t + length * 0.5);
    pass.gain.exponentialRampToValueAtTime(0.0001, t + length);
    let last = pass;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(-0.8 * dir, t);
      pan.pan.linearRampToValueAtTime(0.8 * dir, t + length);
      pass.connect(pan);
      last = pan;
    }
    last.connect(out);
    // the trot: two quick steps, a pause… (about two and a half strides a second)
    for (let at = 0; at < length; at += 0.42) {
      for (const step of [0, 0.16]) {
        const s = t + at + step + Math.random() * 0.02;
        // the bells: a few tiny high bells struck together, and their rattle
        for (let k = 0; k < 4; k++) {
          const st = s + Math.random() * 0.03;
          sweep(ctx, pass, { t: st, from: 4600 + Math.random() * 3400, to: 4500 + Math.random() * 3400, slide: 0.15, level: 0.07, length: 0.2, attack: 0.002 });
        }
        noisePuff(ctx, pass, { t: s, length: 0.08, level: 0.05, type: 'highpass', from: 6500, attack: 0.002 });
        // the hoof in the snow
        noisePuff(ctx, pass, { t: s, length: 0.09, level: 0.06, type: 'lowpass', from: 500, to: 250, attack: 0.004 });
      }
    }
  },
  /** A tawny owl in the night forest: "hoo… hoo-hoo-hoooo", soft and round. */
  owl(ctx, out, t) {
    const hoot = (/** @type {number} */ at, /** @type {number} */ length, /** @type {number} */ level) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz(410), at);
      osc.frequency.linearRampToValueAtTime(hz(385), at + length);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(level, at + Math.min(0.12, length * 0.3));
      g.gain.setValueAtTime(level, at + length * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, at + length);
      osc.connect(g).connect(out);
      osc.start(at);
      osc.stop(at + length + 0.02);
      // the breath in the hoot
      noisePuff(ctx, out, { t: at, length, level: level * 0.12, type: 'bandpass', from: 420, q: 4, attack: 0.08 });
    };
    hoot(t, 0.5, 0.08);
    hoot(t + 1.4, 0.18, 0.06);
    hoot(t + 1.7, 0.18, 0.06);
    hoot(t + 2.0, 0.9, 0.08);
  },
  /** Crows over the fields: two or three hoarse "kraa". */
  crow(ctx, out, t) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      const at = t + k * (0.38 + Math.random() * 0.12);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz(720), at);
      osc.frequency.exponentialRampToValueAtTime(hz(560), at + 0.24);
      const voice = ctx.createBiquadFilter();
      voice.type = 'bandpass';
      voice.frequency.value = hz(1300);
      voice.Q.value = 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.06, at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
      osc.connect(voice).connect(g).connect(out);
      osc.start(at);
      osc.stop(at + 0.28);
      // the hoarseness
      noisePuff(ctx, out, { t: at, length: 0.24, level: 0.03, type: 'bandpass', from: 1400, to: 1100, q: 2, attack: 0.02 });
    }
  },
  /** A twig snapping under the snow somewhere in the forest. */
  twig(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.04, level: 0.12, type: 'highpass', from: 1800, attack: 0.001 });
    noisePuff(ctx, out, { t: t + 0.05, length: 0.03, level: 0.06, type: 'highpass', from: 2400, attack: 0.001 });
    sweep(ctx, out, { t, from: 160, to: 80, slide: 0.06, level: 0.05, length: 0.08, attack: 0.002 });
  },
  /** A bird of the winter morning: a great tit ("ti-tu ti-tu"), a sparrow, or a robin's little trill. */
  birdsong(ctx, out, t) {
    const kind = Math.floor(Math.random() * 3);
    if (kind === 0) {
      // the great tit: a high note and a lower one, a few times
      const hi = 5200 + Math.random() * 500;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        sweep(ctx, out, { t: t + k * 0.32, from: hi, to: hi * 0.97, slide: 0.08, level: 0.05, length: 0.1, attack: 0.008 });
        sweep(ctx, out, { t: t + k * 0.32 + 0.14, from: hi * 0.74, to: hi * 0.72, slide: 0.1, level: 0.05, length: 0.12, attack: 0.008 });
      }
    } else if (kind === 1) {
      // the sparrow: quick, uneven chirps
      const n = 3 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) {
        const base = 3200 + Math.random() * 900;
        sweep(ctx, out, { t: t + k * (0.12 + Math.random() * 0.1), from: base, to: base * 1.3, slide: 0.04, level: 0.045, length: 0.06, attack: 0.006 });
      }
    } else {
      // the robin: a short, wavering trill that falls
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const start = hz(6000 + Math.random() * 800);
      osc.frequency.setValueAtTime(start, t);
      osc.frequency.exponentialRampToValueAtTime(start * 0.6, t + 0.9);
      const wobble = ctx.createOscillator();
      wobble.frequency.value = 28;
      const depth = ctx.createGain();
      depth.gain.value = 400;
      wobble.connect(depth).connect(osc.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.04, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(g).connect(out);
      osc.start(t);
      wobble.start(t);
      osc.stop(t + 0.95);
      wobble.stop(t + 0.95);
    }
  },
  /** A woodpecker drumming on a dead tree: a quick, fading roll of knocks. */
  woodpecker(ctx, out, t) {
    const n = 12 + Math.floor(Math.random() * 8);
    const gap = 0.05 + Math.random() * 0.012;
    for (let k = 0; k < n; k++) {
      const at = t + k * gap;
      const level = 0.12 * (1 - (k / n) * 0.6);
      noisePuff(ctx, out, { t: at, length: 0.03, level, type: 'bandpass', from: 1300, q: 3, attack: 0.001 });
      sweep(ctx, out, { t: at, from: 900, to: 650, slide: 0.02, level: level * 0.5, length: 0.03, attack: 0.001 });
    }
  },
  /** A jay, the noisy bird of the forest: a harsh, scratchy "kschaaa", once or twice. */
  jay(ctx, out, t) {
    const n = 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      const at = t + k * 0.5;
      noisePuff(ctx, out, { t: at, length: 0.32, level: 0.07, type: 'bandpass', from: 2600, to: 2100, q: 2, attack: 0.02 });
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz(1500), at);
      osc.frequency.exponentialRampToValueAtTime(hz(1100), at + 0.3);
      const voice = ctx.createBiquadFilter();
      voice.type = 'bandpass';
      voice.frequency.value = hz(2200);
      voice.Q.value = 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.04, at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      osc.connect(voice).connect(g).connect(out);
      osc.start(at);
      osc.stop(at + 0.34);
    }
  },
  /** A bullfinch, the red-breasted bird of the winter: a few soft, low, piping whistles. */
  bullfinch(ctx, out, t) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      const at = t + k * (0.8 + Math.random() * 0.3);
      sweep(ctx, out, { t: at, from: 2000, to: 1550, slide: 0.24, level: 0.05, length: 0.3, attack: 0.04 });
    }
  },
  /** A load of snow sliding off a fir branch and falling softly into the snow below. */
  snowPlop(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.45, level: 0.07, type: 'lowpass', from: 1400, to: 350, attack: 0.06 });
    noisePuff(ctx, out, { t: t + 0.42, length: 0.18, level: 0.08, type: 'lowpass', from: 500, to: 200, attack: 0.005 });
    sweep(ctx, out, { t: t + 0.42, from: 130, to: 60, slide: 0.12, level: 0.05, length: 0.16, attack: 0.004 });
  },
  /** A fox far away in the forest: two or three short, high yaps. */
  fox(ctx, out, t) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      const at = t + k * (0.28 + Math.random() * 0.08);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz(950), at);
      osc.frequency.exponentialRampToValueAtTime(hz(620), at + 0.12);
      const voice = ctx.createBiquadFilter();
      voice.type = 'bandpass';
      voice.frequency.value = hz(1200);
      voice.Q.value = 4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.06, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      osc.connect(voice).connect(g).connect(out);
      osc.start(at);
      osc.stop(at + 0.16);
    }
  },
  /** The doors close: they slide, shut with a soft bump, and the air hisses. */
  doorsClose(ctx, out, t) {
    noisePuff(ctx, out, { t, length: 0.55, level: 0.07, type: 'bandpass', from: 250, to: 350, q: 1.2, attack: 0.1 });
    SOUNDS.thud(ctx, out, t + 0.55);
    noisePuff(ctx, out, { t: t + 0.6, length: 0.4, level: 0.08, type: 'highpass', from: 3500, to: 2500, attack: 0.01 });
  },
};

/** @typedef {keyof typeof SOUNDS} SoundName */

/**
 * Plays one of the game's sound effects.
 * @param {import('./audio.js').AudioEngine | undefined} engine
 * @param {SoundName} name
 * @param {{pan?: number, gain?: number}} [o]  pan: -1 (left speaker) … 1 (right speaker);
 *        gain: a factor on the effect's volume in the mix
 */
export function playSound(engine, name, o = {}) {
  if (!engine?.ready || !engine.ctx || !engine.master) return;
  const now = engine.ctx.currentTime;
  const last = lastPlayed.get(name) ?? -Infinity;
  if (now - last < (MIN_GAP[/** @type {keyof typeof MIN_GAP} */ (name)] ?? 0)) return;
  lastPlayed.set(name, now);
  if (name === 'collect' || name === 'hop') collectStep = now - last > COLLECT_RUN ? 0 : Math.min(collectStep + 1, COLLECT.length - 1);

  const varyDb = (Math.random() * 2 - 1) * VARY_DB;
  const rate = FIXED_PITCH.has(name) ? 1 : 1 + (Math.random() * 2 - 1) * VARY_PITCH;
  const volume = dB((MIX[name] ?? 0) + varyDb) * (balance.get(name) ?? 1) * (o.gain ?? 1);
  const hold = DUCK[/** @type {keyof typeof DUCK} */ (name)];
  if (hold) engine.duck(hold);
  if (engine.canPlay(name)) {
    engine.play(name, volume, { rate, pan: o.pan });
    return;
  }
  pitch = rate;
  try {
    SOUNDS[name](engine.ctx, engine.voice(volume, o.pan), now + 0.005);
  } finally {
    pitch = 1;
  }
}

/**
 * Measures every effect once, silently, and works out the gain that gives
 * each the same loudness (then MIX sets them apart on purpose). Runs once,
 * when sound becomes possible; until it is done the effects play as made.
 * @param {import('./audio.js').AudioEngine} engine
 */
export async function balanceSounds(engine) {
  const Offline = window.OfflineAudioContext || /** @type {any} */ (window).webkitOfflineAudioContext;
  if (!Offline || !engine.ctx) return;
  const rate = 22050;
  /** @type {Map<string, number>} */
  const loudness = new Map();
  for (const name of Object.keys(SOUNDS)) {
    try {
      const off = new Offline(1, rate * 4, rate);
      SOUNDS[name](off, off.destination, 0.01);
      loudness.set(name, measure(await off.startRendering()));
    } catch {
      // a sound that cannot be measured keeps its own volume
    }
  }
  // recordings that replace an effect are measured too
  for (const name of Object.keys(SOUNDS)) {
    const b = engine.buffers.get(name);
    if (b) loudness.set(name, measure(b));
  }
  const reference = loudness.get('success');
  if (!reference) return;
  for (const [name, l] of loudness) {
    if (l > 1e-5) balance.set(name, Math.max(0.2, Math.min(5, reference / l)));
  }
}

/**
 * Loudness of a sound, as the ear judges a short sound: the loudest moment
 * of its energy, measured over windows of 100 ms. The lowest notes count a
 * little less (small speakers and the ear both hear them less), by
 * measuring after a gentle high-pass.
 * @param {AudioBuffer} buffer
 */
function measure(buffer) {
  const d = buffer.getChannelData(0);
  const win = Math.max(1, Math.round(buffer.sampleRate * 0.1));
  const k = Math.exp((-2 * Math.PI * 120) / buffer.sampleRate);   // one-pole high-pass at 120 Hz
  let prevIn = 0;
  let prevOut = 0;
  let sum = 0;
  let best = 0;
  const ring = new Float64Array(win);
  for (let i = 0; i < d.length; i++) {
    const y = k * (prevOut + d[i] - prevIn);
    prevIn = d[i];
    prevOut = y;
    const e = y * y;
    sum += e - ring[i % win];
    ring[i % win] = e;
    if (sum > best) best = sum;
  }
  return Math.sqrt(best / win);
}

/** @param {number} db */
const dB = db => 10 ** (db / 20);

// ------------------------------------------------------------ shortcuts

/** @param {import('./audio.js').AudioEngine | undefined} engine */
export const successSound = engine => playSound(engine, 'success');
/** @param {import('./audio.js').AudioEngine | undefined} engine */
export const oopsSound = engine => playSound(engine, 'oops');
/** @param {import('./audio.js').AudioEngine | undefined} engine */
export const clickSound = engine => playSound(engine, 'click');
/** @param {import('./audio.js').AudioEngine | undefined} engine */
export const chapterSound = engine => playSound(engine, 'chapterEnd');
/** @param {import('./audio.js').AudioEngine | undefined} engine */
export const finaleSound = engine => playSound(engine, 'finale');
/** @param {import('./audio.js').AudioEngine | undefined} engine */
export const chimeSound = engine => playSound(engine, 'chime');

/**
 * One star of the result (0 = the first), each a little higher.
 * @param {import('./audio.js').AudioEngine | undefined} engine
 * @param {number} index
 */
export function starSound(engine, index) {
  starIndex = index;
  playSound(engine, 'star');
}

/**
 * A few seconds of a mountain river heard from the train, looping without a
 * seam: a deep, soft rush of water and, over it, sparse bubbles of the
 * water breaking over stones (the same bubbles as in pouring water, fewer,
 * lower and softer). Tones that slide (the old "babble") sounded like a
 * machine: real water is noise and bubbles.
 * @param {AudioContext} ctx
 * @returns {Promise<AudioBuffer>}
 */
export async function makeRiver(ctx) {
  return waterSamples(ctx, 8, { rush: [700, 1300], hiss: 0.02, bubbles: 22, low: 220, high: 1500, size: 0.6 });
}

/**
 * A few seconds of water pouring from a hose into a tank, worked out sample
 * by sample to loop without a seam: a soft rush (noise, low-passed, that
 * swells and settles slowly) under a stream of air bubbles. Each bubble is
 * what makes water sound like water: a tiny tone that dies in a few
 * milliseconds while its pitch rises, at a random size (big ones low, small
 * ones high), many of them overlapping.
 * @param {AudioContext} ctx
 * @returns {Promise<AudioBuffer>}
 */
export async function makeWaterPour(ctx) {
  // (a clear rush, not too bright: under 2 kHz it sounded muffled, much higher it hissed)
  return waterSamples(ctx, 4, { rush: [1800, 3000], hiss: 0.04 });
}

/**
 * Seconds of running water (see makeWaterPour, makeRiver).
 * @param {BaseAudioContext} ctx
 * @param {number} seconds
 * @param {{rush?: [number, number], hiss?: number, bubbles?: number, low?: number, high?: number, size?: number}} [o]
 *        rush: the two low-pass steps of the rushing noise (Hz); hiss: how much bright hiss
 *        over it; bubbles: how many in a second; low, high: their range of pitches (Hz);
 *        size: how loud they are, against the rush
 */
function waterSamples(ctx, seconds, o = {}) {
  const [cut1, cut2] = o.rush ?? [900, 1600];
  const low = o.low ?? 320;
  const high = o.high ?? 2400;
  const sr = ctx.sampleRate;
  const n = Math.round(sr * seconds);
  const buffer = ctx.createBuffer(1, n, sr);
  const d = buffer.getChannelData(0);
  // the rush: noise through two gentle low-pass steps, a little hiss on top;
  // its slow swell has a whole number of waves in the loop, so it joins up
  const a1 = 1 - Math.exp(-2 * Math.PI * cut1 / sr);
  const a2 = 1 - Math.exp(-2 * Math.PI * cut2 / sr);
  let y1 = 0;
  let y2 = 0;
  let last = 0;
  const p1 = Math.random() * 6.3;
  const p2 = Math.random() * 6.3;
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 2 - 1;
    y1 += a1 * (x - y1);
    y2 += a2 * (y1 - y2);
    const hiss = (x - last) * (o.hiss ?? 0.035);
    last = x;
    const u = i / n;
    const swell = 1 + 0.18 * Math.sin(2 * Math.PI * 3 * u + p1) + 0.1 * Math.sin(2 * Math.PI * 7 * u + p2);
    d[i] = (y2 * 0.9 + hiss) * swell;
  }
  // the bubbles (wrapping round the end of the loop)
  const count = Math.round((o.bubbles ?? 65) * seconds);
  for (let k = 0; k < count; k++) {
    const f0 = Math.exp(Math.log(low) + Math.random() * (Math.log(high) - Math.log(low)));
    const tau = 1 / (Math.PI * f0 * 0.055);
    const rise = 0.35 / (3 * tau);
    const amp = (0.05 + Math.random() * 0.09) * Math.min(1.4, Math.sqrt(900 / f0)) * (o.size ?? 1);
    const start = Math.floor(Math.random() * n);
    const len = Math.floor(sr * tau * 5);
    let phase = 0;
    for (let j = 0; j < len; j++) {
      const t = j / sr;
      phase += 2 * Math.PI * f0 * (1 + rise * t) / sr;
      const env = Math.min(1, t / 0.0012) * Math.exp(-t / tau);
      d[(start + j) % n] += amp * env * Math.sin(phase);
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < n; i++) d[i] *= 0.85 / peak;
  return buffer;
}

/**
 * A sound that runs for as long as something lasts (water pouring, …): a
 * sound made in code, looped, faded in and out, with a filter whose pitch
 * can follow the game (a tank sounds higher as it fills up).
 */
export class LoopSound {
  /**
   * @param {import('./audio.js').AudioEngine | undefined} engine
   * @param {string} name      the sound's name with the engine
   * @param {(ctx: AudioContext) => Promise<AudioBuffer>} make  makes it (once)
   * @param {number} [volume=0.5]
   */
  constructor(engine, name, make, volume = 0.5) {
    this.engine = engine;
    this.name = name;
    this.volume = volume;
    if (engine && !engine.files.has(name)) engine.registerGenerated(name, make);
    engine?.load(name);
    /** @type {{src: AudioBufferSourceNode, gain: GainNode, tone: BiquadFilterNode} | null} */
    this.voice = null;
  }

  /**
   * Starts or stops it (with a short fade); `tone` (0..1) moves its colour up.
   * @param {boolean} on
   * @param {number} [tone=0]
   */
  set(on, tone = 0) {
    const e = this.engine;
    if (!e?.ctx || !e.master) return;
    e.load(this.name);
    const ctx = e.ctx;
    const now = ctx.currentTime;
    if (on && !this.voice && e.ready && e.buffers.has(this.name)) {
      const src = ctx.createBufferSource();
      src.buffer = /** @type {AudioBuffer} */ (e.buffers.get(this.name));
      src.loop = true;
      const tone = ctx.createBiquadFilter();
      // (a broad, gentle lift: a narrow one rings like a machine)
      tone.type = 'peaking';
      tone.Q.value = 0.7;
      tone.gain.value = 4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(this.volume, now + 0.12);
      src.connect(tone).connect(gain).connect(e.master);
      src.start(now, Math.random() * src.buffer.duration);
      this.voice = { src, gain, tone };
    }
    if (!this.voice) return;
    if (on) {
      this.voice.tone.frequency.setTargetAtTime(500 + 900 * Math.max(0, Math.min(1, tone)), now, 0.3);
      return;
    }
    const { src, gain } = this.voice;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    src.stop(now + 0.3);
    this.voice = null;
  }
}
