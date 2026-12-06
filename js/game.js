/* Game — state, simpan, peta, alur cerita, dan router. */
(function () {
  const canvas = document.getElementById('world');
  const stage = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  const Game = {
    sel: 0,
    time: 0,
    last: 0,
    muted: false
  };

  const NODES = [[168, 428], [322, 352], [448, 238], [516, 352]];
  const BG_OFFSET = [0.44, 0.55, 0.63, 0.74];

  /* ---------- boot ---------- */
  function boot() {
    buildStarterCards();
    bindUI();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('click', onCanvasClick);

    Art.load();
    AudioFX.init();
    AudioFX.playMusic('field', 1.2);

    updateContinueButton();

    let tries = 0;
    const waitArt = setInterval(function () {
      tries++;
      if (Art.ready || tries > 200) {
        clearInterval(waitArt);
        document.getElementById('loading').classList.add('hidden');
        Screens.showBase('scr-title');
        requestAnimationFrame(loop);
      }
    }, 50);

    // debug / otomatis test
    window.WX = WX;
    window.Game = Game;
    window.Battle = Battle;
    window.WX.debug = {
      startWild: startWild,
      startBoss: startBoss,
      startRival: startRival,
      enterHub: enterHub,
      addMonster: function (key, level) {
        const m = makeMonster(key, level || 10);
        WX.state.party.push(m);
        return m;
      },
      showEnding: showEnding,
      levelAll: function (n) {
        WX.state.party.forEach(function (m) { for (let i = 0; i < (n || 10); i++) gainLevel(m); });
      }
    };
  }

  function resize() {
    const s = Math.min(window.innerWidth / 960, window.innerHeight / 640);
    stage.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  }

  /* ---------- loop ---------- */
  function loop(now) {
    if (!Battle.active) {
      Game.time += 0.016;
      drawScene(now);
    }
    requestAnimationFrame(loop);
  }

  function drawScene(now) {
    const t = Game.time;
    const region = WX.state ? WX.state.currentRegion : 0;
    ctx.imageSmoothingEnabled = true;

    if (WX.screen === 'map') {
      Art.drawBackground(0, 'rgba(8,14,20,0.05)', false, 0.10);
      Art.drawAtmosphere(0, t, 0.38);
      drawMap(t);
      return;
    }
    if (WX.screen === 'hub') {
      Art.drawBackground(region, 'rgba(8,18,26,0.10)', true, 0.16);
      Art.drawAtmosphere(region, t, 0.72);
      return;
    }
    if (WX.screen === 'battle') return;

    if (WX.screen === 'title') {
      Art.drawBackground(1, 'rgba(12,14,20,0.03)', false, 0.13);
      Art.drawAtmosphere(1, t, 0.72);
      // dua roh menunggu di tepi peta
      ctx.save();
      ctx.globalAlpha = 0.98;
      Art.drawShadow(196, 636, 250, 0.55);
      Art.drawMonster('demon', 'idle', Math.floor(t * 1.8) % 3, 196, 636, 345, { flip: false });
      Art.drawShadow(768, 636, 290, 0.55);
      Art.drawMonster('dragon', 'idle', Math.floor(t * 1.8) % 3, 768, 636, 360, { flip: false });
      ctx.restore();
      drawEmbers(t);
      return;
    }

    if (WX.screen === 'prologue') {
      Art.drawBackground(0, 'rgba(10,16,24,0.22)', true, 0.18);
      Art.drawAtmosphere(0, t, 0.55);
      return;
    }

    if (WX.screen === 'starter') {
      Art.drawBackground(0, 'rgba(8,12,18,0.35)', true, 0.22);
      Art.drawAtmosphere(0, t, 0.5);
      return;
    }

    Art.drawBackground(0, 'rgba(6,10,14,0.6)', true, 0.3);
  }

  function drawEmbers(t) {
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const x = (i * 137.5 + Math.sin(t * 0.3 + i) * 30) % 1000;
      const y = (i * 89.3 - t * (9 + (i % 5) * 3)) % 640;
      const a = 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2 + i));
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = i % 3 === 0 ? '#e8c87a' : '#d8b46a';
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- peta ---------- */
  function nodePos(i) { return NODES[i]; }

  function drawMap(t) {
    Art.drawBackground(0, 'rgba(8,14,20,0.05)', false, 0.10);
    const s = WX.state;
    const unlocked = s ? s.progress.region : 0;

    // jalur
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < NODES.length - 1; i++) {
      const a = nodePos(i);
      const b = nodePos(i + 1);
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2 + (i % 2 ? 40 : -20);
      ctx.setLineDash([3, 13]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(mx, my, b[0], b[1]);
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(4,7,11,0.72)';
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = i < unlocked ? 'rgba(238,205,132,0.95)' : 'rgba(178,172,150,0.38)';
      ctx.stroke();

      // bintik bergerak di jalur
      const prog = (t * 0.12 + i * 0.31) % 1;
      const bx = (a[0] + (b[0] - a[0]) * prog);
      const by = (a[1] + (b[1] - a[1]) * prog + Math.sin(prog * Math.PI) * (my - (a[1] + b[1]) / 2));
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = REGIONS[i].accent;
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    NODES.forEach(function (p, i) {
      const r = REGIONS[i];
      const locked = i > unlocked;
      const cleared = s && s.progress.cleared[i];
      const sel = Game.sel === i;
      const pulse = 0.5 + Math.sin(t * 2.4 + i) * 0.5;

      ctx.save();
      if (sel) {
        ctx.globalAlpha = 0.30 + pulse * 0.28;
        ctx.strokeStyle = r.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 40 + pulse * 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      // cahaya di belakang simpul
      ctx.globalAlpha = 0.10 + (sel ? 0.10 : 0);
      ctx.fillStyle = r.accent;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 46 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(p[0], p[1], 25, 0, Math.PI * 2);
      ctx.fillStyle = locked ? 'rgba(14,19,25,0.97)' : (cleared ? 'rgba(35,58,38,0.98)' : 'rgba(22,32,43,0.98)');
      ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(120,128,136,0.8)' : r.accent;
      ctx.lineWidth = sel ? 3 : 2;
      ctx.stroke();

      Art.drawEmblem(i, p[0], p[1] + 1, 15, sel);

      ctx.font = '600 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = locked ? '#7b756a' : (cleared ? '#cfe8c2' : '#f5ecd7');
      ctx.fillText(String(i + 1), p[0], p[1] + 41);

      const lw = ctx.measureText(r.name).width + 24;
      ctx.fillStyle = 'rgba(5,9,13,0.82)';
      ctx.beginPath();
      ctx.roundRect(p[0] - lw / 2, p[1] + 52, lw, 26, 7);
      ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(120,128,136,0.28)' : 'rgba(232,214,168,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = '600 12px Georgia, serif';
      ctx.fillStyle = locked ? '#a9a192' : '#f8efdb';
      ctx.fillText(r.name, p[0], p[1] + 68);
      ctx.restore();
    });

    // label peta
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(6, 10, 14, 0.60)';
    ctx.fillRect(36, 62, 536, 60);
    ctx.strokeStyle = 'rgba(232, 214, 168, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(36.5, 62.5, 535, 59);
    ctx.globalAlpha = 0.95;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2dfae';
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillText('— Jianghu · jalur empat penjaga', 48, 86);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(226, 214, 190, 0.88)';
    ctx.fillText('Klik simpul untuk memilih wilayah · sisakan 2 eksplorasi untuk membuka penjaga', 48, 108);
    ctx.restore();
  }

  function handleMapClick(x, y) {
    if (WX.screen !== 'map') return;
    let best = -1;
    let bestD = 34;
    NODES.forEach(function (p, i) {
      const d = Math.hypot(x - p[0], y - p[1]);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) selectRegion(best);
  }

  function selectRegion(i) {
    const s = WX.state;
    if (i > s.progress.region) {
      Screens.toast('Kau belum mencapai wilayah ini.');
      return;
    }
    Game.sel = i;
    AudioFX.click();
    updateMapPanel();
  }

  function updateMapPanel() {
    const s = WX.state;
    if (!s) return;
    const i = Math.max(0, Math.min(3, Game.sel));
    const r = REGIONS[i];
    const unlocked = i <= s.progress.region;
    document.getElementById('map-kicker').textContent = 'Wilayah ' + r.numeral + ' · ' + (s.progress.cleared[i] ? 'Dikuasai' : 'Terjungkal');
    document.getElementById('map-name').textContent = r.name;
    document.getElementById('map-desc').textContent = r.desc;
    const wildNames = r.wild.map(function (w) {
      return MONSTERS[w[0]].name + ' Lv ' + w[1] + '-' + w[2];
    }).join(' · ');
    const bossState = s.progress.cleared[i] ? 'telah dikuasai' : ((s.progress.explored[i] || 0) >= 2 ? 'siap dihadapi' : 'tersembunyi · ' + (s.progress.explored[i] || 0) + '/2');
    document.getElementById('map-roster').innerHTML =
      '<div class="map-info-row"><span>Roh liar</span><b>' + wildNames + '</b></div>' +
      '<div class="map-info-row"><span>Penjaga</span><b>' + r.boss.name + ' · Lv ' + r.boss.level + ' <em>(' + bossState + ')</em></b></div>' +
      '<div class="map-info-row"><span>Hadiah</span><b>' + (r.reward.potions ? r.reward.potions + ' Potion, ' : '') + (r.reward.pearls ? r.reward.pearls + ' Mutiara' : '') + '</b></div>';
    const enter = document.getElementById('map-enter');
    enter.textContent = s.progress.cleared[i] ? 'Kembali ke Wilayah' : 'Masuk ke Wilayah';
    enter.disabled = !unlocked;

    const st = s.stats || { battles: 0, wins: 0, catches: 0, levels: 0 };
    const meta = document.getElementById('map-meta');
    if (meta) {
      meta.innerHTML =
        '<div class="map-meta-row"><span>Pertempuran</span><b>' + st.battles + '</b></div>' +
        '<div class="map-meta-row"><span>Kemenangan</span><b>' + st.wins + '</b></div>' +
        '<div class="map-meta-row"><span>Roh ditangkap</span><b>' + st.catches + '</b></div>' +
        '<div class="map-meta-row"><span>Level-up</span><b>' + st.levels + '</b></div>';
    }
    const storyBtn = document.getElementById('map-story');
    if (storyBtn) storyBtn.disabled = false;

    document.getElementById('map-progress').textContent =
      'Wilayah ' + (s.progress.cleared ? Object.keys(s.progress.cleared).filter(function (k) { return s.progress.cleared[k]; }).length + '/4' : '0/4');
  }

  /* ---------- alur ---------- */
  function startNew() {
    AudioFX.click();
    WX.state = newGame();
    WX.state.progress.region = 0;
    Screens.showBase('scr-prologue');
    Screens.dialogue(PROLOGUE, function () {
      showStarter();
    });
  }

  function showStarter() {
    Screens.showBase('scr-starter');
    buildStarterCards();
  }

  function chooseStarter(key) {
    const s = WX.state;
    if (!s) return;
    const m = makeMonster(key, 5);
    m.isPlayer = true;
    s.party.push(m);
    const companions = {
      jinn: ['lizard', 'medusa'],
      medusa: ['jinn', 'demon'],
      demon: ['jinn', 'lizard']
    }[key] || ['lizard', 'medusa'];
    const squad = [key];
    companions.forEach(function (k) {
      if (s.party.some(function (x) { return x.key === k; })) return;
      const c = makeMonster(k, 4);
      c.isPlayer = true;
      s.party.push(c);
      squad.push(k);
    });
    s.squad = squad.slice(0, 3);
    s.starter = key;
    s.progress.region = 0;
    Screens.modal(
      '<div class="modal-head"><div><div class="modal-kicker">Roh Pertama</div><h2>' + m.name + ' menyatu</h2></div></div>' +
      '<p style="font-size:15px;line-height:1.7;color:#cbbfa9;margin:16px 0">' +
      MONSTERS[key].blurb + '</p>' +
      '<p class="muted">Dua roh sahabat menyatu padamu. Timmu kini 3 roh: ' +
      squad.map(function (k) { return MONSTERS[k].name; }).join(', ') + '.</p>' +
      '<div class="modal-foot"><span>Peta telah terbuka.</span><button class="btn primary" data-go="map">Ke Peta</button></div>',
      { onMount: function () {
          document.querySelector('[data-go="map"]').onclick = function () {
            Screens.closeModal();
            goMap();
          };
        } }
    );
  }

  function goMap() {
    Screens.showBase('scr-map');
    Game.sel = Math.max(0, Math.min(3, WX.state.progress.region));
    updateMapPanel();
  }

  function enterHub(i) {
    if (!WX.state) return;
    WX.state.currentRegion = i;
    Screens.showBase('scr-hub');
    renderHub(i);
    const s = WX.state;
    const afterCutscene = function () {
      if (i === 1 && !s.progress.rivalDone) {
        Screens.toast('Sari menunggumu di pura ini...', 2600);
        setTimeout(function () { startRival(); }, 900);
      }
    };
    if (i === 3 && !s.progress.finalCutscene) {
      Screens.dialogue(FINAL_CUTSCENE, function () {
        s.progress.finalCutscene = true;
        s.cutscenes[3] = true;
        saveGame();
        Screens.showBase('scr-hub');
        renderHub(i);
        afterCutscene();
      });
      return;
    }
    if (!s.cutscenes[i]) {
      Screens.dialogue(REGION_CUTSCENES[i], function () {
        s.cutscenes[i] = true;
        saveGame();
        Screens.showBase('scr-hub');
        renderHub(i);
        afterCutscene();
      });
      return;
    }
    afterCutscene();
  }

  function renderHub(i) {
    const r = REGIONS[i];
    const s = WX.state;
    document.getElementById('hub-kicker').textContent = 'Wilayah ' + r.numeral + ' · Penjaga';
    document.getElementById('hub-name').textContent = r.name;
    document.getElementById('hub-desc').textContent = r.desc;
    const explored = s.progress.explored[i] || 0;
    const bossBtn = document.getElementById('hub-boss');
    if (s.progress.cleared[i]) {
      bossBtn.textContent = 'Wilayah Dikuasai';
      bossBtn.disabled = true;
    } else if (explored >= 2) {
      bossBtn.textContent = 'Hadapi ' + r.boss.name;
      bossBtn.disabled = false;
    } else {
      bossBtn.textContent = 'Tersembunyi (' + explored + '/2)';
      bossBtn.disabled = true;
    }
    document.getElementById('hub-status').textContent =
      'Eksplorasi: ' + explored + '/2 · Roh di tim: ' + s.party.length + '/6 · Mutiara: ' + s.items.pearls;
    document.getElementById('hub-explore').textContent = s.progress.cleared[i] ? 'Jelajahi Lagi' : 'Jelajahi';
  }

  /* ---------- pertarungan ---------- */
  function wildLevelRange(i) {
    const r = REGIONS[i];
    return r.wild;
  }

  function startWild(i) {
    const s = WX.state;
    const r = REGIONS[i];
    s.progress.explored[i] = (s.progress.explored[i] || 0) + 1;
    s.stats.battles = (s.stats.battles || 0) + 1;
    const pool = r.wild;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const lvl = pick[1] + Math.floor(Math.random() * (pick[2] - pick[1] + 1));
    const e = makeEnemy(pick[0], lvl, {});
    s.dex[e.key] = s.dex[e.key] || { seen: true, caught: false };
    Screens.toast(r.name + ' — perang taruan mula-mula!', 1800);
    Battle.start([e], {
      party: s.party, squad: s.squad,
      canRun: true,
      canCatch: function () { return true; },
      isBoss: false,
      isRival: false,
      regionIndex: i,
      onWin: function (st, result) { onWildWin(i, result); },
      onLose: function () { onDefeat(i); }
    });
  }

  function startBoss(i) {
    const s = WX.state;
    const r = REGIONS[i];
    s.stats.battles = (s.stats.battles || 0) + 1;
    const b = r.boss;
    const list = [makeEnemy(b.key, b.level, { name: b.name, boss: true })];
    if (b.second) list.push(makeEnemy(b.second.key, b.second.level, { name: b.second.name, boss: true }));
    Screens.toast('Penjaga menyerang! ' + r.boss.name, 2200);
    Battle.start(list, {
      party: s.party, squad: s.squad,
      canRun: false,
      canCatch: function () { return false; },
      isBoss: true,
      isRival: false,
      regionIndex: i,
      onWin: function (st) { onBossWin(i); },
      onLose: function () { onDefeat(i); }
    });
  }

  function startRival() {
    const s = WX.state;
    s.stats.battles = (s.stats.battles || 0) + 1;
    const team = RIVAL.team.map(function (p) { return makeEnemy(p[0], p[1], {}); });
    Screens.toast(RIVAL.name + ': ' + RIVAL.line, 3200);
    setTimeout(function () {
      Battle.start(team, {
        party: s.party, squad: s.squad,
        canRun: false,
        canCatch: function () { return false; },
        isBoss: false,
        isRival: true,
        regionIndex: 1,
        onWin: function () {
          Battle.cleanup();
          s.progress.rivalDone = true;
          s.stats.wins = (s.stats.wins || 0) + 1;
          saveGame();
          Screens.toast('Sari mengakui kekuatannya.', 2600);
          enterHub(1);
        },
        onLose: function () { onDefeat(1); }
      });
    }, 1400);
  }

  function onWildWin(i, result) {
    Battle.cleanup();
    AudioFX.playMusic('field', 0.8);
    WX.state.stats.wins = (WX.state.stats.wins || 0) + 1;
    if (result === 'caught') WX.state.stats.catches = (WX.state.stats.catches || 0) + 1;
    if (result === 'caught') Screens.toast('Roh itu kau tangkap!', 2400);
    else Screens.toast('Pertarungan selesai.', 1600);
    enterHub(i);
  }

  function onBossWin(i) {
    const s = WX.state;
    const r = REGIONS[i];
    Battle.cleanup();
    AudioFX.playMusic('field', 0.8);
    s.stats.wins = (s.stats.wins || 0) + 1;
    s.progress.cleared[i] = true;
    s.progress.explored[i] = Math.max(s.progress.explored[i] || 0, 2);
    if (r.reward) {
      s.items.potions += r.reward.potions || 0;
      s.items.pearls += r.reward.pearls || 0;
    }
    if (i === REGIONS.length - 1) {
      saveGame();
      setTimeout(showEnding, 900);
      return;
    }
    s.progress.region = Math.max(s.progress.region, i + 1);
    saveGame();
    Screens.toast('Wilayah ' + r.numeral + ' dikuasai! Hadiah diterima.', 3200);
    setTimeout(function () { Screens.showBase('scr-map'); Game.sel = i; updateMapPanel(); }, 1200);
  }

  function onDefeat(i) {
    Battle.cleanup();
    AudioFX.playMusic('field', 0.8);
    const s = WX.state;
    s.party.forEach(function (m) {
      m.hp = Math.max(1, Math.floor(m.maxHp * 0.6));
    });
    Screens.toast('Kau bangun kembali di penginapan. Kekuatanmu kembali.', 3000);
    setTimeout(function () { enterHub(i); }, 900);
  }

  function openStory(i) {
    const s = WX.state;
    const r = REGIONS[i];
    const st = s.stats || { battles: 0, wins: 0, catches: 0, levels: 0 };
    const cleared = s.progress.cleared[i] ? 'Dikuasai' : 'Belum dikuasai';
    Screens.modal(
      '<div class="modal-head"><div><div class="modal-kicker">Wilayah ' + r.numeral + ' · ' + cleared + '</div>' +
      '<h2>' + r.name + '</h2></div>' +
      '<button class="btn tiny modal-close" data-close>Tutup</button></div>' +
      '<div class="info-box"><b>Latar</b><p>' + r.long + '</p></div>' +
      '<div class="info-box"><b>Penjaga</b><p>' + r.boss.name + ' · Lv ' + r.boss.level +
      (r.boss.second ? ' · bersama ' + r.boss.second.name + ' (Lv ' + r.boss.second.level + ')' : '') + '</p></div>' +
      '<div class="info-box"><b>Hadiah</b><p>' + (r.reward.potions ? r.reward.potions + ' Potion, ' : '') +
      (r.reward.pearls ? r.reward.pearls + ' Mutiara Roh' : 'Tanpa hadiah') + '</p></div>' +
      '<div class="info-box"><b>Perjalanan</b><p>' + st.battles + ' pertempuran · ' + st.wins + ' kemenangan · ' +
      st.catches + ' roh ditangkap · ' + st.levels + ' level-up.</p></div>' +
      '<div class="modal-foot"><span>Cerita ini hanya bisa dibaca ulang.</span><button class="btn small" data-close>Tutup</button></div>',
      { onMount: bindClose }
    );
  }

  function openShop() {
    const s = WX.state;
    if (!s) return;
    const afford = function (n) { return s.items.pearls >= n; };
    const buyBtn = function (kind, name, desc, price, disabled) {
      return '<div class="shop-row"><div><b>' + name + '</b><div class="muted small">' + desc + '</div></div>' +
        '<button class="btn small" data-buy="' + kind + '" ' + (disabled ? 'disabled' : '') + '>' + price + ' ✦</button></div>';
    };
    Screens.modal(
      '<div class="modal-head"><div><div class="modal-kicker">Penginapan · Mutiara Roh</div>' +
      '<h2>Toko &amp; Istirahat</h2></div>' +
      '<div class="shop-purse"><b>' + s.items.pearls + '</b><span class="muted small">mutiara</span></div></div>' +
      '<p class="muted">Mutiara diterima dari penguasaan wilayah dan hadiah. Gunakan untuk memperbaiki rombongan.</p>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin:16px 0">' +
      buyBtn('potion', 'Potion', 'Memulihkan 45 HP pada satu roh aktif.', 6, !afford(6)) +
      buyBtn('antidote', 'Antidot', 'Menghilangkan racun pada satu roh.', 5, !afford(5)) +
      buyBtn('rest', 'Istirahat penuh', 'Mengembalikan semua roh ke HP penuh.', 14, !afford(14)) +
      '</div>' +
      '<div class="modal-foot"><span>Toko hanya muncul di dalam wilayah.</span><button class="btn small" data-close>Tutup</button></div>',
      { onMount: function () {
          bindClose();
          document.querySelectorAll('[data-buy]').forEach(function (b) {
            b.onclick = function () {
              const kind = b.getAttribute('data-buy');
              if (kind === 'potion') buyItem('potions', 6, 45, 'Potion');
              else if (kind === 'antidote') buyItem('antidotes', 5, 0, 'Antidot');
              else buyItem(null, 14, -1, 'Istirahat');
            };
          });
        } }
    );
  }

  function buyItem(kind, price, heal, label) {
    const s = WX.state;
    if (s.items.pearls < price) { Screens.toast('Mutiara tidak cukup.', 1800); return; }
    s.items.pearls -= price;
    if (kind) {
      s.items[kind] = (s.items[kind] || 0) + 1;
      Screens.toast(label + ' ditambahkan.', 1800);
    } else {
      s.party.forEach(function (m) { m.hp = m.maxHp; });
      Screens.toast('Rombongan pulih sepenuhnya.', 1800);
      AudioFX.sfx('heal', 0.6);
    }
    saveGame();
    Screens.closeModal();
    if (kind) AudioFX.sfx('item', 0.6);
    renderHub(WX.state.currentRegion);
    openShop();
  }

  function showEnding() {
    const st = WX.state.stats || { battles: 0, wins: 0, catches: 0, levels: 0 };
    const html = '' +
      '<div style="text-align:center">' +
      '<div class="modal-kicker">Epilog</div>' +
      '<h2>Ngarai Mimpi</h2>' +
      '<div style="width:70px;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent);margin:14px auto 20px"></div>' +
      '</div>' +
      ENDING.map(function (l, i) {
        return '<p style="font-size:15px;line-height:1.7;color:#d3c8b4;margin:12px 0">' + l.text + '</p>';
      }).join('') +
      '<div class="info-box" style="margin-top:18px"><b>Perjalanan kau</b><p>' +
      st.battles + ' pertempuran · ' + st.wins + ' kemenangan · ' + st.catches + ' roh ditangkap · ' + st.levels + ' level-up.</p></div>' +
      '<div class="modal-foot"><span>Terima kasih telah memainkan Wuxia Spirits.</span><button class="btn primary" data-again="1">Mulai Kembali</button></div>';

    Screens.modal(html, {
      onMount: function () {
        document.querySelector('[data-again]').onclick = function () {
          localStorage.removeItem('wuxia_save_v1');
          AudioFX.click();
          Screens.closeModal();
          WX.state = newGame();
          Screens.showBase('scr-title');
          updateContinueButton();
        };
      }
    });
  }

  /* ---------- P-menu ---------- */
  function bindSquadToggles() {
    document.querySelectorAll('[data-squad-toggle]').forEach(function (b) {
      b.onclick = function () {
        const s = WX.state;
        const i = parseInt(b.getAttribute('data-squad-toggle'), 10);
        const m = s.party[i];
        if (!m) return;
        const squad = (s.squad || []).slice();
        const pos = squad.indexOf(m.key);
        if (pos >= 0) {
          squad.splice(pos, 1);
          const reserve = s.party.find(function (x) { return x.key !== m.key && squad.indexOf(x.key) < 0; });
          if (reserve && squad.length < 3) squad.push(reserve.key);
        } else {
          if (squad.length >= 3) squad[squad.length - 1] = m.key;
          else squad.push(m.key);
        }
        s.squad = squad;
        openPmenu();
      };
    });
  }

  function openPmenu() {
    AudioFX.click();
    Screens.modal(pmenuHTML(), {
      onMount: function () {
        bindPTabs();
        bindClose();
        bindSquadToggles();
      }
    });
  }

  function bindPTabs() {
    const tabs = document.querySelectorAll('.ptab');
    tabs.forEach(function (b) {
      b.onclick = function () {
        tabs.forEach(function (x) { x.classList.toggle('active', x === b); });
        const name = b.getAttribute('data-ptab');
        document.querySelectorAll('.pm-panel').forEach(function (p) {
          p.classList.toggle('active', p.getAttribute('data-panel') === name);
        });
        AudioFX.click();
      };
    });
    bindClose();
  }

  function bindClose() {
    document.querySelectorAll('[data-close]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        Screens.closeModal();
      };
    });
  }

  /* ---------- simpan ---------- */
  function saveGame() {
    if (!WX.state) return;
    try {
      localStorage.setItem('wuxia_save_v1', JSON.stringify(WX.state));
    } catch (e) { /* storage mungkin terbatas */ }
  }

  function ensureSquad(s) {
    if (!s.party) s.party = [];
    const pool = ['jinn', 'lizard', 'medusa', 'demon', 'small_dragon', 'dragon'];
    let guard = 0;
    while (s.party.length < 3 && guard++ < 6) {
      const used = {};
      s.party.forEach(function (m) { used[m.key] = true; });
      const k = pool.find(function (x) { return !used[x]; });
      if (!k) break;
      const m = makeMonster(k, 4);
      m.isPlayer = true;
      s.party.push(m);
    }
    const keys = s.party.map(function (m) { return m.key; });
    let squad = Array.isArray(s.squad) ? s.squad.filter(function (k) { return keys.indexOf(k) >= 0; }) : [];
    while (squad.length < 3) {
      const k = keys.find(function (x) { return squad.indexOf(x) < 0; });
      if (!k) break;
      squad.push(k);
    }
    s.squad = squad.slice(0, 3);
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem('wuxia_save_v1');
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || !s.party || !s.progress) return false;
      if (!s.items) s.items = { potions: 3, pearls: 3, antidotes: 1 };
      if (!s.stats) s.stats = { battles: 0, wins: 0, catches: 0, levels: 0 };
      if (!s.cutscenes) s.cutscenes = {};
      ensureSquad(s);
      WX.state = s;
      return true;
    } catch (e) {
      return false;
    }
  }

  function updateContinueButton() {
    const b = document.getElementById('btn-continue');
    if (!b) return;
    let has = false;
    try { has = !!localStorage.getItem('wuxia_save_v1'); } catch (e) { has = false; }
    b.disabled = !has;
    b.style.opacity = has ? '' : '0.35';
  }

  /* ---------- input ---------- */
  function bindUI() {
    const startAudio = function () {
      AudioFX.init();
      AudioFX.playMusic('field', 1.0);
      window.removeEventListener('pointerdown', startAudio);
      window.removeEventListener('keydown', startAudio);
    };
    window.addEventListener('pointerdown', startAudio);
    window.addEventListener('keydown', startAudio);

    document.addEventListener('click', function (e) {
      const pick = e.target.closest('[data-pick]');
      if (pick) {
        chooseStarter(pick.getAttribute('data-pick'));
        return;
      }
      const el = e.target.closest('[data-action]');
      if (!el) return;
      const a = el.getAttribute('data-action');
      if (a === 'new') startNew();
      else if (a === 'continue') {
        if (loadGame()) {
          AudioFX.click();
          Screens.toast('Perjalanan dilanjutkan.', 1800);
          goMap();
        }
      } else if (a === 'credits') openCredits();
      else if (a === 'pmenu') openPmenu();
      else if (a === 'save') { saveGame(); Screens.toast('Perjalanan disimpan.', 1600); }
      else if (a === 'mute') toggleMute();
      else if (a === 'starter') showStarter();
    });

    document.querySelectorAll('[data-pick]').forEach(function (b) {
      b.addEventListener('click', function () {
        chooseStarter(b.getAttribute('data-pick'));
      });
    });

    document.getElementById('map-enter').addEventListener('click', function () {
      AudioFX.click();
      enterHub(Game.sel);
    });
    document.getElementById('map-back').addEventListener('click', function () {
      AudioFX.click();
      Screens.showBase('scr-title');
    });
    document.getElementById('hub-explore').addEventListener('click', function () {
      AudioFX.click();
      startWild(WX.state.currentRegion);
    });
    document.getElementById('hub-boss').addEventListener('click', function () {
      AudioFX.click();
      startBoss(WX.state.currentRegion);
    });
    document.getElementById('hub-back').addEventListener('click', function () {
      AudioFX.click();
      Screens.showBase('scr-map');
      updateMapPanel();
    });
    document.getElementById('hub-shop').addEventListener('click', function () {
      AudioFX.click();
      openShop();
    });
    document.getElementById('hub-story').addEventListener('click', function () {
      AudioFX.click();
      openStory(WX.state.currentRegion);
    });
    document.getElementById('map-story').addEventListener('click', function () {
      AudioFX.click();
      openStory(Game.sel);
    });
    document.getElementById('pro-next').addEventListener('click', function (e) {
      e.stopPropagation();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (document.getElementById('scr-modal').classList.contains('active')) Screens.closeModal();
      }
    });
  }

  function toggleMute() {
    Game.muted = !Game.muted;
    AudioFX.setMuted(Game.muted);
    const label = Game.muted ? 'Suara: Mati' : 'Suara: Nyala';
    document.querySelectorAll('[data-action="mute"]').forEach(function (b) { b.textContent = label; });
    Screens.toast(Game.muted ? 'Suara dimatikan.' : 'Suara dinyalakan.', 1200);
  }

  function openCredits() {
    AudioFX.click();
    Screens.modal(
      '<div class="modal-head"><div><div class="modal-kicker">Jasa</div><h2>Kredit &amp; Lisensi</h2></div>' +
      '<button class="btn tiny modal-close" data-close>Tutup</button></div>' +
      '<div class="info-box"><b>Monster</b><p>"Pixel Art RPG Monster Sprites" oleh CraftPix.net — dipublikasikan di OpenGameArt (lisensi OGA-BY 3.0). Dibuat ulang sebagai sheet animasi oleh proyek ini.</p></div>' +
      '<div class="info-box"><b>Latar</b><p>"Intimate Scenery of River and Mountains" karya Li Tang (Dinasti Song), publik domain — Wikimedia Commons.</p></div>' +
      '<div class="info-box"><b>Musik</b><p>"Asian Sparrow 4", "Random Battle" dan "Victorious 8-bit" oleh Belmont Republic (CC0) — OpenGameArt.</p></div>' +
      '<div class="info-box"><b>Efek suara</b><p>"sword / sword_clash" oleh StarNinjas (CC0) dan "Swishes Sound Pack" (CC0) — OpenGameArt.</p></div>' +
      '<div class="info-box"><b>Pengembangan</b><p>Kode, pengaturan perang, dan penggabungan aset dibuat untuk proyek ini. Dibuat dengan HTML Canvas dan JavaScript murni.</p></div>' +
      '<div class="modal-foot"><span>Selamat bertarung, pemuda/perempuan.</span><button class="btn small" data-close>Tutup</button></div>',
      { onMount: bindClose }
    );
  }

  function onKey(e) {
    if (WX.screen === 'prologue') {
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        Screens.skipDialogue();
      }
      return;
    }
    if (document.getElementById('scr-modal').classList.contains('active')) return;
    if (Battle.active) {
      if (e.key >= '1' && e.key <= '4') Battle.chooseMove(parseInt(e.key, 10) - 1);
      else if (e.key === 'i' || e.key === 'I') Battle.useSub('item');
      else if (e.key === 's' || e.key === 'S') Battle.useSub('switch');
      else if (e.key === 'c' || e.key === 'C') Battle.useSub('catch');
      else if (e.key === 'r' || e.key === 'R') Battle.useSub('run');
      return;
    }
    if (e.key === 'm' || e.key === 'M') toggleMute();
  }

  function onCanvasClick(e) {
    if (WX.screen !== 'map') return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (960 / r.width);
    const y = (e.clientY - r.top) * (640 / r.height);
    handleMapClick(x, y);
  }

  // Klik di area peta: section layar menutupi canvas, jadi daftar ke event di layar.
  document.getElementById('scr-map').addEventListener('click', function (e) {
    if (WX.screen !== 'map') return;
    if (e.target.closest('button, #map-panel, #map-meta')) return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (960 / r.width);
    const y = (e.clientY - r.top) * (640 / r.height);
    handleMapClick(x, y);
  });

  // mulai
  boot();
})();