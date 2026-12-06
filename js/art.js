/* Art — pemuatan aset & helper menggambar (canvas 960x640). */
const ctx = document.getElementById('world').getContext('2d');

const Art = {
  bgs: [],
  portraits: {},
  sheets: {},
  ready: false,
  _pending: 0,
  _done: false,

  load: function () {
    const keys = Object.keys(MONSTERS);
    let pending = 4 + keys.length + Object.keys(SPRITES.creatures).reduce(function (n, k) {
      return n + Object.keys(SPRITES.creatures[k].sheets).length;
    }, 0);

    const finish = function () {
      if (--pending <= 0 && !Art._done) {
        Art._done = true;
        Art.ready = true;
      }
    };
    const one = function (img, ok) {
      return function () { if (ok) img._ok = true; finish(); };
    };
    const load = function (src, apply) {
      const img = new Image();
      img.onload = one(img, true);
      img.onerror = finish;
      img.onabort = finish;
      img.src = src;
      if (apply) apply(img);
      return img;
    };

    for (let i = 0; i < 4; i++) {
      const img = load('assets/bg/region' + i + '.jpg', null);
      Art.bgs[i] = img;
    }

    for (const k in MONSTERS) {
      const im = new Image();
      im.onload = one(im, true);
      im.onerror = finish;
      im.src = 'assets/sprites/portraits/' + MONSTERS[k].sprite + '.png';
      Art.portraits[k] = im;
    }

    for (const ck in SPRITES.creatures) {
      for (const action in SPRITES.creatures[ck].sheets) {
        const meta = SPRITES.creatures[ck].sheets[action];
        const im = new Image();
        im.onload = one(im, true);
        im.onerror = finish;
        im.src = 'assets/' + meta.file;
        Art.sheets[meta.file] = im;
      }
    }
  },

  /* Gambar latar wilayah. region: 0..3. */
  drawBackground: function (region, tint, overlayAlpha, baseAlpha) {
    const img = Art.bgs[region] || Art.bgs[0];
    if (img && img.width) {
      const iw = img.width, ih = img.height;
      const scale = Math.max(W / iw, H / ih);
      const dw = iw * scale, dh = ih * scale;
      const x = (W - dw) / 2;
      const y = (H - dh) / 2;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, x, y, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#18242c');
      g.addColorStop(0.55, '#0d141b');
      g.addColorStop(1, '#070a0e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.fillStyle = 'rgba(7,12,18,' + (baseAlpha == null ? 0.34 : baseAlpha) + ')';
    ctx.fillRect(0, 0, W, H);
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, W, H);
    }
    if (overlayAlpha) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(4,7,11,0.34)');
      g.addColorStop(0.42, 'rgba(4,7,11,0.04)');
      g.addColorStop(1, 'rgba(4,7,11,0.72)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    Art.vignette();
  },

  vignette: function () {
    const g = ctx.createRadialGradient(W / 2, H * 0.44, 170, W / 2, H * 0.5, 780);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  },

  /* partikel atmosfer per wilayah: bambu, kelopak, salju, percikan. */
  drawAtmosphere: function (region, t, alpha) {
    const a = alpha == null ? 0.8 : alpha;
    const count = region === 2 ? 30 : 22;
    ctx.save();
    ctx.globalAlpha = a;
    for (let i = 0; i < count; i++) {
      const r1 = fract(Math.sin(i * 127.1 + 311.7) * 43758.5453);
      const r2 = fract(Math.sin(i * 269.5 + 183.3) * 43758.5453);
      const r3 = fract(Math.sin(i * 419.2 + 269.5) * 43758.5453);
      const r4 = fract(Math.sin(i * 11.7 + 71.3) * 43758.5453);
      let x, y, size, color, speed, drift;

      if (region === 0) {
        // daun bambu terbang
        x = ((r1 * (W + 120) + t * (7 + r2 * 12)) % (W + 120)) - 60;
        y = ((r3 * H - t * (14 + r4 * 22)) % (H + 80)) + 40;
        size = 1.5 + r4 * 2.4;
        color = r1 > 0.55 ? '#d8c184' : '#8fae63';
        drift = Math.sin(t * 1.4 + i) * 8;
      } else if (region === 1) {
        // kelopak bunga / debu hangat
        x = (r1 * W + Math.sin(t * 0.5 + i * 2) * 18 + t * (4 + r2 * 6)) % W;
        y = ((r3 * H - t * (8 + r4 * 14)) % (H + 60)) + 30;
        size = 1.6 + r4 * 2.6;
        color = r1 > 0.5 ? '#f0c6c6' : '#ead9b4';
        drift = Math.sin(t * 1.1 + i) * 6;
      } else if (region === 2) {
        // salju / hamparan beku
        x = (r1 * W + Math.sin(t * 0.6 + i) * 14) % W;
        y = ((r3 * H + t * (10 + r4 * 18)) % (H + 60)) - 30;
        size = 1 + r4 * 2.2;
        color = r1 > 0.35 ? '#e6f0f6' : '#c9d7df';
        drift = Math.sin(t * 1.6 + i) * 10;
      } else {
        // percikan api / kobor dalam ngarai
        x = (r1 * W + Math.sin(t * 0.9 + i * 3) * 22 + t * (6 + r4 * 10)) % W;
        y = ((r3 * H - t * (18 + r4 * 30)) % (H + 80)) + 40;
        size = 1 + r4 * 2.6;
        color = r1 > 0.55 ? '#ffd08a' : '#d97a45';
        drift = Math.cos(t * 1.8 + i) * 12;
      }

      ctx.save();
      ctx.translate(x + drift, y);
      ctx.rotate(t * (0.3 + r2) + i);
      ctx.globalAlpha = a * (0.18 + 0.42 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 1.7)));
      ctx.fillStyle = color;
      if (region === 0) {
        ctx.fillRect(-size / 2, -size * 0.35, size, size * 0.7);
      } else if (region === 1) {
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.fill();
      } else if (region === 2) {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-size / 2, -size / 2, size, size);
      }
      ctx.restore();
    }
    ctx.restore();
  },

  /* emblem sederhana untuk peta, per wilayah. */
  drawEmblem: function (region, cx, cy, r, selected) {
    const accent = REGIONS[region] ? REGIONS[region].accent : '#d8b46a';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = selected ? '#fff2cf' : accent;
    ctx.fillStyle = selected ? 'rgba(216,180,106,0.18)' : 'rgba(8,12,18,0.35)';
    ctx.lineWidth = selected ? 2.6 : 1.8;
    ctx.lineJoin = 'round';

    if (region === 0) {
      // bambu
      ctx.beginPath(); ctx.moveTo(0, -r * 0.75); ctx.lineTo(0, r * 0.75); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.1); ctx.quadraticCurveTo(-r * 0.8, -r * 0.35, -r * 1.0, -r * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.45, r * 0.05); ctx.quadraticCurveTo(r * 0.8, r * 0.2, r * 1.0, r * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.stroke();
    } else if (region === 1) {
      // teratai
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.42;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, r * 0.34, r * 0.18, a, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (region === 2) {
      // awan
      ctx.beginPath();
      ctx.arc(-r * 0.45, r * 0.12, r * 0.26, Math.PI * 0.1, Math.PI * 0.9);
      ctx.arc(0, -r * 0.18, r * 0.38, Math.PI * 0.15, Math.PI * 0.85);
      ctx.arc(r * 0.45, r * 0.08, r * 0.24, Math.PI * 0.15, Math.PI * 0.9);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.35); ctx.lineTo(r * 0.7, r * 0.35); ctx.stroke();
    } else {
      // puncak & matahari
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, r * 0.6);
      ctx.lineTo(-r * 0.25, -r * 0.45);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.3, -r * 0.6);
      ctx.lineTo(r * 0.8, r * 0.6);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.35, r * 0.22, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  },

  drawPortrait: function (monsterKey, cx, cy, box, opts) {
    opts = opts || {};
    const im = Art.portraits[monsterKey];
    if (!im || !im._ok) return;
    const s = Math.min(box / 200, box / 200);
    const w = 200 * s, h = 200 * s;
    if (opts.ring) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, box * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8,12,18,0.55)';
      ctx.fill();
      ctx.strokeStyle = opts.ring;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h);
  },

  /* Gambar monster dari sheet animasi. anchor: cx (sumbu X), groundY (kaki). */
  drawMonster: function (spriteKey, action, frame, cx, groundY, height, opts) {
    opts = opts || {};
    const meta = SPRITES.creatures[spriteKey];
    if (!meta) return;
    const sh = meta.sheets[action] || meta.sheets.idle;
    const img = Art.sheets[sh.file];
    if (!img || !img._ok) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(cx - 20, groundY - height, 40, height);
      return;
    }
    frame = Math.max(0, Math.min(sh.frames - 1, frame | 0));
    const scale = height / sh.cell_h;
    const w = sh.cell_w * scale;
    const h = sh.cell_h * scale;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (opts.flip) {
      ctx.translate(cx, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, frame * sh.cell_w, 0, sh.cell_w, sh.cell_h, -w / 2, groundY - h, w, h);
    } else {
      ctx.drawImage(img, frame * sh.cell_w, 0, sh.cell_w, sh.cell_h, cx - w / 2, groundY - h, w, h);
    }
    ctx.restore();
  },

  drawShadow: function (cx, groundY, width, alpha) {
    const g = ctx.createRadialGradient(cx, groundY, 4, cx, groundY, width / 2);
    g.addColorStop(0, 'rgba(0,0,0,' + (alpha == null ? 0.45 : alpha) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, groundY, width / 2, Math.max(5, width * 0.1), 0, 0, Math.PI * 2);
    ctx.fill();
  }
};

/* ---------- util gambar ---------- */
function fract(v) { return v - Math.floor(v); }

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(x, y, w, h, opts) {
  opts = opts || {};
  ctx.save();
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = 18;
  }
  rr(ctx, x, y, w, h, opts.r == null ? 14 : opts.r);
  ctx.fillStyle = opts.fill || 'rgba(12,17,24,0.94)';
  ctx.fill();
  if (opts.stroke) {
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = opts.lineWidth || 1;
    ctx.stroke();
  }
  if (opts.inner) {
    rr(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(2, (opts.r || 14) - 6));
    ctx.strokeStyle = opts.inner;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function txt(str, x, y, opts) {
  opts = opts || {};
  ctx.save();
  ctx.font = opts.font || '20px Georgia, "Times New Roman", serif';
  ctx.textAlign = opts.align || 'center';
  ctx.textBaseline = opts.baseline || 'middle';
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  if (opts.stroke) {
    ctx.lineWidth = opts.lineWidth || 4;
    ctx.strokeStyle = opts.stroke;
    if (opts.miter) ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = opts.color || '#f2e8d5';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrapText(str, maxWidth) {
  const words = String(str).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function muted(str, x, y, opts) {
  opts = opts || {};
  txt(str, x, y, {
    font: opts.font || '14px system-ui, sans-serif',
    color: opts.color || '#a9a294',
    align: opts.align || 'center'
  });
}