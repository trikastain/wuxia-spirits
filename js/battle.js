/* Battle — engine perang tarun, animasi, dan render. */
const Battle = {
  canvas: null,
  ctx: null,
  st: null,
  last: 0,
  time: 0,
  raf: null,
  active: false,

  init: function () {
    this.canvas = document.getElementById('world');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
  },

  start: function (enemies, opts) {
    this.init();
    const party = opts.party;
    const wanted = (opts.squad && opts.squad.length) ? opts.squad : party.slice(0, 3).map(function (m) { return m.key; });
    const squad = [];
    wanted.forEach(function (k) {
      const m = party.find(function (x) { return x.key === k; });
      if (m && squad.indexOf(m) < 0) squad.push(m);
    });
    party.forEach(function (m) {
      if (squad.length >= 3) return;
      if (squad.indexOf(m) < 0) squad.push(m);
    });
    const st = {
      party: party,
      squad: squad,
      active: squad[0] || party[0],
      enemies: enemies,
      enemyIndex: 0,
      canRun: !!opts.canRun,
      canCatch: typeof opts.canCatch === 'function' ? opts.canCatch : !!opts.canCatch,
      isBoss: !!opts.isBoss,
      isRival: !!opts.isRival,
      regionIndex: opts.regionIndex || 0,
      onWin: opts.onWin,
      onLose: opts.onLose,
      busy: false,
      over: false,
      phase2: false,
      time: 0,
      fx: { parts: [], floats: [], slash: null, shake: 0, flash: 0, catch: null },
      logLines: [],
      turn: 'player'
    };
    this.st = st;
    this.active = true;
    this.over = false;
    this.time = 0;
    this.last = performance.now();

    Screens.showBase('scr-battle');
    Screens.closeModal();
    AudioFX.playMusic(this.st.isBoss ? 'boss' : 'battle', 0.6);
    if (this.st.isBoss) AudioFX.sfx('roar', 0.7);
    const bi = document.getElementById('battle-intro');
    const enemy = this.currentEnemy();
    document.getElementById('bi-name').textContent = enemy.name;
    document.getElementById('bi-sub').textContent = 'Lv ' + enemy.level + (this.st.isBoss ? ' · Penjaga' : '');
    bi.classList.remove('show');
    void bi.offsetWidth;
    bi.classList.add('show');
    setTimeout(function () { bi.classList.remove('show'); }, 1500);
    this.log('Sebuah roh muncul! Pilih gerakanmu.');
    this.buildUI();
    this.updateUI();

    if (!this.raf) this.raf = requestAnimationFrame(this.loop.bind(this));
  },

  currentEnemy: function () {
    return this.st.enemies[this.st.enemyIndex];
  },

  log: function (msg) {
    const st = this.st;
    if (!st) return;
    st.logLines.push(msg);
    if (st.logLines.length > 40) st.logLines.shift();
    const el = document.getElementById('battle-log');
    if (el) el.textContent = msg;
  },

  setBusy: function (b) {
    if (!this.st) return;
    this.st.busy = b;
    this.updateUI();
  },

  /* ---------- UI ---------- */
  buildUI: function () {
    const p = this.st.active;
    document.getElementById('player-name').textContent = p.name;
    document.getElementById('player-level').textContent = 'Lv ' + p.level;
    document.getElementById('enemy-name').textContent = this.currentEnemy().name;
    document.getElementById('enemy-level').textContent = 'Lv ' + this.currentEnemy().level;

    const moves = document.getElementById('move-grid');
    moves.innerHTML = p.moves.map(function (id, i) {
      const m = MOVES[id];
      return '<button class="btn" data-move="' + i + '">' +
        '<span>' + m.name + '</span>' +
        '<span class="m-row"><span class="mv">' + ELEMS[m.elem].name + ' · ' + (m.cat === 'spec' ? 'Khusus' : 'Fisik') + '</span>' +
        '<span>' + (m.power ? m.power + ' | ACC ' + m.acc : 'HELP') + '</span></span>' +
        '</button>';
    }).join('');

    Array.prototype.forEach.call(moves.querySelectorAll('[data-move]'), function (b) {
      b.addEventListener('click', function () {
        AudioFX.click();
        Battle.chooseMove(parseInt(b.getAttribute('data-move'), 10));
      });
    });

    document.getElementById('sub-grid').innerHTML =
      '<button class="btn" data-sub="switch">Tukar</button>' +
      '<button class="btn" data-sub="item">Obat</button>' +
      '<button class="btn" data-sub="catch">Tangkap</button>' +
      '<button class="btn" data-sub="run">Lari</button>';

    Array.prototype.forEach.call(document.querySelectorAll('#sub-grid [data-sub]'), function (b) {
      b.addEventListener('click', function () {
        AudioFX.click();
        Battle.useSub(b.getAttribute('data-sub'));
      });
    });

    this.updateItemsCount();
    this.setActionsEnabled(true);
  },

  updateItemsCount: function () {
    const it = WX.state.items;
    document.getElementById('items-count').textContent =
      'Potion ×' + it.potions + ' · Mutiara ×' + it.pearls + ' · Antidot ×' + it.antidotes;
  },

  setActionsEnabled: function (on) {
    document.querySelectorAll('#move-grid [data-move]').forEach(function (b) {
      b.disabled = !on;
    });
    const canSwitch = this.st.party.length > 1;
    const canCatch = this.st.canCatch && this.st.canCatch();
    const canRun = this.st.canRun;
    const enemy = this.currentEnemy();
    document.querySelectorAll('#sub-grid [data-sub]').forEach(function (b) {
      const k = b.getAttribute('data-sub');
      let ok = on;
      if (k === 'switch') ok = on && canSwitch;
      if (k === 'item') ok = on && (WX.state.items.potions + WX.state.items.antidotes) > 0;
      if (k === 'catch') ok = on && canCatch && WX.state.items.pearls > 0;
      if (k === 'run') ok = on && canRun;
      b.disabled = !ok;
    });
  },

  hpClass: function (hp, max) {
    const r = hp / max;
    if (r > 0.5) return 'hp-fill';
    if (r > 0.2) return 'hp-fill warn';
    return 'hp-fill bad';
  },

  statusText: function (m) {
    const a = [];
    if (m.status.poison > 0) a.push('Racun (' + m.status.poison + ')');
    if (m.status.burn > 0) a.push('Bakar (' + m.status.burn + ')');
    if (m.status.freeze > 0) a.push('Beku (' + m.status.freeze + ')');
    return a.join(' · ');
  },

  updateUI: function () {
    if (!this.st) return;
    const st = this.st;
    const p = st.active;
    const e = this.currentEnemy();

    document.getElementById('player-name').textContent = p.name;
    document.getElementById('player-level').textContent = 'Lv ' + p.level;
    document.getElementById('player-hp').className = this.hpClass(p.hp, p.maxHp);
    document.getElementById('player-hp').style.width = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) + '%';
    document.getElementById('player-hp-text').textContent = Math.max(0, p.hp) + '/' + p.maxHp + ' HP';
    document.getElementById('player-status').textContent = this.statusText(p);

    document.getElementById('enemy-name').textContent = e.name;
    document.getElementById('enemy-level').textContent = 'Lv ' + e.level + (e.isBoss ? ' · Penjaga' : '');
    document.getElementById('enemy-hp').className = this.hpClass(e.hp, e.maxHp);
    document.getElementById('enemy-hp').style.width = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100)) + '%';
    document.getElementById('enemy-hp-text').textContent = Math.max(0, e.hp) + '/' + e.maxHp + ' HP';
    document.getElementById('enemy-status').textContent = this.statusText(e);

    const partyEl = document.getElementById('battle-party');
    const reserve = Math.max(0, st.party.length - st.squad.length);
    partyEl.innerHTML = '<div class="party-head"><span>TIM ROH</span><span>' + st.squad.length + '/3' + (reserve ? ' · +' + reserve + ' cadangan' : '') + '</span></div>' +
      st.squad.map(function (m) {
        const pct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
        const isAct = m === st.active;
        return '<div class="party-row ' + (m.hp <= 0 ? 'fainted' : '') + '">' +
          '<span class="party-name">' + (isAct ? '▶ ' : '') + m.name + '</span>' +
          '<span class="party-lv">Lv ' + m.level + '</span>' +
          '<span class="party-hp"><i style="width:' + pct + '%"></i></span>' +
          '</div>';
      }).join('');

    const ind = document.getElementById('turn-indicator');
    ind.textContent = st.busy ? '...' : (st.over ? 'Selesai' : 'Giliranmu');
    this.setActionsEnabled(!st.busy && !st.over);
  },

  /* ---------- aksi ---------- */
  chooseMove: function (i) {
    if (!this.st || this.st.busy || this.st.over) return;
    const p = this.st.active;
    const move = MOVES[p.moves[i]];
    if (!move) return;
    this.setBusy(true);
    this.runMove(i, move);
  },

  useSub: function (kind) {
    if (!this.st || this.st.busy || this.st.over) return;
    if (kind === 'switch') this.pickSwitch();
    else if (kind === 'item') this.pickItem();
    else if (kind === 'catch') this.doCatch();
    else if (kind === 'run') this.doRun();
  },

  runMove: async function (i, move) {
    const st = this.st;
    const p = st.active;
    const e = this.currentEnemy();

    if (move.acc < 100 && Math.random() * 100 > move.acc) {
      this.log(p.name + ' gagal menyerang!');
      AudioFX.sfx('hit', 0.22);
      await this.wait(420);
      this.setBusy(false);
      return;
    }

    p.action = 'attack';
    p.t = 0;
    this.st.fx.slash = { x: p._x || 300, y: 250, t: 0, life: 0.34, dir: 1 };
    AudioFX.sfx('swing', 0.55, 0.95 + Math.random() * 0.15);
    this.log(p.name + ' menggunakan ' + move.name + '!');
    await this.wait(290);

    let dmg = 0;
    if (move.power > 0) {
      dmg = this.computeDamage(p, e, move);
      e.hp = Math.max(0, e.hp - dmg);
      if (move.effect && move.effect.type !== 'heal') this.applyEffect(e, move.effect, p);
    } else if (move.effect && move.effect.type === 'heal') {
      const amount = Math.floor(p.maxHp * move.effect.pct / 100);
      p.hp = Math.min(p.maxHp, p.hp + amount);
      this.log(p.name + ' pulihkan ' + amount + ' HP.');
    }

    e.action = 'hit';
    e.t = 0;
    if (dmg > 0) {
      this.spawnHit(e, dmg, move.elem);
      AudioFX.sfx('hit', 0.62, 0.95 + Math.random() * 0.1);
      this.st.fx.shake = 7;
      this.st.fx.flash = 0.18;
    }
    this.updateUI();
    await this.wait(300);

    if (e.hp <= 0) {
      await this.finishEnemyFaint();
      return;
    }
    await this.enemyTurn();
    await this.tickRound();
    this.setBusy(false);
  },

  enemyTurn: async function () {
    const st = this.st;
    const e = this.currentEnemy();
    const p = st.active;
    if (!e || e.hp <= 0) return;

    if (e.status.freeze > 0) {
      e.status.freeze--;
      this.log(e.name + ' terkurung dingin dan tidak bisa bergerak...');
      await this.wait(430);
      if (e.status.freeze === 0) this.log(e.name + ' melepas kebekuan.');
      return;
    }

    const move = this.chooseEnemyMove(e, p);
    e.action = 'attack';
    e.t = 0;
    AudioFX.sfx('swing', 0.48, 0.9 + Math.random() * 0.18);
    this.log(e.name + ' menggunakan ' + move.name + '!');
    await this.wait(260);

    const dmg = move.power > 0 ? this.computeDamage(e, p, move) : 0;
    if (dmg > 0) {
      p.hp = Math.max(0, p.hp - dmg);
      if (move.effect && move.effect.type !== 'heal') this.applyEffect(p, move.effect, e);
      p.action = 'hit';
      p.t = 0;
      this.spawnHit(p, dmg, move.elem);
      AudioFX.sfx('hit', 0.55);
      st.fx.shake = 6;
      st.fx.flash = 0.14;
    } else if (move.effect && move.effect.type === 'heal') {
      const amount = Math.floor(e.maxHp * move.effect.pct / 100);
      e.hp = Math.min(e.maxHp, e.hp + amount);
      this.log(e.name + ' pulihkan ' + amount + ' HP.');
    }
    this.updateUI();
    await this.wait(260);
  },

  tickRound: async function () {
    const st = this.st;
    this.tickStatus(st.active);
    this.tickStatus(this.currentEnemy());
    this.updateUI();
    const e = this.currentEnemy();
    if (st.isBoss && !st.phase2 && e && e.hp > 0 && e.hp < e.maxHp * 0.5) {
      st.phase2 = true;
      this.log(e.name + ' ... bangkit! Serangannya meningkat.');
      AudioFX.sfx('roar', 0.85);
      st.fx.shake = 12;
      st.fx.flash = 0.30;
      e.hp = Math.min(e.maxHp, e.hp + Math.floor(e.maxHp * 0.12));
    }
    if (e && e.hp <= 0) { await this.finishEnemyFaint(); return; }
    if (st.active.hp <= 0) { await this.finishPlayerFaint(); }
  },

  tickStatus: function (m) {
    if (!m || m.hp <= 0) return;
    if (m.status.poison > 0) {
      const dmg = Math.max(1, Math.floor(m.maxHp / 12));
      m.hp = Math.max(0, m.hp - dmg);
      this.log(m.name + ' menderita racun (' + dmg + ' HP).');
      this.spawnFloat(m, '-' + dmg, '#8fb86b');
      m.status.poison--;
      if (m.hp <= 0) m.hp = 0;
    }
    if (m.status.burn > 0) {
      const dmg = Math.max(1, Math.floor(m.maxHp / 16));
      m.hp = Math.max(0, m.hp - dmg);
      this.log(m.name + ' terluka oleh lendirian api (' + dmg + ' HP).');
      this.spawnFloat(m, '-' + dmg, '#ff9a5a');
      this.st.fx.parts.push({ x: 300, y: 260, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 30, t: 0, life: 0.4, size: 2, color: '#ff8a45' });
      m.status.burn--;
      if (m.hp <= 0) m.hp = 0;
    }
  },

  applyEffect: function (target, eff, att) {
    if (eff.type === 'poison' && Math.random() < eff.chance / 100) {
      target.status.poison = 3;
      this.log(target.name + ' terkeracun!');
      this.spawnFloat(target, 'RACUN', '#8fb86b', 14);
    } else if (eff.type === 'drop') {
      const turns = eff.turns || 2;
      if (target.mods && target.mods.stat === eff.stat) target.mods.turns = Math.max(target.mods.turns, turns);
      else target.mods = { stat: eff.stat, mult: 0.75, turns: turns };
      this.log(target.name + ' terlemah!');
    } else if (eff.type === 'burn') {
      target.status.burn = eff.turns || 3;
      this.log(target.name + ' luka terbakar!');
      this.spawnFloat(target, 'BAKAR', '#ff9a5a', 14);
    } else if (eff.type === 'freeze') {
      target.status.freeze = eff.turns || 2;
      this.log(target.name + ' membeku!');
      this.spawnFloat(target, 'BEKU', '#bfeaff', 14);
    }
  },

  computeDamage: function (att, def, move) {
    if (move.power <= 0) return 0;
    const defVal = Math.max(1, def.def * (def.mods && def.mods.stat === 'def' ? def.mods.mult : 1));
    const atkVal = Math.max(1, att.atk * (att.mods && att.mods.stat === 'atk' ? att.mods.mult : 1));
    const lvlFactor = att.level / 15;
    const eff = effectiveness(att.elem, def.elem);
    const stab = move.elem === att.elem ? 1.5 : 1;
    const crit = Math.random() < 0.09 ? 1.5 : 1;
    const rand = 0.85 + Math.random() * 0.15;
    return Math.max(1, Math.floor(move.power * lvlFactor * (atkVal / defVal) * eff * stab * crit * rand));
  },

  chooseEnemyMove: function (e, p) {
    const moves = e.moves.map(function (id) { return MOVES[id]; });
    const heal = moves.find(function (m) { return m.effect && m.effect.type === 'heal'; });
    if (heal && e.hp < e.maxHp * 0.38 && Math.random() < 0.55) return heal;
    const strong = moves.filter(function (m) { return m.power >= 60; });
    const pool = strong.length && Math.random() < 0.75 ? strong : moves;
    return pool[Math.floor(Math.random() * pool.length)];
  },

  /* ---------- kekalahan / kematian ---------- */
  async function_wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
  wait: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },

  async finishEnemyFaint() {
    const st = this.st;
    const e = this.currentEnemy();
    if (!e || e.hp > 0) return;
    e.action = 'death';
    e.t = 0;
    AudioFX.sfx('faint', 0.62);
    this.log(e.name + ' merasa lemah...');
    await this.wait(950);
    await this.gainExp(e);

    if (this.st.enemyIndex < this.st.enemies.length - 1) {
      this.st.enemyIndex++;
      const ne = this.currentEnemy();
      this.log(ne.name + ' hadap kau!');
      ne.action = 'idle';
      this.buildUI();
      this.updateUI();
      await this.wait(500);
      this.setBusy(false);
      return;
    }
    this.victory();
  },

  async gainExp(e) {
    const st = this.st;
    const p = st.active;
    const xp = xpFor(e);
    p.xp = (p.xp || 0) + xp;
    this.log(e.name + ' dikalahkan! ' + p.name + ' mendapat ' + xp + ' EXP.');
    AudioFX.sfx('whoosh', 0.4, 1.35);
    this.updateUI();

    let guard = 0;
    while (p.xp >= expNext(p.level) && guard++ < 10) {
      p.xp -= expNext(p.level);
      const before = { hp: p.maxHp, atk: p.atk, def: p.def, spd: p.spd, lvl: p.level };
      gainLevel(p);
      WX.state.stats.levels = (WX.state.stats.levels || 0) + 1;
      AudioFX.sfx('level', 0.55);
      await this.levelUpModal(p, before);
      this.updateUI();
    }
  },

  levelUpModal: function (m, before) {
    const rows = [];
    if (before.hp !== m.maxHp) rows.push(['HP', '+' + (m.maxHp - before.hp)]);
    if (before.atk !== m.atk) rows.push(['ATK', '+' + (m.atk - before.atk)]);
    if (before.def !== m.def) rows.push(['DEF', '+' + (m.def - before.def)]);
    if (before.spd !== m.spd) rows.push(['SPD', '+' + (m.spd - before.spd)]);
    this.log(m.name + ' naik ke level ' + m.level + '!');
    return new Promise(function (resolve) {
      const cards = rows.map(function (r) {
        return '<div class="item-card" style="flex:1;flex-direction:column;align-items:flex-start;gap:2px">' +
          '<span class="muted small">' + r[0] + '</span><b style="font-size:20px">' + r[1] + '</b></div>';
      }).join('');
      Screens.modal(
        '<div class="modal-head"><div><div class="modal-kicker">Pertumbuhan Roh</div><h2>' + m.name + ' → Lv ' + m.level + '</h2></div>' +
        '<img src="' + (Art.portraits[m.key] ? Art.portraits[m.key].src : 'assets/sprites/portraits/' + MONSTERS[m.key].sprite + '.png') + '" alt="" style="width:78px;height:78px"></div>' +
        '<p class="muted">Roh ini menyatu dengan pengalaman baru.</p>' +
        '<div style="display:flex;gap:8px;margin:16px 0">' + cards + '</div>' +
        '<div class="modal-foot"><span>Lima elemen menyaksikan.</span><button class="btn primary" id="lv-continue">Teruskan</button></div>',
        { onMount: function () {
            document.getElementById('lv-continue').onclick = function () { Screens.closeModal(); resolve(true); };
          } }
      );
    });
  },

  async finishPlayerFaint() {
    const st = this.st;
    const next = st.squad.find(function (m) { return m.hp > 0 && m !== st.active; });
    if (!next) {
      st.over = true;
      st.active.action = 'death';
      st.active.t = 0;
      AudioFX.stopMusic(0.4);
      AudioFX.sfx('faint', 0.65);
      this.log('Kau jatuh...');
      await this.wait(1200);
      if (st.onLose) st.onLose(st);
      return;
    }
    st.active.action = 'death';
    st.active.t = 0;
    this.log(st.active.name + ' jatuh!');
    await this.wait(1000);
    st.active = next;
    next.action = 'idle';
    next.t = 0;
    this.log(next.name + ' menggantikan rombongan!');
    this.buildUI();
    this.updateUI();
  },

  victory: function () {
    const st = this.st;
    st.over = true;
    AudioFX.playMusic('victory', 0.8);
    if (st.onWin) setTimeout(function () { st.onWin(st); }, 500);
  },

  /* ---------- items / switch / run / catch ---------- */
  pickItem: function () {
    const st = this.st;
    const it = WX.state.items;
    const p = st.active;
    const canP = it.potions > 0;
    const canA = it.antidotes > 0 && p.status.poison > 0;
    if (!canP && !canA) { this.log('Tidak ada yang bisa kau pakai.'); return; }

    let html = '<div class="modal-head"><div><div class="modal-kicker">Isi Bendungan</div><h2>Pakai Obat</h2></div>' +
      '<button class="btn tiny modal-close" data-close>Selesai</button></div>' +
      '<p class="muted">Gunakan pada ' + p.name + ' (' + p.hp + '/' + p.maxHp + ' HP).</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin:16px 0">' +
      (canP ? '<button class="btn" data-item="potion" style="text-align:left"><b>Potion</b><div class="muted small">Memulihkan 45 HP.</div></button>' : '') +
      (canA ? '<button class="btn" data-item="antidote" style="text-align:left"><b>Antidot</b><div class="muted small">Menghilangkan racun.</div></button>' : '') +
      '</div><div class="modal-foot"><span>Hanya satu pemakaian per giliran.</span><button class="btn small" data-close>Batal</button></div>';

    Screens.modal(html, {
      onMount: function () {
        document.querySelectorAll('[data-item]').forEach(function (b) {
          b.onclick = function () {
            const kind = b.getAttribute('data-item');
            Screens.closeModal();
            Battle.useItem(kind);
          };
        });
      }
    });
  },

  useItem: function (kind) {
    const st = this.st;
    const p = st.active;
    const it = WX.state.items;
    if (kind === 'potion' && it.potions > 0) {
      it.potions--;
      const amount = 45;
      p.hp = Math.min(p.maxHp, p.hp + amount);
      this.log(p.name + ' memakai Potion (+' + amount + ' HP).');
    } else if (kind === 'antidote' && it.antidotes > 0) {
      it.antidotes--;
      p.status.poison = 0;
      this.log(p.name + ' dibersihkan dari racun.');
    }
    if (kind === 'potion' || kind === 'antidote') AudioFX.sfx('heal', 0.55);
    this.updateItemsCount();
    this.updateUI();
    this.enemyTurn().then(() => this.tickRound()).then(() => this.setBusy(false));
  },

  pickSwitch: function () {
    const st = this.st;
    const alive = st.squad.filter(function (m) { return m.hp > 0; });
    if (alive.length < 2) { this.log('Tidak ada roh lain untuk ditukar.'); return; }
    const html = '<div class="modal-head"><div><div class="modal-kicker">Penukaran</div><h2>Tukar Roh</h2></div>' +
      '<button class="btn tiny modal-close" data-close>Batal</button></div>' +
      '<p class="muted">Tim aktif: ' + st.squad.length + ' roh. Pilih roh yang akan menyatu di lapangan.</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin:16px 0">' +
      alive.map(function (m) {
        const idx = st.squad.indexOf(m);
        return '<button class="btn" data-switch="' + idx + '" style="text-align:left">' +
          '<b>' + m.name + '</b> <span class="muted small">Lv ' + m.level + ' · ' + m.hp + '/' + m.maxHp + ' HP</span></button>';
      }).join('') +
      '</div><div class="modal-foot"><span>Roh cadangan tidak ikut dalam pertarungan.</span><button class="btn small" data-close>Batal</button></div>';

    Screens.modal(html, {
      onMount: function () {
        document.querySelectorAll('[data-switch]').forEach(function (b) {
          b.onclick = function () {
            const idx = parseInt(b.getAttribute('data-switch'), 10);
            Screens.closeModal();
            Battle.switchTo(idx);
          };
        });
      }
    });
  },

  switchTo: function (idx) {
    const st = this.st;
    const m = st.squad[idx];
    if (!m || m.hp <= 0 || m === st.active) return;
    st.active = m;
    this.log(m.name + ' melangkah ke depan!');
    this.buildUI();
    this.updateUI();
  },

  async doRun() {
    const st = this.st;
    const e = this.currentEnemy();
    if (st.isBoss || st.isRival) { this.log('Kau tidak bisa lari dari penjaga!'); return; }
    const chance = Math.max(0.15, Math.min(0.9, 0.55 + (st.active.level - e.level) * 0.04));
    if (Math.random() < chance) {
      this.log('Kau berhasil lolos!');
      AudioFX.sfx('whoosh', 0.5, 1.2);
      st.over = true;
      this.endRun();
    } else {
      this.log('Kau tidak bisa lolos!');
      AudioFX.sfx('hit', 0.3);
      await this.wait(350);
      await this.enemyTurn();
      await this.tickRound();
      this.setBusy(false);
    }
  },

  endRun: function () {
    const st = this.st;
    st.over = true;
    if (st.onWin) st.onWin(st, 'ran');
    this.cleanup();
  },

  async doCatch() {
    const st = this.st;
    const e = this.currentEnemy();
    const it = WX.state.items;
    if (st.isBoss || st.isRival) { this.log('Penjaga tidak bisa ditangkap.'); return; }
    if (it.pearls <= 0) { this.log('Kau tidak membawa Mutiara Roh.'); return; }
    if (st.party.length >= 6) { this.log('Timmu sudah sempurna (6/6).'); return; }

    it.pearls--;
    this.updateItemsCount();
    this.setBusy(true);
    AudioFX.sfx('catch', 0.7, 1);
    st.fx.catch = { t: 0, ok: false };

    await this.wait(420);
    const ratio = e.hp / e.maxHp;
    const chance = Math.min(0.95, 0.42 + 0.55 * (1 - ratio) + (e.status.poison > 0 ? 0.08 : 0));
    const ok = Math.random() < chance;
    st.fx.catch.ok = ok;
    this.log(ok ? e.name + ' tertangkap dalam mutiara!' : 'Mutiara itu gagal...');

    await this.wait(650);
    if (ok) {
      e.isPlayer = true;
      e.name = MONSTERS[e.key].name;
      st.party.push(e);
      WX.state.dex[e.key] = { seen: true, caught: true };
      if (!WX.state.dex[e.key]) WX.state.dex[e.key] = { seen: true, caught: true };
      WX.state.dex[e.key].caught = true;
      this.updateUI();
      AudioFX.sfx('victory', 0.5, 1.2);
      await this.wait(500);
      st.over = true;
      this.cleanup();
      if (st.onWin) st.onWin(st, 'caught');
    } else {
      await this.wait(300);
      await this.enemyTurn();
      await this.tickRound();
      this.setBusy(false);
    }
  },

  /* ---------- render ---------- */
  loop: function (now) {
    if (!this.active) return;
    const st = this.st;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;

    st.active.t += dt;
    st.enemies[st.enemyIndex].t += dt;

    const fx = st.fx;
    fx.shake = Math.max(0, fx.shake - dt * 30);
    fx.flash = Math.max(0, fx.flash - dt * 2.2);
    if (fx.slash) { fx.slash.t += dt; if (fx.slash.t > fx.slash.life) fx.slash = null; }
    if (fx.catch) { fx.catch.t += dt; if (fx.catch.t > 1.6) fx.catch = null; }
    fx.parts = fx.parts.filter(function (p) { p.t += dt; return p.t < p.life; });
    fx.floats = fx.floats.filter(function (p) { p.t += dt; return p.t < p.life; });

    this.draw(dt);
    this.raf = requestAnimationFrame(this.loop.bind(this));
  },

  draw: function (dt) {
    const ctx = this.ctx;
    const st = this.st;
    const region = REGIONS[st.regionIndex] || REGIONS[0];
    ctx.save();

    if (st.fx.shake > 0.2) {
      const s = st.fx.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    Art.drawBackground(st.regionIndex, 'rgba(10,24,34,0.18)', true);
    Art.drawAtmosphere(st.regionIndex, this.time, 0.45);

    // kabut
    ctx.save();
    ctx.globalAlpha = 0.10;
    for (let i = 0; i < 5; i++) {
      const x = ((this.time * (8 + i * 3) + i * 240) % (W + 300)) - 150;
      const y = 120 + ((i * 97) % 260);
      ctx.fillStyle = i % 2 ? '#cfe8ff' : '#e8dcc4';
      ctx.beginPath();
      ctx.ellipse(x, y, 170, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const e = this.currentEnemy();
    const p = st.active;

    Art.drawShadow(700, 392, 190, 0.5);
    Art.drawShadow(300, 330, 210, 0.5);

    this.drawFighter(e, 700, 392, 205, -1, 'enemy');
    this.drawFighter(p, 300, 328, 215, 1, 'player');

    this.drawFX();

    if (st.fx.flash > 0) {
      ctx.fillStyle = 'rgba(255,245,220,' + (st.fx.flash * 0.45) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  },

  bgOffset: function (idx) {
    return [0.44, 0.55, 0.63, 0.74][idx] || 0.5;
  },

  drawFighter: function (f, cx, groundY, height, dir, role) {
    const ctx = this.ctx;
    let t = Number.isFinite(f.t) ? f.t : 0;
    if (!Number.isFinite(f.t)) f.t = 0;
    const action = f.action || 'idle';
    const frames = this.framesFor(f.sprite, action);
    let frame = 0;
    let offX = 0;
    let offY = 0;

    if (action === 'idle') {
      frame = Math.floor(t * 1.8) % 3;
      offY = Math.sin(t * 2.1) * 1.6;
    } else if (action === 'attack') {
      frame = Math.min(frames - 1, Math.floor(t / 0.115));
      const p = Math.min(1, t / 0.45);
      offX = Math.sin(p * Math.PI) * 30 * dir;
      offY = -Math.sin(p * Math.PI) * 8;
    } else if (action === 'hurt') {
      frame = Math.min(1, Math.floor(t / 0.09));
      offX = Math.sin(t * 70) * 5;
      offY = -3;
    } else if (action === 'death') {
      frame = Math.min(frames - 1, Math.floor(t / 0.2));
      offY = Math.min(26, t * 22);
    } else {
      frame = Math.floor(t * 1.8) % 3;
    }

    // aura elemen
    const elem = ELEMS[f.elem];
    ctx.save();
    ctx.globalAlpha = action === 'death' ? 0.03 : 0.13;
    ctx.fillStyle = elem.color;
    ctx.beginPath();
    ctx.ellipse(cx, groundY - height * 0.9, height * 0.5, height * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    Art.drawMonster(f.sprite, action, frame, cx + offX, groundY + offY, height, { flip: dir < 0 });

    const petKey = MONSTERS[f.key] && MONSTERS[f.key].pet;
    if (petKey && f.hp > 0 && SPRITES.creatures[petKey]) {
      const ph = Math.max(26, height * 0.38);
      const px = cx - dir * height * 0.55;
      Art.drawMonster(petKey, 'idle', Math.floor(t * 2) % 3, px, groundY + 2, ph, { flip: dir < 0 });
    }

    if (action === 'attack') {
      const prog = Math.min(1, t / 0.45);
      ctx.save();
      ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.8;
      ctx.strokeStyle = ELEMS[f.elem].color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx + dir * 46, groundY - height * 0.62, 42 + prog * 18, -0.9, 0.9);
      ctx.stroke();
      ctx.restore();
    }
  },

  framesFor: function (spriteKey, action) {
    const meta = SPRITES.creatures[spriteKey];
    if (!meta) return 3;
    const sh = meta.sheets[action] || meta.sheets.idle;
    return sh.frames;
  },

  spawnHit: function (f, amount, elem) {
    const cx = f === this.st.active ? 300 : 700;
    const groundY = f === this.st.active ? 328 : 392;
    const e = ELEMS[elem || f.elem];
    const hot = (elem || f.elem) === 'fire' ? '#ffd08a' : (elem || f.elem) === 'water' ? '#bfeaff' : (elem || f.elem) === 'wood' ? '#ddf0b8' : (elem || f.elem) === 'metal' ? '#f4f4f4' : '#f0d0a0';
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 170;
      this.st.fx.parts.push({
        x: cx, y: groundY - 90,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        t: 0, life: 0.35 + Math.random() * 0.3,
        size: 1 + Math.random() * 3, color: i % 4 === 0 ? hot : e.color
      });
    }
    this.spawnFloat(f, '-' + amount, '#ffe9bd', 22);
  },

  spawnFloat: function (f, text, color, size) {
    const cx = f === this.st.active ? 300 : 700;
    const groundY = f === this.st.active ? 328 : 392;
    this.st.fx.floats.push({
      x: cx, y: groundY - 200 + Math.random() * -30,
      vy: -46, t: 0, life: 0.9, text: text, color: color, size: size || 20
    });
  },

  drawFX: function () {
    const ctx = this.ctx;
    const st = this.st;
    const fx = st.fx;

    ctx.save();
    fx.parts.forEach(function (p) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    fx.floats.forEach(function (p) {
      const a = Math.min(1, p.t / 0.15) * (1 - (p.t - 0.55) / 0.45);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.font = 'bold ' + (p.size || 20) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;

    if (fx.slash) {
      const s = fx.slash;
      const a = 1 - s.t / s.life;
      ctx.save();
      ctx.globalAlpha = a * 0.8;
      ctx.strokeStyle = '#fff2cf';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 50, -0.7, 0.7);
      ctx.stroke();
      ctx.restore();
    }

    if (fx.catch) {
      const c = fx.catch;
      const e = this.currentEnemy();
      const prog = Math.min(1, c.t / 0.42);
      let x = 300 + (700 - 300) * prog;
      let y = 250 - Math.sin(prog * Math.PI) * 130;
      if (c.t > 0.42) {
        const shake = Math.abs(Math.sin(c.t * 40)) * 6;
        x = 700 + (Math.random() - 0.5) * shake;
        y = 392 - 110;
      }
      ctx.save();
      ctx.fillStyle = '#e8e2d2';
      ctx.strokeStyle = '#2a2118';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cf5a47';
      ctx.beginPath();
      ctx.arc(x, y, 24, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a2118';
      ctx.fillRect(x - 24, y - 3, 48, 6);
      ctx.restore();
    }
  },

  cleanup: function () {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    const bi = document.getElementById('battle-intro');
    if (bi) bi.classList.remove('show');
  },

  /* ---------- modal choices ---------- */
  choice: function (html, onChoice) {
    Screens.modal(html, {
      onMount: function () {
        document.querySelectorAll('#modal-content [data-choice]').forEach(function (b) {
          b.onclick = function () {
            Screens.closeModal();
            onChoice(b.getAttribute('data-choice'));
          };
        });
      }
    });
  }
};