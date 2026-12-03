/**
 * @file The game's sound engine: one Web Audio context, a master volume and
 * the sound switches (no music, no sound at all).
 *
 * The sounds are recordings (see shared/assets/sounds): the engine loads
 * them once, then plays them through a master volume. Browsers only allow
 * sound after the player has touched the page, but they count the touch
 * that opened it (the ticket of a journey on the home page): so the engine
 * tries to start as soon as the page opens, and if the browser says "not
 * yet" (a page opened by typing its address, an iPhone), it starts on the
 * first touch, click or key. The switches are remembered on the device.
 *
 * The mix, from the sources to the speakers:
 *
 *   effects, train → master ─┬──────────────────────────→ out → speakers
 *                            └→ reverb (the room) → wet ─↗
 *   music → musicBus → duck ─┬──────────────────────────↗
 *                            └→ reverb
 *
 * "out" is the mute switch; after it, a limiter catches the peaks when many
 * sounds meet (a burst of fireworks over the music), so nothing ever
 * crackles or distorts on a small speaker. The reverb gives every place its own room (a
 * station hall, a tunnel, the open fields); "duck" briefly lowers the music
 * while an important sound plays, so it is always heard clearly.
 */

import { setText } from '../ui/dom.js';

const MUTE_KEY = 'train/muted';
const MUSIC_KEY = 'train/music-off';
/** Overall volume when the sound is on. */
const VOLUME = 0.8;
/** Milliseconds to fade out before the engine pauses when the sound is turned off. */
const MUTE_FADE_MS = 300;
/** Seconds of the reverb's tail (how it dies away)… */
const REVERB_TAIL = 2.4;
/**
 * …and the part of it that is kept: by then it is about 30 dB down, too soft
 * to hear, and a shorter echo costs the processor less (it runs all the time).
 */
const REVERB_KEPT = 1.6;
/** A room this small is open air: the reverb is switched off there (see setSpace). */
const OPEN_AIR = 0.06;
/** How much of the music goes into the room, compared with the effects. */
const MUSIC_IN_ROOM = 0.6;
/** The music under an important sound (share of its volume), and the times to go down and back up. */
const DUCK_LEVEL = 0.35;
const DUCK_DOWN = 0.04;
const DUCK_UP = 0.35;

export class AudioEngine {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {GainNode | null} where the effects (and the train) go */
    this.master = null;
    /** @type {GainNode | null} where the music goes */
    this.musicBus = null;
    /** @type {GainNode | null} the mute switch, just before the speakers */
    this.out = null;
    /** @type {GainNode | null} how much of the room is heard */
    this.wet = null;
    /** @type {GainNode | null} lowers the music under important sounds */
    this.ducker = null;
    /** @type {ConvolverNode | null} the reverb */
    this.room = null;
    /** @type {GainNode | null} the music's way into the reverb */
    this.musicRoom = null;
    /** The sounds go into the reverb (it is switched off in the open air, see setSpace). */
    this.roomOn = false;
    /** The room asked for last, and when the reverb, gone quiet, can be switched off (audio time). */
    this.space = 0;
    this.roomOffAt = /** @type {number | null} */ (null);
    this.muted = readFlag(MUTE_KEY);
    /** The music is off (the other sounds can still be on). */
    this.musicOff = readFlag(MUSIC_KEY);
    /**
     * Name → file of every sound (or the function that makes it, for a sound
     * generated in code).
     * @type {Map<string, {url: string, normalize: boolean, lazy: boolean, generate?: (ctx: AudioContext) => Promise<AudioBuffer>}>}
     */
    this.files = new Map();
    /** @type {Map<string, AudioBuffer>} sounds ready to play */
    this.buffers = new Map();
    /** @type {Set<string>} sounds being loaded now */
    this.loading = new Set();
    /** @type {Record<string, Array<() => void>>} */
    this.listeners = {};
    const unlock = () => this.unlock();
    // iOS only counts some of these as a gesture that may start sound
    for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, { capture: true });
    // iOS: play even with the ring/silent switch on silent (Safari 16.4+), like a game, not like a notification
    const session = /** @type {any} */ (navigator).audioSession;
    if (session) {
      try {
        session.type = 'playback';
      } catch {
        // not allowed: the switch decides, as before
      }
    }
    // stop everything while the page is hidden (another tab, phone locked)
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else if (!this.muted) this.ctx.resume();
    });
    // the sound starts at once when the browser allows it (the page was opened by a touch)
    this.unlock();
  }

  /** True once sound can actually be heard. */
  get ready() {
    return !!this.ctx && this.ctx.state === 'running' && !this.muted;
  }

  /** @private Creates (or resumes) the audio context after a user gesture. */
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      this.ctx = ctx;
      this.out = ctx.createGain();
      this.out.gain.value = this.muted ? 0 : VOLUME;
      // the limiter: it only acts on the loudest peaks
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 4;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      this.out.connect(limiter).connect(ctx.destination);
      const room = ctx.createConvolver();
      room.buffer = makeRoom(ctx, REVERB_TAIL, REVERB_KEPT);
      this.room = room;
      this.wet = ctx.createGain();
      this.wet.gain.value = 0;
      room.connect(this.wet).connect(this.out);
      this.master = ctx.createGain();
      this.master.connect(this.out);
      this.master.connect(room);
      this.musicBus = ctx.createGain();
      this.ducker = ctx.createGain();
      this.musicBus.connect(this.ducker).connect(this.out);
      const musicRoom = ctx.createGain();
      musicRoom.gain.value = MUSIC_IN_ROOM;
      this.ducker.connect(musicRoom).connect(room);
      this.musicRoom = musicRoom;
      this.roomOn = true;
      for (const [name, file] of this.files) if (!file.lazy) this.load(name);
      this.emit('unlock');
      // the sound was left off last time: the engine waits, paused, until it is turned on
      if (this.muted) ctx.suspend();
    }
    // "suspended" after a pause, "interrupted" on iOS after a call or an alarm
    if (this.ctx.state !== 'running' && !this.muted && !document.hidden) this.ctx.resume();
  }

  /**
   * Declares a recorded sound; it is loaded as soon as sound is allowed
   * (or, if lazy, only when asked for with load).
   * @param {string} name
   * @param {string} url
   * @param {{normalize?: boolean, lazy?: boolean}} [options]
   *        normalize: make it as loud as it can be without distortion;
   *        lazy: load it only when needed (a long recording used in one place)
   */
  register(name, url, options = {}) {
    const file = { url, normalize: !!options.normalize, lazy: !!options.lazy };
    this.files.set(name, file);
    if (this.ctx && !file.lazy) this.load(name);
  }

  /**
   * Declares a sound made in code instead of a recording (e.g. a stream of
   * water); it is made, like a lazy recording, only when needed.
   * @param {string} name
   * @param {(ctx: AudioContext) => Promise<AudioBuffer>} generate
   */
  registerGenerated(name, generate) {
    this.files.set(name, { url: '', normalize: false, lazy: true, generate });
  }

  /**
   * Starts loading a sound, if it is not loaded or loading already (and sound
   * has been allowed). It is in `buffers` once ready.
   * @param {string} name
   */
  load(name) {
    const file = this.files.get(name);
    if (!file || !this.ctx || this.buffers.has(name) || this.loading.has(name)) return;
    this.loading.add(name);
    const ctx = this.ctx;
    const ready = file.generate
      ? file.generate(ctx).then(b => { this.buffers.set(name, b); }, () => {})
      : this.fetch(name, file.url, file.normalize);
    ready.finally(() => this.loading.delete(name));
  }

  /**
   * Forgets a loaded sound (its memory is given back); it can be loaded again.
   * @param {string} name
   */
  forget(name) {
    this.buffers.delete(name);
  }

  /**
   * @private
   * @param {string} name
   * @param {string} url
   * @param {boolean} normalize
   */
  async fetch(name, url, normalize) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;   // the file is missing: the game simply stays silent
      const data = await res.arrayBuffer();
      const ctx = /** @type {AudioContext} */ (this.ctx);
      const buffer = await ctx.decodeAudioData(data);
      if (normalize) normalizeBuffer(buffer);
      this.buffers.set(name, buffer);
    } catch {
      // a broken file only means no sound
    }
  }

  /**
   * Can a recorded sound be heard right now (loaded, sound on)?
   * @param {string} name
   */
  canPlay(name) {
    return this.ready && this.buffers.has(name);
  }

  /**
   * Seconds a recorded sound lasts (0 if it is not loaded).
   * @param {string} name
   */
  duration(name) {
    return this.buffers.get(name)?.duration ?? 0;
  }

  /**
   * Plays a recorded sound once.
   * @param {string} name
   * @param {number} [volume=1]
   * @param {{rate?: number, pan?: number}} [o]  rate: playback speed (and pitch); pan: -1 left … 1 right
   */
  play(name, volume = 1, o = {}) {
    const buffer = this.buffers.get(name);
    if (!this.ready || !buffer || !this.ctx || !this.master) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = o.rate ?? 1;
    src.connect(this.voice(volume, o.pan ?? 0));
    src.start();
  }

  /**
   * The way in for one sound: its volume and its place between the left
   * and the right speaker.
   * @param {number} volume
   * @param {number} [pan=0]  -1 left … 1 right
   * @returns {AudioNode}
   */
  voice(volume, pan = 0) {
    const ctx = /** @type {AudioContext} */ (this.ctx);
    const g = ctx.createGain();
    g.gain.value = volume;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p).connect(/** @type {GainNode} */ (this.master));
    } else {
      g.connect(/** @type {GainNode} */ (this.master));
    }
    return g;
  }

  /**
   * Lowers the music for a moment, so an important sound is heard clearly.
   * @param {number} [hold=0.8]  seconds the music stays low
   */
  duck(hold = 0.8) {
    if (!this.ctx || !this.ducker) return;
    const g = this.ducker.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(DUCK_LEVEL, now, DUCK_DOWN / 3);
    g.setTargetAtTime(1, now + hold, DUCK_UP);
  }

  /**
   * The room the sounds are heard in: up to OPEN_AIR = open fields (dry),
   * up to about 0.5 = a tunnel. Changes gently.
   * @param {number} amount
   */
  setSpace(amount) {
    if (!this.ctx || !this.wet) return;
    const now = this.ctx.currentTime;
    // in the open air there is no room: the reverb fades out, then is switched off
    const target = amount <= OPEN_AIR ? 0 : amount;
    if (target > 0) this.connectRoom(true);
    if (Math.abs(target - this.space) >= 0.005) {
      this.space = target;
      this.wet.gain.setTargetAtTime(target, now, 0.4);
      // (practically silent after five time constants, and once the last echo has died away)
      this.roomOffAt = target > 0 ? null : now + 0.4 * 5 + REVERB_KEPT;
    }
    if (this.roomOffAt !== null && now >= this.roomOffAt) {
      this.roomOffAt = null;
      this.connectRoom(false);
    }
  }

  /**
   * Lets the sounds into the reverb, or keeps them out (with nothing coming
   * in, the reverb rests and costs nothing).
   * @private
   * @param {boolean} on
   */
  connectRoom(on) {
    if (on === this.roomOn || !this.room || !this.master || !this.musicRoom) return;
    this.roomOn = on;
    if (on) {
      this.master.connect(this.room);
      this.musicRoom.connect(this.room);
    } else {
      this.master.disconnect(this.room);
      this.musicRoom.disconnect(this.room);
    }
  }

  /**
   * Listens to the engine ("unlock": sound has just become possible).
   * @param {string} type
   * @param {() => void} fn
   */
  on(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }

  /**
   * @private
   * @param {string} type
   */
  emit(type) {
    for (const fn of this.listeners[type] ?? []) fn();
  }

  /**
   * Turns the music off or on (and remembers the choice).
   * @param {boolean} off
   */
  setMusicOff(off) {
    this.musicOff = off;
    writeFlag(MUSIC_KEY, off);
  }

  /**
   * Turns all sound off or on (and remembers the choice). With the sound
   * off, the whole sound engine is paused (after a quick fade), so it costs
   * no processor time and no battery; it goes on from where it was when the
   * sound is turned on again.
   * @param {boolean} muted
   */
  setMuted(muted) {
    this.muted = muted;
    writeFlag(MUTE_KEY, muted);
    if (!this.out || !this.ctx) return;
    const ctx = this.ctx;
    this.out.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.05);
    if (!muted) {
      if (ctx.state !== 'running' && !document.hidden) ctx.resume();
      return;
    }
    // pause once the fade is over, unless the sound was turned on again meanwhile
    setTimeout(() => {
      if (this.muted && ctx.state === 'running') ctx.suspend();
    }, MUTE_FADE_MS);
  }
}

/**
 * @param {string} key
 * @returns {boolean}
 */
function readFlag(key) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {string} key
 * @param {boolean} on
 */
function writeFlag(key, on) {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // private mode: the choice simply is not remembered
  }
}

/**
 * The echo of a room, made up: two channels of noise that die away
 * exponentially, a little darker as they fade (high sounds are absorbed
 * first), with the two channels different for a wide, natural space.
 * @param {BaseAudioContext} ctx
 * @param {number} seconds  how long it takes to die away
 * @param {number} kept     seconds of it kept (the rest is too soft to hear)
 */
function makeRoom(ctx, seconds, kept) {
  const length = Math.round(ctx.sampleRate * seconds);
  const end = Math.min(length, Math.round(ctx.sampleRate * kept));
  // the last tenth of what is kept fades to nothing (no click where it is cut)
  const fade = end * 0.1;
  const buffer = ctx.createBuffer(2, end, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c);
    let low = 0;
    for (let i = 0; i < end; i++) {
      const t = i / length;
      // a one-pole low-pass that closes as the echo fades
      const k = 0.9 - 0.75 * t;
      low += k * ((Math.random() * 2 - 1) - low);
      d[i] = low * Math.pow(1 - t, 3) * 0.6 * Math.min(1, (end - i) / fade);
    }
  }
  return buffer;
}

/**
 * Scales a sound so its loudest sample reaches just under full scale.
 * @param {AudioBuffer} buffer
 */
function normalizeBuffer(buffer) {
  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  }
  if (peak < 1e-4) return;
  const k = 0.95 / peak;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= k;
  }
}

/**
 * Connects the sound button of the heads-up display. It has two states:
 * sound on (🔊: the music, the train and the effects) and sound off (🔇).
 * @param {AudioEngine} engine
 * @param {HTMLButtonElement} button
 */
export function setupSoundButton(engine, button) {
  // (an older version also had "no music": that choice can no longer be made, so it is forgotten)
  if (engine.musicOff) engine.setMusicOff(false);
  const refresh = () => {
    setText(button, engine.muted ? '🔇' : '🔊');
    const label = engine.muted ? 'Pornește sunetul' : 'Oprește sunetul';
    button.title = label;
    button.setAttribute('aria-label', label);
  };
  button.addEventListener('click', () => {
    engine.setMuted(!engine.muted);
    refresh();
  });
  refresh();
}
