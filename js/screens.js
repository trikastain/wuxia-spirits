/* Screens — navigasi layar, dialog, dan modal. */
const Screens = {
  _base: 'scr-title',
  _dialogue: null,

  show: function (id) {
    WX.screen = id.replace('scr-', '');
    const map = {
      'scr-title': 'title', 'scr-prologue': 'prologue', 'scr-starter': 'starter',
      'scr-map': 'map', 'scr-hub': 'hub', 'scr-battle': 'battle'
    };
    WX.screen = map[id] || id;
    ['scr-title', 'scr-prologue', 'scr-starter', 'scr-map', 'scr-hub', 'scr-battle', 'scr-modal']
      .forEach(function (s) {
        document.getElementById(s).classList.toggle('active', s === id);
      });
    if (id !== 'scr-modal') this._base = id;
  },

  showBase: function (id) {
    ['scr-title', 'scr-prologue', 'scr-starter', 'scr-map', 'scr-hub', 'scr-battle']
      .forEach(function (s) {
        document.getElementById(s).classList.toggle('active', s === id);
      });
    this._base = id;
    WX.screen = id.replace('scr-', '');
  },

  closeModal: function () {
    document.getElementById('scr-modal').classList.remove('active');
  },

  modal: function (html, opts) {
    opts = opts || {};
    if (!this._base || this._base === 'scr-battle') this._base = 'scr-map';
    document.getElementById('modal-content').innerHTML = html;
    const m = document.getElementById('scr-modal');
    m.classList.add('active');
    if (opts.onMount) opts.onMount();
    if (opts.onClose) this._onClose = opts.onClose;
  },

  toast: function (msg, ms) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, ms || 2200);
  },

  /* kotak dialog dengan typwriter */
  dialogue: function (lines, onDone, onSkip) {
    const screen = document.getElementById('scr-prologue');
    screen.classList.add('active');
    WX.screen = 'prologue';
    this._base = 'scr-prologue';
    ['scr-title', 'scr-starter', 'scr-map', 'scr-hub', 'scr-battle', 'scr-modal']
      .forEach(function (s) { document.getElementById(s).classList.remove('active'); });

    const elText = document.getElementById('pro-text');
    const elSpeaker = document.getElementById('pro-speaker');
    const btn = document.getElementById('pro-next');
    let idx = 0;
    let timer = null;
    let cancelled = false;

    function clearTimer() { if (timer) clearInterval(timer); timer = null; }

    function render() {
      if (idx >= lines.length) {
        screen.classList.remove('active');
        clearTimer();
        if (onDone) onDone();
        return;
      }
      const line = lines[idx++];
      elSpeaker.textContent = line.speaker || 'Narator';
      elText.textContent = '';
      let i = 0;
      clearTimer();
      timer = setInterval(function () {
        if (cancelled) { clearTimer(); return; }
        i++;
        elText.textContent = line.text.slice(0, i);
        if (i >= line.text.length) clearTimer();
      }, 16);
      btn.textContent = 'Lanjut';
    }

    function advance() {
      if (cancelled) return;
      if (timer) {
        /* mengetik: selesaikan kalimat */
        clearTimer();
        const last = lines[idx - 1];
        elText.textContent = last ? last.text : '';
        timer = null;
        return;
      }
      render();
    }

    btn.onclick = function (e) { e.stopPropagation(); AudioFX.click(); advance(); };
    screen.onclick = function (e) {
      if (e.target === screen || e.target.classList.contains('dialogue')) advance();
    };
    this._dialogueAdvance = advance;
    render();
  },

  skipDialogue: function () {
    if (this._dialogueAdvance) this._dialogueAdvance();
  },

  closeDialogue: function () {
    const screen = document.getElementById('scr-prologue');
    screen.classList.remove('active');
    if (this._dialogueAdvance) {
      // jangan panggil onDone dua kali
      this._dialogueAdvance = function () {};
    }
  }
};

/* Kartu pemilihan roh */
function buildStarterCards() {
  const row = document.getElementById('starter-row');
  row.innerHTML = '';
  for (const key of STARTER_KEYS) {
    const m = MONSTERS[key];
    const el = ELEMS[m.elem];
    const card = document.createElement('div');
    card.className = 'starter-card';
    card.innerHTML =
      '<div class="starter-art"><img src="assets/sprites/portraits/' + m.sprite + '.png" alt="' + m.name + '">' +
      '<span class="elem-tag" style="background:' + el.dark + ';color:' + el.color + '">' + el.name + '</span></div>' +
      '<h3>' + m.name + '</h3>' +
      '<div class="starter-species">' + m.species + '</div>' +
      '<p>' + m.blurb + '</p>' +
      '<div class="mini-stats">' +
      '<span><span>HP</span><b>' + m.base.hp + '</b></span>' +
      '<span><span>ATK</span><b>' + m.base.atk + '</b></span>' +
      '<span><span>DEF</span><b>' + m.base.def + '</b></span>' +
      '<span><span>SPD</span><b>' + m.base.spd + '</b></span>' +
      '</div>' +
      '<button class="btn primary small" data-pick="' + key + '">Pilih</button>';
    row.appendChild(card);
  }
}

/* Konstruksi ulang isi modal P-menu (dipanggil game.js) */
function pmenuHTML() {
  const s = WX.state;
  if (!s) return '';
  const party = s.party;
  const squad = s.squad || [];
  const rows = party.map(function (m, i) {
    const pct = Math.max(0, Math.min(100, Math.round(m.hp / m.maxHp * 100)));
    const isAct = squad.indexOf(m.key) >= 0;
    const pet = MONSTERS[m.key] && MONSTERS[m.key].pet;
    return '<div class="pd-row">' +
      '<img src="assets/sprites/portraits/' + MONSTERS[m.key].sprite + '.png" alt="">' +
      '<div class="pd-main"><div class="pd-top"><b>' + m.name + '</b><span>Lv ' + m.level + ' · ' + ELEMS[m.elem].name + '</span></div>' +
      '<div class="hpbar sm"><div class="hp-fill ' + (pct > 50 ? 'good' : pct > 20 ? 'warn' : 'bad') + '" style="width:' + pct + '%"></div></div>' +
      '<div class="pd-sub">' + m.hp + '/' + m.maxHp + ' HP' + (m.status.poison > 0 ? ' · toksis' : '') + (m.status.par > 0 ? ' · lemas' : '') + '</div>' +
      '<div class="pd-controls"><span class="pd-badge ' + (isAct ? 'on' : '') + '">' + (isAct ? 'AKTIF' : 'CADANGAN') + '</span>' +
      '<button class="btn tiny ' + (isAct ? 'ghost' : 'primary') + '" data-squad-toggle="' + i + '">' + (isAct ? 'Ke cadangan' : 'Ke tim') + '</button></div>' +
      (pet ? '<div class="pd-pet"><img src="assets/sprites/portraits/' + PETS[pet].sprite + '.png" alt=""><span><b>' + PETS[pet].name + '</b> <em>pet</em></span><i>' + PETS[pet].blurb + '</i></span></div>' : '') +
      '</div>' +
      '<div class="pd-moves">' + m.moves.slice(0, 4).map(function (id) { return '<i>' + MOVES[id].name + '</i>'; }).join(' · ') + '</div>' +
      '</div>';
  }).join('');

  const dex = Object.keys(MONSTERS).map(function (k) {
    const m = MONSTERS[k];
    const seen = s.dex[k];
    const pet = m.pet ? PETS[m.pet] : null;
    return '<div class="dex-card ' + (seen ? 'seen' : 'undiscovered') + '">' +
      '<div class="dex-art">' +
      (seen ? '<img src="assets/sprites/portraits/' + m.sprite + '.png" alt="">' : '<span class="question">?</span>') +
      '</div>' +
      '<div class="dex-body"><div class="dex-head"><b>' + (seen ? m.name : '???') + '</b><span>' + ELEMS[m.elem].name + '</span></div>' +
      '<div class="dex-species">' + (seen ? m.species : 'Roh yang tak pernah kau temui') + '</div>' +
      (seen && pet ? '<div class="dex-pet"><img src="assets/sprites/portraits/' + pet.sprite + '.png" alt=""><span><b>' + pet.name + '</b> · pet</span></div>' : '') +
      '<div class="dex-stats">' +
      '<span>HP ' + (seen ? m.base.hp : '--') + '</span>' +
      '<span>ATK ' + (seen ? m.base.atk : '--') + '</span>' +
      '<span>DEF ' + (seen ? m.base.def : '--') + '</span>' +
      '<span>SPD ' + (seen ? m.base.spd : '--') + '</span>' +
      '</div>' +
      '<div class="dex-moves">' + (seen ? m.moves.map(function (id) { return MOVES[id].name; }).join(' · ') : '') + '</div>' +
      '<div class="dex-blurb">' + (seen ? m.blurb : '') + '</div>' +
      '</div></div>';
  }).join('');

  return '' +
  '<div class="modal-head"><div><div class="modal-kicker">Daftar Roh &amp; Pensampelan</div><h2>Tim &amp; Pokédex</h2></div>' +
  '<button class="btn tiny modal-close" data-close>Tutup</button></div>' +
  '<div class="pm-tabs">' +
  '<button class="ptab active" data-ptab="party">Tim (' + party.length + '/6)</button>' +
  '<button class="ptab" data-ptab="items">Barang</button>' +
  '<button class="ptab" data-ptab="dex">Pokédex (' + Object.keys(s.dex).filter(function (k) { return s.dex[k].caught; }).length + '/' + Object.keys(MONSTERS).length + ')</button>' +
  '<button class="ptab" data-ptab="info">Info</button>' +
  '</div>' +
  '<div class="pm-body" id="pm-body">' +
  '<div class="pm-squad">Tim aktif: <b>' + squad.length + '</b>/3 · Cadangan: <b>' + Math.max(0, party.length - squad.length) + '</b></div>' +
  '<div class="pm-panel active" data-panel="party">' + (rows || '<p class="muted">Kau belum memiliki roh.</p>') + '</div>' +
  '<div class="pm-panel" data-panel="items">' +
  '<div class="item-grid">' +
  itemCard('potions', 'Potion', 'Memulihkan 45 HP.', s.items.potions) +
  itemCard('pearls', 'Mutiara Roh', 'Menangkap monster dengan lebih mudah.', s.items.pearls) +
  itemCard('antidotes', 'Antidot', 'Menghilangkan racun dan lemas.', s.items.antidotes) +
  '</div>' +
  '<p class="muted small">Potions dan antidot juga bisa dipakai di dalam pertarungan.</p>' +
  '</div>' +
  '<div class="pm-panel" data-panel="dex"><div class="dex-grid">' + dex + '</div></div>' +
  '<div class="pm-panel" data-panel="info">' +
  '<div class="info-box"><b>Tentang perjalanan</b>' +
  '<p>Kau menembus empat wilayah untuk mencari Raja Roh. Temui penjaga di setiap wilayah untuk membuka jalan berikutnya.</p>' +
  '<p>Roh dapat menangkap dengan <b>Mutiara Roh</b>. Roh yang tertangkap bergabung ke timmu (maksimal 6).</p>' +
  '<p>Elemen memiliki hubungan: <b>Api</b> melemahkan Baja, <b>Baja</b> melemahkan Bambu, <b>Bambu</b> melemahkan Tanah, <b>Tanah</b> melemahkan Air, <b>Air</b> melemahkan Api.</p>' +
  '<div class="elem-chart">' +
  Object.keys(ELEMS).map(function (k) {
    const weak = Object.keys(CHART).find(function (atk) { return CHART[atk][k] === 2; });
    return '<span class="elem-chip" style="--c:' + ELEMS[k].color + '">' + ELEMS[k].name + (weak ? ' <i>← ' + ELEMS[weak].name + '</i>' : '') + '</span>';
  }).join('') +
  '</div></div>' +
  '<div class="info-box"><b>Simpan</b><p>Permainan tersimpan otomatis setelah wilayah pertama kali dimenangkan. Gunakan menu Simpan di peta untuk menyimpan kapan saja.</p></div>' +
  '</div>' +
  '</div>' +
  '<div class="modal-foot"><span>Wuxia Spirits · roh pixel art &amp; latar tradisional</span><button class="btn small" data-close>Tutup</button></div>';

  function itemCard(key, name, desc, count) {
    return '<div class="item-card"><div class="item-icon">' +
      (key === 'potions' ? '✦' : key === 'pearls' ? '◉' : '✚') + '</div>' +
      '<div><b>' + name + '</b><div class="item-desc">' + desc + '</div></div>' +
      '<div class="item-count">×' + count + '</div></div>';
  }
  return '';
}