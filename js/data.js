/* Wuxia Spirits — data monser, gerakan, wilayah, dan narasi. */
const W = 960;
const H = 640;

const ELEMS = {
  fire:  { name: 'Api',   color: '#ff7a59', dark: '#7d2c1e' },
  water: { name: 'Air',   color: '#5fb4e8', dark: '#1d4563' },
  wood:  { name: 'Bambu', color: '#9bd16b', dark: '#3d5a24' },
  metal: { name: 'Baja',  color: '#cfd6dd', dark: '#5b646e' },
  earth: { name: 'Tanah', color: '#d9a86c', dark: '#6b4a28' },
  wind:  { name: 'Angin', color: '#a8eccf', dark: '#3f6b5b' }
};

/* siklus lima elemen: pemburu -> yang dikalahkan */
const CHART = {
  fire:  { metal: 2 },
  metal: { wood: 2 },
  wood:  { earth: 2 },
  earth: { water: 2 },
  water: { fire: 2 }
};

function effectiveness(atkElem, defElem) {
  return (CHART[atkElem] && CHART[atkElem][defElem]) || 1;
}

const MOVES = {
  wind_pull:   { name: 'Tarikan Angin', elem: 'wind',  cat: 'spec', power: 80, acc: 100, desc: 'Angin menarik sosok dan menekan.' },
  wind_leap:   { name: 'Lompat Angkasa', elem: 'wind', cat: 'spec', power: 55, acc: 100, desc: 'Lompatan tak terlipat, melemahkan kelincahan.' },
  wind_blow:   { name: 'Tiupan Panas', elem: 'wind', cat: 'spec', power: 40, acc: 100, desc: 'Tiupan yang menusuk, melemahkan serangan.' },
  quick_jab:   { name: 'Tendangan Cepat', elem: 'wind', cat: 'phys', power: 45, acc: 100, desc: 'Tendangan cepat dan lincah.' },

  water_blast: { name: 'Pancuran Air', elem: 'water', cat: 'spec', power: 85, acc: 100, desc: 'Sabun air bertekanan tinggi.' },
  water_splash:{ name: 'Cipratan', elem: 'water', cat: 'spec', power: 55, acc: 100, effect: { type: 'poison', chance: 30 }, desc: 'Air kotor yang bisa meracuni.' },
  ice_nova:   { name: 'Nova Es', elem: 'water', cat: 'spec', power: 65, acc: 100, effect: { type: 'freeze', chance: 30 }, desc: 'Udara dingin membekukan gerakan lawan.' },
  water_heal:  { name: 'Air Suci', elem: 'water', cat: 'spec', power: 0, acc: 100, effect: { type: 'heal', pct: 45 }, desc: 'Mengembalikan kepahitan roh.' },
  tackle:      { name: 'Tendangan Bumi', elem: 'wind', cat: 'phys', power: 45, acc: 100, desc: 'Serangan sederhana yang kuat.' },

  steel_edge:  { name: 'Garis Baja', elem: 'metal', cat: 'phys', power: 80, acc: 95, desc: 'Tepi logam yang tajam.' },
  steel_wall:  { name: 'Dinding Baja', elem: 'metal', cat: 'spec', power: 60, acc: 100, effect: { type: 'drop', stat: 'def', chance: 50, turns: 2 }, desc: 'Satu pukulan yang menebal pertahanan lawan.' },
  steel_arrow: { name: 'Panah Logam', elem: 'metal', cat: 'spec', power: 45, acc: 100, desc: 'Panah yang menusuk lewat rongga.' },
  steel_heal:  { name: 'Memaas Bajunya', elem: 'metal', cat: 'spec', power: 0, acc: 100, effect: { type: 'heal', pct: 40 }, desc: 'Logam memperbaiki dirinya sendiri.' },

  earth_pounce:{ name: 'Lompat Bumi', elem: 'earth', cat: 'phys', power: 85, acc: 100, desc: 'Menuam batu dan tanah.' },
  sand_blast:  { name: 'Pukulan Pasir', elem: 'earth', cat: 'phys', power: 50, acc: 100, effect: { type: 'drop', stat: 'atk', chance: 40, turns: 2 }, desc: 'Pasir yang menggores.' },
  earth_heal:  { name: 'Tanah Menyembuhkan', elem: 'earth', cat: 'spec', power: 0, acc: 100, effect: { type: 'heal', pct: 45 }, desc: 'Tanah memulihkan jasanya.' },
  bite:        { name: 'Gigitan', elem: 'earth', cat: 'phys', power: 40, acc: 100, desc: 'Gigitan cepat dari kunang-kunang.' },

  vine_lash:   { name: 'Sabit Tanaman', elem: 'wood', cat: 'spec', power: 85, acc: 100, desc: 'Akar yang menari dan menusuk.' },
  medusa_poison:{ name: 'Sumpah Kadal', elem: 'wood', cat: 'spec', power: 50, acc: 95, effect: { type: 'poison', chance: 45 }, desc: 'Rahasia basah yang meracuni.' },
  root_bind:   { name: 'Akar Mengunci', elem: 'wood', cat: 'spec', power: 0, acc: 100, effect: { type: 'drop', stat: 'spd', chance: 50, turns: 2 }, desc: 'Akar mengikat gerak lawan.' },
  moss_heal:   { name: 'Mulsa Hijau', elem: 'wood', cat: 'spec', power: 0, acc: 100, effect: { type: 'heal', pct: 50 }, desc: 'Rumah segar menyembuhkan.' },

  fire_fan:    { name: 'Kipas Api', elem: 'fire', cat: 'phys', power: 85, acc: 100, desc: 'Radiasi api yang memekatkan.' },
  lava_sweep:  { name: 'Sapu Lahar', elem: 'fire', cat: 'phys', power: 60, acc: 100, effect: { type: 'burn', chance: 30 }, desc: 'Lahar yang meresap dan membara.' },
  fire_breath: { name: 'Napas Busa', elem: 'fire', cat: 'spec', power: 45, acc: 100, effect: { type: 'drop', stat: 'def', chance: 40, turns: 2 }, desc: 'Udara yang membara.' },
  demon_heal:  { name: 'Demi Darahmu', elem: 'fire', cat: 'spec', power: 0, acc: 100, effect: { type: 'heal', pct: 50 }, desc: 'Kekuatan darah membangkitkan.' }
};
/* koreksi nama gerakan yang keliru */
MOVES.tackle.name = 'Tendangan Bumi';

const MONSTERS = {
  jinn: {
    sprite: 'jinn_animation', name: 'Jin', elem: 'wind', species: 'Roh Angin',
    blurb: 'Roh kecil yang lahir dari angin purba. Cepat, licik, dan sulit ditangkap.',
    base: { hp: 46, atk: 62, def: 38, spd: 96 },
    moves: ['wind_pull', 'wind_leap', 'wind_blow', 'quick_jab']
  },
  dragon: {
    sprite: 'dragon', name: 'Naga', elem: 'water', species: 'Naga Air',
    blurb: 'Naga kecil yang tinggal di tebing sungai. Tenang, tapi sangat membara saat terluka.',
    base: { hp: 64, atk: 60, def: 52, spd: 70 },
    moves: ['water_blast', 'water_splash', 'water_heal', 'ice_nova']
  },
  small_dragon: {
    sprite: 'small_dragon', name: 'Naga Kecil', elem: 'metal', species: 'Naga Baja',
    blurb: 'Anak naga yang duri dan sisinya sudah seperti baja. Tidak menyukai rasa sakit.',
    base: { hp: 72, atk: 66, def: 62, spd: 46 },
    moves: ['steel_edge', 'steel_wall', 'steel_arrow', 'steel_heal']
  },
  lizard: {
    sprite: 'lizard', name: 'Biawak', elem: 'earth', species: 'Biawak Tanah',
    blurb: 'Reptil raksasa yang menyatu dengan batu. Lambat, tapi sulit dikalahkan.',
    base: { hp: 82, atk: 58, def: 66, spd: 42 },
    moves: ['earth_pounce', 'sand_blast', 'earth_heal', 'bite']
  },
  medusa: {
    sprite: 'medusa', name: 'Medusa', elem: 'wood', species: 'Medusa Bambu',
    blurb: 'Gadis karang dengan rambut berdaun. Memindai setiap gerakan sebelum menyerang.',
    base: { hp: 78, atk: 50, def: 74, spd: 38 },
    moves: ['vine_lash', 'medusa_poison', 'root_bind', 'moss_heal']
  },
  demon: {
    sprite: 'demon', name: 'Rakshasa', elem: 'fire', species: 'Rakshasa Api',
    blurb: 'Penyebar api yang lahir dari dupa terbakar. Berani, galak, dan bersemangat.',
    base: { hp: 70, atk: 80, def: 54, spd: 52 },
    moves: ['fire_fan', 'lava_sweep', 'fire_breath', 'demon_heal']
  },
  linghu: {
    sprite: 'linghu', name: 'Linghu', elem: 'fire', species: 'Naga Abu',
    blurb: 'Naga abu yang berenang di udara. Karakter terkalem, tetapi tangkapan pemburu tidak pernah aman.',
    pet: 'mimi',
    base: { hp: 92, atk: 80, def: 56, spd: 84 },
    moves: ['fire_fan', 'lava_sweep', 'fire_breath', 'demon_heal']
  },
  bai_yun: {
    sprite: 'bai_yun', name: 'Bai Yun', elem: 'wood', species: 'Sunteri Putih',
    blurb: 'Sunteri yang beristirahat di kanopi. Tapi kalau diganggu, akar-akarnya menetas.',
    pet: 'xiao',
    base: { hp: 86, atk: 74, def: 62, spd: 68 },
    moves: ['vine_lash', 'medusa_poison', 'root_bind', 'moss_heal']
  },
  hei_lou: {
    sprite: 'hei_lou', name: 'Hei Lou', elem: 'wind', species: 'Serigala Abu',
    blurb: 'Serigala langit yang berlari di antara awan. Pelari tercepat di garis depan.',
    pet: 'feng',
    base: { hp: 78, atk: 90, def: 48, spd: 100 },
    moves: ['wind_pull', 'wind_leap', 'wind_blow', 'quick_jab']
  },
  shi_zhong: {
    sprite: 'shi_zhong', name: 'Shi Zhong', elem: 'earth', species: 'Siji Mata Batu',
    blurb: 'Hewan batu yang bernapas seperti gunung. Lambat, tetapi bertahan lebih lama dari apa pun.',
    pet: 'yuan',
    base: { hp: 102, atk: 64, def: 82, spd: 42 },
    moves: ['earth_pounce', 'sand_blast', 'earth_heal', 'bite']
  }
};

const PETS = {
  mimi: { name: 'Mimi', sprite: 'mimi', blurb: 'Kucing kabut yang menemani di celah batu.' },
  xiao: { name: 'Xiao', sprite: 'xiao', blurb: 'Anak bambu kecil yang tidur di samping tuannya.' },
  feng: { name: 'Feng', sprite: 'feng', blurb: 'Burung balon yang terbang di antara awan.' },
  yuan: { name: 'Yuan', sprite: 'yuan', blurb: 'Semut abu yang mengumpulkan kristal.' }
};

const REGIONS = [
  {
    id: 'bamboo', numeral: 'I', name: 'Hutan Bambu', accent: '#8fc96a',
    desc: 'Hutan bambu yang berkabau. Rohnya masih tenang, tetapi penjaganya tidak.',
    long: 'Di tepi timur, bambu tumbuh tebal sampai menyamarkan langit. Suara dedaunan terdengar seperti napas besar. Tidak lama setelah masuk, kau akan merasakan tubuh diletakkan oleh sesuatu yang jauh lebih tua daripada pohonnya.',
    wild: [['jinn', 4, 7], ['lizard', 5, 8], ['medusa', 5, 8], ['linghu', 4, 7], ['hei_lou', 4, 7]],
    boss: { key: 'medusa', level: 12, name: 'Penjaga Bambu' },
    reward: { potions: 2, pearls: 1 }
  },
  {
    id: 'temple', numeral: 'II', name: 'Pura Bunga Seri', accent: '#e0a3b8',
    desc: 'Kuil terbangun di atas kanopi. Bunga di sini bernapas seperti langit.',
    long: 'Tangga batu menyusuri kanopi, dan di setiap langkah ada bunga yang membuka matanya. Bau manis membuat pikiran melunak. Namun, di kuil inilah yang pertama kali menawarkan formasi ganda.',
    wild: [['small_dragon', 11, 14], ['demon', 11, 14], ['medusa', 13, 16], ['bai_yun', 11, 14], ['shi_zhong', 11, 14]],
    boss: { key: 'small_dragon', level: 20, name: 'Sangkar Emas' },
    reward: { potions: 3, pearls: 2 }
  },
  {
    id: 'peak', numeral: 'III', name: 'Puncak Awan', accent: '#8fc7e8',
    desc: 'Angin di sini berbisik nama-nama yang sudah meninggal.',
    long: 'Di atas dunia, awan seperti danau yang tanpa tepi. Tiang danau berputar di angkasa, dan sesuatu yang bersayap terbang di antara mereka. Ini ujian terakhir sebelum rai.',
    wild: [['dragon', 20, 25], ['demon', 22, 27], ['small_dragon', 22, 26]],
    boss: { key: 'dragon', level: 30, name: 'Naga Emas' },
    reward: { potions: 4, pearls: 2 }
  },
  {
    id: 'canyon', numeral: 'IV', name: 'Ngarai Mimpi', accent: '#c98fd0',
    desc: 'Dua hamparan awan dan rerimbunan siluet. Di sinilah ia menunggu.',
    long: 'Reruntuhan megah terangkat dari lembah, dan di atasnya seekor makhluk yang tidak berbentuk seperti makhluk. Dari kepalanya menyembur api yang tidak panas. Sesuatu di sini sudah terlalu lama menunggu.',
    wild: [['demon', 30, 36], ['dragon', 30, 36], ['medusa', 32, 38]],
    boss: { key: 'demon', level: 44, name: 'Raja Roh', second: { key: 'dragon', level: 38, name: 'Naga Perbatasan' } },
    reward: { potions: 6, pearls: 4 }
  }
];

const REGION_CUTSCENES = [
  [
    { speaker: 'Narator', text: 'Hutan Bambu belum sempat bermandikan kabut. Tiba-tiba, sebuah suara seperti dahan yang membengkok—bukan angin.' },
    { speaker: 'Penjaga Bambu', text: 'Pemuda pemuda. Kau berdiri di antara akar-akar yang lebih tua daripada desa tempat kau lahir. Aku akan menguji apakah rohmu cukup kuat untuk tidak lari.' },
    { speaker: 'Narator', text: 'Daun-daun berputar. Di kejauhan, seekor roh baja menghitung detik dengan matanya yang menyala.' }
  ],
  [
    { speaker: 'Narator', text: 'Kanopi pura terbuka seperti telapak tangan. Bunga-bunga itu membuka matanya satu per satu, dan bawah tanah terdengar langkah.' },
    { speaker: 'Sangkar Emas', text: 'Aku adalah emas yang dituang ulang. Kau membawa pertempuran; aku membawa bentuk yang tidak boleh retak.' },
    { speaker: 'Narator', text: 'Di antara bunga, seekor naga kecil mengepalkan sayap. Awan di kejauhan mulai bergetar.' }
  ],
  [
    { speaker: 'Narator', text: 'Angin di puncak ini membawa nama-nama yang sudah tidak ada. Kau mendengar sendiri, meski tidak berani mengucapkannya.' },
    { speaker: 'Naga Emas', text: 'Aku menunggu bukan untuk membunuhmu. Aku menunggu kau tahu beratnya memegang kuasa.' },
    { speaker: 'Narator', text: 'Awan pecah. Di baliknya, cahaya pagi jatuh seperti air ke atas.' }
  ],
  [
    { speaker: 'Narator', text: 'Ngarai Mimpi tidak berbau. Itu hanya terasa seperti sedang melupakan sesuatu yang penting.' },
    { speaker: 'Raja Roh', text: 'Kau sudah menembus empat penjaga. Maka biar kau melihat apa yang menunggu sejak sebelum lima elemen pun punya nama.' },
    { speaker: 'Naga Perbatasan', text: 'Aku adalah kalimat terakhir dalam ceritamu. Jangan biarkan ia selesai tanpa jawaban.' }
  ]
];

const FINAL_CUTSCENE = [
  { speaker: 'Narator', text: 'Raja Roh menutup seluruh ngarai dengan satu tangan. Awan berhenti bergerak. Bahkan suara kau sendiri terasa jauh.' },
  { speaker: 'Raja Roh', text: 'Lima elemen, empat penjaga, dan seorang pengembara yang tak memilih wajah. Kau lebih penting daripada yang kau ingat.' },
  { speaker: 'Narator', text: 'Lalu, di atas kepalanya, langit terbuka.' }
];

const RIVAL = {
  name: 'Sari',
  line: 'Aku mendengar kau punya roh. Aku akan mencobamu sebelum kau mencapai puncak.',
  team: [['jinn', 10], ['lizard', 10], ['medusa', 11]]
};

const PROLOGUE = [
  { speaker: 'Narator', text: 'Luar sana, jiwa-jiwa lama bangun kembali. Bambu berderit, air berubah warna, dan angin membawa bau bara.' },
  { speaker: 'Narator', text: 'Kau datang ke Ngarai Mimpi untuk menemukannya. Nama kau tidak penting. Yang penting, kau membawa roh kecil di dada.' },
  { speaker: 'Penjaga', text: 'Aku adalah Penjaga Perjalanan. Kau akan menjumpai empat penjaga. Setelah itu, Raja Roh menunggu.' },
  { speaker: 'Penjaga', text: 'Jika kau gagal, lima elemen akan kembali ke kekosongan. Jika kau menang, jianghu akan punya cerita baru.' },
  { speaker: 'Penjaga', text: 'Pilih roh pertamamu, peziarah. Elemen itu akan menentukan caramu bertarung.' },
  { speaker: 'Penjaga', text: 'Kau tidak perlu kuat. Kau hanya perlu tidak menyerah.' }
];

const ENDING = [
  { speaker: 'Narator', text: 'Api padam. Air kembali mengalir. Bambu berdiri lurus, dan awan berubah warna dengan lembut.' },
  { speaker: 'Raja Roh', text: 'Kau melewati banyak hal untuk sampai di sini. Aku akan mengingat itu.' },
  { speaker: 'Narator', text: 'Ketika fajar tiba, Ngarai Mimpi terasa jauh lebih kecil. Jangku tanggal, dan petualangan baru mulai.' }
];

const STARTER_KEYS = ['jinn', 'medusa', 'demon'];

/* ---------- state ---------- */
const WX = {
  screen: 'boot',
  state: null,
  busy: false,
  keys: {}
};

function newGame() {
  return {
    player: { name: 'Sang Pengembara' },
    party: [],
    squad: [],
    items: { potions: 3, pearls: 3, antidotes: 1 },
    dex: {},
    progress: { region: -1, explored: {}, bosses: {}, rivalDone: false, cleared: {} },
    currentRegion: 0,
    starter: null,
    won: false,
    stats: { battles: 0, wins: 0, catches: 0, levels: 0 },
    cutscenes: {}
  };
}

function makeMonster(key, level, opts) {
  opts = opts || {};
  const def = MONSTERS[key];
  const m = {
    key, sprite: def.sprite, name: opts.name || def.name, elem: def.elem,
    level, maxHp: 0, hp: 0, atk: 0, def: 0, spd: 0,
    moves: def.moves.slice(), mods: null, status: { poison: 0, par: 0, burn: 0, freeze: 0 }, t: 0, action: 'idle',
    isBoss: !!opts.boss, isPlayer: false
  };
  recalcStats(m);
  if (opts.hp) { m.hp = opts.hp; }
  else m.hp = m.maxHp;
  return m;
}

function recalcStats(m) {
  const b = MONSTERS[m.key].base;
  const pet = MONSTERS[m.key] && MONSTERS[m.key].pet;
  m.maxHp = Math.round(b.hp * m.level / 8) + 10 + (pet ? Math.round(b.hp * m.level / 8 * 0.05) : 0);
  m.atk = Math.round(b.atk * m.level / 20) + 5;
  m.def = Math.round(b.def * m.level / 20) + 5;
  m.spd = Math.round(b.spd * m.level / 20) + 5;
}

function gainLevel(m) {
  const oldMax = m.maxHp;
  m.level++;
  recalcStats(m);
  m.hp = Math.min(m.maxHp, m.hp + (m.maxHp - oldMax));
  if (m.mods) m.mods.turns = Math.min(m.mods.turns + 1, 5);
}

function expNext(level) {
  return Math.round(6 * Math.pow(level, 1.8));
}

function xpFor(enemy) {
  return Math.round(enemy.level * 8 * (enemy.isBoss ? 1.6 : 1));
}

function makeEnemy(key, level, opts) {
  const m = makeMonster(key, level, opts);
  m.isBoss = !!(opts && opts.boss);
  m.isPlayer = false;
  return m;
}