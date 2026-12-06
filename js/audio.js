/* AudioFX — musik & efek suara.
 * Musik: OpenGameArt (CC0 / CC-BY 3.0) — lihat CREDITS.md.
 * Efek: 80 CC0 RPG SFX (rubberduck), 3 Heal Spells (DoKashiteru, CC-BY 3.0),
 *       sword/swish paket StarNinjas (CC0).
 */
const AudioFX = (function () {
  const MUSIC = {
    field:   { src: 'assets/audio/music_field.ogg',  vol: 0.32, loop: true },
    battle:  { src: 'assets/audio/music_battle.ogg', vol: 0.40, loop: true },
    boss:    { src: 'assets/audio/music_boss.ogg',   vol: 0.46, loop: true },
    victory: { src: 'assets/audio/music_victory.ogg', vol: 0.52, loop: false }
  };

  const SFX_FILES = {
    swing:   ['sfx_swing1.ogg', 'sfx_swing2.ogg'],
    hit:     ['sfx_hit.ogg'],
    hurt:    ['sfx_hurt.ogg'],
    heal:    ['sfx_heal.ogg'],
    catch:   ['sfx_catch.ogg'],
    level:   ['sfx_level.ogg'],
    item:    ['sfx_item.ogg'],
    faint:   ['sfx_faint.ogg'],
    roar:    ['sfx_roar.ogg'],
    whoosh:  ['sfx_whoosh.ogg']
  };

  let current = null;
  let muted = false;
  let started = false;
  const musicEls = {};
  const pools = {};
  const timers = new WeakMap();

  function makePool(names) {
    return names.map(function (src) {
      const a = new Audio();
      a.preload = 'auto';
      a.src = 'assets/audio/' + src;
      a.volume = 0.8;
      return a;
    });
  }

  function ensureStarted() {
    if (started) return;
    started = true;
    for (const k in SFX_FILES) pools[k] = makePool(SFX_FILES[k]);
    for (const k in MUSIC) {
      const a = new Audio();
      a.preload = 'auto';
      a.src = MUSIC[k].src;
      a.loop = !!MUSIC[k].loop;
      musicEls[k] = a;
    }
    try { muted = localStorage.getItem('wuxia_muted') === '1'; } catch (e) { muted = false; }
  }

  function fade(el, target, seconds, stopAfter) {
    if (!el) return;
    const prev = timers.get(el);
    if (prev) clearInterval(prev);
    const from = el.volume || 0;
    const t0 = performance.now();
    const id = setInterval(function () {
      const t = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      el.volume = from + (target - from) * t;
      if (t >= 1) {
        clearInterval(id);
        timers.delete(el);
        if (stopAfter) el.pause();
      }
    }, 30);
    timers.set(el, id);
  }

  return {
    init: ensureStarted,

    playMusic(name, fadeSeconds) {
      ensureStarted();
      const conf = MUSIC[name];
      if (!conf) return;
      const next = musicEls[name];
      if (!next) return;
      if (current === name) {
        next.volume = muted ? 0 : conf.vol;
        return;
      }
      const prev = current;
      current = name;
      next.loop = !!conf.loop;
      next.volume = 0;
      const p = next.play();
      if (p && p.catch) p.catch(function () {});
      fade(next, muted ? 0 : conf.vol, fadeSeconds || 0.9, false);
      if (prev && prev !== next) fade(musicEls[prev], 0, fadeSeconds || 0.9, true);
    },

    stopMusic(fadeSeconds) {
      fade(musicEls[current], 0, fadeSeconds || 0.4, true);
      current = null;
    },

    sfx(name, volume, rate) {
      ensureStarted();
      if (muted) return;
      const pool = pools[name];
      if (!pool || !pool.length) return;
      volume = volume == null ? 0.65 : volume;
      rate = rate || 1;
      for (const a of pool) {
        if (a.paused) {
          a.volume = volume;
          a.playbackRate = rate;
          const p = a.play();
          if (p && p.catch) p.catch(function () {});
          return;
        }
      }
      const a = pool[0].cloneNode();
      a.volume = volume;
      a.playbackRate = rate;
      a.play().catch(function () {});
    },

    click() {
      try {
        if (!this._ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this._ctx = new AC();
        }
        const ctx = this._ctx;
        if (ctx.state === 'suspended') ctx.resume();
        const t = ctx.currentTime;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(760, t);
        o.frequency.exponentialRampToValueAtTime(380, t + 0.06);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.07, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.1);
      } catch (e) { /* audio bukan kewajiban */ }
    },

    setMuted(m) {
      muted = m;
      try { localStorage.setItem('wuxia_muted', m ? '1' : '0'); } catch (e) {}
      if (m) {
        for (const k in musicEls) musicEls[k].pause();
      } else if (current) {
        const next = musicEls[current];
        const p = next.play();
        if (p && p.catch) p.catch(function () {});
        fade(next, MUSIC[current].vol, 0.4, false);
      }
    },
    get muted() { return muted; }
  };
})();