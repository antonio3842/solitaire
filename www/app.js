/* Solitaire des Mots — interface. Hors ligne, sans pub, sans achat. */
(() => {
  'use strict';
  const $app = document.getElementById('app');
  const SAVE_KEY = 'sdm_v1';
  const FELTS = ['#0F3D3A', '#1B2A4A', '#3A1F2E', '#23272E'];
  const KEY_HEX = { rouge: '#E5484D', bleu: '#3E8EF7', vert: '#30A46C' };
  const KEY_FR = { rouge: 'rouge', bleu: 'bleue', vert: 'verte' };
  let curCh = 90;

  // ---------- Icônes SVG ----------
  const sv = (d, s = 22, w = 2.2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    back: sv('<path d="M15 18l-6-6 6-6"/>', 22, 2.4),
    undo: sv('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>'),
    hint: sv('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/>'),
    joker: sv('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.8 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
    restart: sv('<path d="M3 12a9 9 0 0115.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 01-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>'),
    map: sv('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>'),
    stats: sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    gear: sv('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
    lock: (s = 30) => sv('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', s),
    key: (s = 30) => sv('<circle cx="8" cy="8" r="4"/><path d="M11 11l9 9M16 16l2-2M18 18l2-2"/>', s),
    plus: sv('<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M12 9v6M9 12h6"/>', 20, 2),
    star: (on, s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${on ? '#F4C25B' : '#E4DCCB'}" stroke="${on ? '#B8862A' : '#C9BFAB'}" stroke-width="1.2" stroke-linejoin="round" role="img" aria-label="${on ? 'Étoile obtenue' : 'Étoile manquée'}"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.8 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>`,
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Sauvegarde ----------
  function defaults() {
    return {
      v: 1, installSeed: (Math.random() * 2 ** 31) | 0, level: 1,
      stars: {}, defs: {}, history: [], seen: {},
      current: null,
      settings: { zen: false, auto: true, sound: true, vibe: true, felt: FELTS[0], base: true },
      packs: [],
      stats: { played: 0, won: 0, lost: 0, streak: 0, best: 0 },
    };
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (d && d.v === 1) { const x = defaults(); return Object.assign(x, d, { settings: Object.assign(x.settings, d.settings), stats: Object.assign(x.stats, d.stats) }); }
    } catch (e) { /* sauvegarde illisible : on repart de zéro */ }
    return defaults();
  }
  let S = load();
  function save() {
    // on ne garde que les 120 derniers niveaux rejouables
    const ks = Object.keys(S.defs).map(Number).sort((a, b) => a - b);
    while (ks.length > 120) delete S.defs[ks.shift()];
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }
    catch (e) { toast('Espace de sauvegarde plein'); }
  }

  // ---------- Catégories (pack de base + packs importés) ----------
  let CATS = [], KEYS = [];
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[️\s'’.,-]/g, '');
  function buildCats() {
    const list = [];
    if (S.settings.base || !S.packs.some(p => p.on)) for (const c of CATEGORIES) list.push({ t: c[0], n: c[1], g: c[2], w: c[3], k: 'b|' + c[0] + '|' + c[1] });
    S.packs.filter(p => p.on).forEach((p, pi) => p.cats.forEach((c, i) => list.push({ t: c.t, n: c.n, g: 'pack' + pi + '_' + i, w: c.w, k: 'p|' + p.name + '|' + c.n })));
    const byItem = new Map();
    list.forEach((c, i) => c.w.forEach(x => { const key = c.t + norm(x); if (!byItem.has(key)) byItem.set(key, []); byItem.get(key).push(i); }));
    CATS = list.map((c, i) => {
      const conf = new Set();
      c.w.forEach(x => byItem.get(c.t + norm(x)).forEach(j => j !== i && conf.add(j)));
      return [c.t, c.n, c.g, c.w, [...conf]];
    });
    KEYS = list.map(c => c.k);
    try { if (worker) sendCatsToWorker(); } catch (e) { /* worker pas encore créé */ }
  }
  buildCats();

  // ---------- Sons et vibrations ----------
  let actx = null;
  function beep(freqs, dur = 0.08, type = 'sine', vol = 0.12) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      let t = actx.currentTime;
      for (const f of freqs) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
        t += dur * 0.8;
      }
    } catch (e) { /* audio indisponible */ }
  }
  const buzz = (ms) => { if (S.settings.vibe && navigator.vibrate) navigator.vibrate(ms); };
  const SFX = {
    place: () => { beep([660], 0.07); buzz(12); },
    draw: () => beep([420], 0.05, 'triangle', 0.08),
    bad: () => { beep([180, 150], 0.09, 'square', 0.05); buzz(40); },
    done: () => { beep([523, 659, 784], 0.1); buzz([20, 40, 20]); },
    unlock: () => { beep([392, 587], 0.1, 'triangle'); buzz(25); },
    win: () => beep([523, 659, 784, 1046], 0.14),
    lose: () => beep([392, 330, 262], 0.16, 'triangle'),
  };

  let toastT = 0;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ---------- Niveaux ----------
  function hashSeed(a, b) { let h = (a ^ 0x5bd1e995) >>> 0; h = Math.imul(h ^ b, 2654435761) >>> 0; h ^= h >>> 13; return Math.imul(h, 0x85ebca6b) >>> 0; }
  // Génération : dans un Web Worker si possible (niveaux difficiles = plusieurs secondes sur téléphone).
  let worker = null; const waiting = {};
  try {
    worker = new Worker('worker.js');
    worker.onmessage = (e) => { const m = e.data; if (m.type === 'level') storeLevel(m.n, m.level); else if (m.type === 'error') storeLevel(m.n, null); };
    worker.onerror = () => { worker = null; for (const n in waiting) genSync(+n); };
  } catch (e) { worker = null; }
  if (worker) worker.postMessage({ type: 'cats', cats: CATS });
  function recentIdx() {
    const keyIdx = new Map(KEYS.map((k, i) => [k, i]));
    const recent = [];
    for (const lv of S.history.slice(-Engine.HISTORY_GAMES)) for (const k of lv) if (keyIdx.has(k)) recent.push(keyIdx.get(k));
    return recent;
  }
  function storeLevel(n, lv) {
    const cbs = waiting[n] || []; delete waiting[n];
    if (!lv) { genSync(n, cbs); return; }
    if (!S.defs[n]) {
      lv.n = n; lv.keys = lv.cats.map(c => KEYS[c.ci]);
      S.defs[n] = lv;
      S.history.push(lv.keys);
      while (S.history.length > Engine.HISTORY_GAMES) S.history.shift();
      for (const k of lv.keys) S.seen[k] = 1;
      save();
    }
    cbs.forEach(cb => cb(S.defs[n]));
  }
  function genSync(n, cbs) {
    if (cbs) waiting[n] = cbs;
    setTimeout(() => storeLevel(n, Engine.generate(CATS, hashSeed(S.installSeed, n), recentIdx())), 30);
  }
  function requestLevel(n, cb) {
    if (S.defs[n]) { if (cb) cb(S.defs[n]); return; }
    if (waiting[n]) { if (cb) waiting[n].push(cb); return; }
    waiting[n] = cb ? [cb] : [];
    if (worker) worker.postMessage({ type: 'gen', n, seed: hashSeed(S.installSeed, n), recent: recentIdx() });
    else genSync(n);
  }
  function sendCatsToWorker() { if (worker) worker.postMessage({ type: 'cats', cats: CATS }); }

  // ---------- Partie ----------
  let G = null; // session en cours
  function startGame(n, opts = {}) {
    if (!S.defs[n]) {
      modal('<h2>Préparation du niveau…</h2><p>Le niveau est vérifié pour être sûr qu’il peut être gagné.</p>', () => {});
      requestLevel(n, () => { closeModal(); startGame(n, opts); });
      return;
    }
    const level = S.defs[n];
    const resume = !opts.fresh && S.current && S.current.n === n ? S.current : null;
    G = {
      n, level, replay: n < S.level,
      st: resume ? resume.st : Engine.newState(level),
      used: resume ? resume.used : 0,
      bonus: resume ? resume.bonus : 0,
      undo: [], sel: null, mode: null, hint: null, over: false, plan: null, planKey: null,
    };
    if (!resume && level.path) { G.plan = level.path.slice(); G.planKey = posKey(G.st); }
    persistGame();
    go('game');
    // on prépare déjà le niveau suivant en arrière-plan
    if (n === S.level) setTimeout(() => requestLevel(n + 1), 400);
  }
  function persistGame() { if (G && !G.over) { S.current = { n: G.n, st: G.st, used: G.used, bonus: G.bonus }; save(); } }
  const budget = () => G.level.budget + G.bonus;
  const movesLeft = () => budget() - G.st.moves;

  function snapshot() { G.undo.push(JSON.stringify(G.st)); if (G.undo.length > 80) G.undo.shift(); }

  function afterAction(res) {
    G.sel = null; G.hint = null;
    if (res.completed && res.completed.length) { SFX.done(); flashCat = res.completed[0]; toast('Catégorie terminée : ' + G.level.cats[res.completed[0]].name); }
    else if (res.unlocked !== null && res.unlocked !== undefined) { SFX.unlock(); toast('Cadenas ouvert'); }
    persistGame();
    if (res.win) return endGame(true);
    if (!S.settings.zen && movesLeft() <= 0) return endGame(false, 'coups');
    if (!Engine.legalMoves(G.level, G.st).length && !Engine.jokerTargets(G.level, G.st).length) return endGame(false, 'bloque');
    renderGame();
  }

  function tryMove(src, dst) {
    if (src.type === 'col' && dst.type === 'col' && src.c === dst.c) { G.sel = null; renderGame(); return false; }
    snapshot();
    const res = Engine.apply(G.level, G.st, { type: 'move', src, dst });
    if (!res.ok) { G.undo.pop(); SFX.bad(); shake(src); return false; }
    if (!res.completed.length && res.unlocked === null) SFX.place();
    afterAction(res);
    return true;
  }
  function draw() {
    if (!G.st.stock.length && !G.st.waste.length) { toast('La pioche est vide'); return; }
    snapshot();
    Engine.apply(G.level, G.st, { type: 'draw' });
    SFX.draw(); afterAction({});
  }

  // L'indice suit un plan complet : tant que le joueur suit les indices, le plan reste cohérent.
  const posKey = (st) => JSON.stringify([st.cols, st.locks, st.stock, st.waste, st.slots]);
  function useHint() {
    if (G.mode) { G.mode = null; }
    let m = null;
    if (G.plan && G.plan.length && G.planKey === posKey(G.st)) m = G.plan.shift();
    else {
      const p = Engine.plan(G.level, G.st);
      if (p) { m = p.shift(); G.plan = p; }
      else { G.plan = null; m = Engine.hint(G.level, G.st, 1); toast('Ce niveau semble perdu : essayez Rejouer'); }
    }
    if (!m) { toast('Aucun coup possible'); return; }
    const next = Engine.clone(G.st); Engine.apply(G.level, next, m); G.planKey = posKey(next);
    if (!S.settings.zen) { G.used++; if (G.used === 1) toast('Indice utilisé : une étoile en moins'); }
    G.hint = m; persistGame(); renderGame();
    setTimeout(() => { if (G && G.hint === m) { G.hint = null; renderGame(); } }, 2600);
  }
  function toggleJoker() {
    if (G.mode === 'joker') { G.mode = null; renderGame(); return; }
    const t = Engine.jokerTargets(G.level, G.st);
    if (!t.length) { toast('Aucune carte visible ne peut partir'); return; }
    G.mode = 'joker'; G.sel = null; renderGame();
    toast('Touchez une carte visible à envoyer');
  }
  function applyJokerOn(src) {
    const t = Engine.jokerTargets(G.level, G.st).find(x => x.src.type === src.type && (src.type === 'waste' || (x.src.c === src.c && x.src.i === src.i)));
    if (!t) { SFX.bad(); toast('Cette carte n’a pas encore de catégorie posée'); return; }
    snapshot();
    const res = Engine.applyJoker(G.level, G.st, t);
    G.mode = null;
    if (!S.settings.zen) G.used++;
    SFX.place(); afterAction(res);
  }
  function undo() {
    if (!G.undo.length) { toast('Rien à annuler'); return; }
    // Annuler remet les cartes en place, mais les coups déjà joués restent comptés.
    const spent = G.st.moves;
    G.st = JSON.parse(G.undo.pop()); G.st.moves = spent; G.sel = null; G.mode = null; G.hint = null;
    persistGame(); renderGame();
  }

  function endGame(win, reason) {
    G.over = true; S.current = null;
    const st = S.stats;
    let stars = 0;
    if (win) {
      if (!S.settings.zen && !G.bonus) stars = Engine.stars(G.level, G.st, G.used);
      if (!G.replay) { st.played++; st.won++; st.streak++; st.best = Math.max(st.best, st.streak); }
      if (stars > (S.stars[G.n] || 0) || S.stars[G.n] === undefined) S.stars[G.n] = Math.max(stars, S.stars[G.n] || 0);
      if (G.n === S.level) S.level++;
      SFX.win();
    } else {
      if (!G.replay) { st.played++; st.lost++; st.streak = 0; }
      SFX.lose();
    }
    save(); renderGame();
    showEnd(win, reason, stars);
  }

  // ---------- Rendu du plateau ----------
  let flashCat = null;
  function layout() {
    const W = Math.min(window.innerWidth, 560) - 28;
    const H = window.innerHeight;
    // cartes du tableau : selon le nombre de colonnes ; emplacements : selon leur nombre
    let cw = Math.min(92, Math.floor((W - 6 * (G.level.T - 1)) / G.level.T));
    let sw = Math.min(92, Math.floor((W - 6 * (G.level.S - 1)) / G.level.S));
    let ch = Math.round(cw * 1.36), sh = Math.round(Math.min(sw * 1.3, ch));
    const fixed = 24 + 48 + 10 + 10 + 10 + 66 + 20;
    if (fixed + sh + ch + ch * 2.4 > H) { const k = (H - fixed) / (sh + ch * 3.4); ch = Math.max(60, Math.floor(ch * k)); sh = Math.max(56, Math.floor(sh * k)); cw = Math.min(cw, Math.round(ch / 1.25)); }
    const r = document.documentElement.style;
    r.setProperty('--cw', cw + 'px'); r.setProperty('--ch', ch + 'px');
    r.setProperty('--sw', sw + 'px'); r.setProperty('--sh', sh + 'px');
    curCh = ch;
    return { cw, ch, sw, sh, tabH: H - fixed - sh - ch - 20 };
  }
  function fontFor(label, cw) {
    const words = label.split(/[\s-]/);
    const longest = Math.max(...words.map(w => w.length), 3);
    let fs = Math.min(cw * 0.21, (cw - 8) / (longest * 0.68));
    if (label.length > 16) fs *= 0.92;
    return Math.max(8, Math.round(fs));
  }
  function cardFace(c, cw, extraCls = '', attrs = '') {
    const L = G.level;
    if (c.kind === 'item') {
      const isIcon = L.cats[c.cat].type === 'i';
      const inner = isIcon ? `<span class="ic" style="font-size:${Math.round(cw * 0.52)}px">${c.label}</span>`
        : `<span class="w" style="font-size:${extraCls.includes('cov') ? Math.min(fontFor(c.label, cw), Math.round(curCh * 0.15)) : fontFor(c.label, cw)}px">${esc(c.label)}</span>`;
      return `<div class="card ${extraCls}" ${attrs} aria-label="${esc(c.label)}">${inner}</div>`;
    }
    if (c.kind === 'cat') {
      const cat = L.cats[c.cat];
      const fs = Math.max(8, Math.min(cw * 0.15, (cw - 6) / (Math.max(...cat.name.split(" ").map(w => w.length), 4) * 0.78)));
      return `<div class="card cat ${extraCls}" ${attrs} aria-label="Catégorie ${esc(cat.name)}"><span class="tp">${cat.type === 'i' ? 'ICÔNES' : 'MOTS'}</span><span class="nm" style="font-size:${Math.round(fs)}px">${esc(cat.name.toUpperCase())}</span><span class="ct">0 / ${cat.k}</span></div>`;
    }
    return `<div class="card key ${extraCls}" ${attrs} aria-label="Clé ${KEY_FR[c.color]}"><span style="color:${KEY_HEX[c.color]};display:flex;flex-direction:column;align-items:center;gap:2px">${IC.key(Math.round(cw * 0.42))}<span>Clé ${KEY_FR[c.color]}</span></span></div>`;
  }
  const isHintSrc = (src) => G.hint && G.hint.type === 'move' && G.hint.src.type === src.type && (src.type === 'waste' || (G.hint.src.c === src.c && G.hint.src.i === src.i));
  const isHintDst = (d) => G.hint && G.hint.type === 'move' && G.hint.dst.type === d.type && (d.type === 'slot' ? G.hint.dst.s === d.s : G.hint.dst.c === d.c);
  const isSel = (src) => G.sel && G.sel.type === src.type && (src.type === 'waste' || (G.sel.c === src.c && i0(src) >= G.sel.i));
  const i0 = (src) => src.i;

  function renderGame() {
    if (!G) return;
    const { cw, ch, sw, tabH } = layout();
    const L = G.level, st = G.st;
    const jokSet = G.mode === 'joker' ? Engine.jokerTargets(L, st) : [];
    const isJok = (src) => jokSet.some(x => x.src.type === src.type && (src.type === 'waste' || (x.src.c === src.c && x.src.i === src.i)));
    const left = movesLeft();
    let h = `<div class="screen game" style="background:${S.settings.felt}">
      <div class="topbar">
        <button class="iconbtn" data-act="pause" aria-label="Pause">${IC.back}</button>
        <div class="lvl"><div class="f">Niveau ${G.n}${G.replay ? ' · rejeu' : ''}</div><span class="badge b-${L.diff}">${L.diff.toUpperCase()}</span></div>
        <div class="moves ${!S.settings.zen && left <= 5 ? 'low' : ''}" aria-label="Coups restants"><b>${S.settings.zen ? '∞' : left}</b><small>COUPS</small></div>
      </div>
      <div class="board">`;
    // emplacements
    h += '<div class="row">';
    st.slots.forEach((sl, s) => {
      const hc = isHintDst({ type: 'slot', s }) ? ' hint' : '';
      if (!sl) { h += `<div class="slot${hc}" data-drop="s:${s}">${IC.plus}<span>Catégorie</span></div>`; return; }
      const cat = L.cats[sl.cat];
      let body = '';
      if (sl.last !== null && sl.last !== undefined) {
        const lc = L.cards[sl.last];
        body = cat.type === 'i' ? `<span style="font-size:${Math.round(sw * 0.42)}px">${lc.label}</span>` : `<span class="w" style="font-size:${Math.min(fontFor(lc.label, sw), 13)}px;font-weight:800">${esc(lc.label)}</span>`;
      } else body = `<span style="font-size:10px;color:#5A6663">${cat.type === 'i' ? 'icônes' : 'mots'}</span>`;
      const nfs = Math.max(8, Math.min(sw * 0.14, (sw - 6) / (Math.max(...cat.name.split(" ").map(w => w.length), 4) * 0.78)));
      h += `<div class="slot filled${hc}${flashCat === sl.cat ? ' done-flash' : ''}" data-drop="s:${s}"><div class="head"><div class="nm" style="font-size:${nfs.toFixed(1)}px">${esc(cat.name.toUpperCase())}</div><div class="ct">${sl.n} / ${cat.k}</div></div><div class="body">${body}</div></div>`;
    });
    h += '</div>';
    // pioche + défausse
    const ns = st.stock.length;
    h += `<div class="stockrow"><button class="stock ${ns ? '' : 'empty'}${G.hint && G.hint.type === 'draw' ? ' hint' : ''}" data-act="draw" aria-label="Piocher, ${ns} cartes">`;
    if (ns) h += `${ns > 2 ? '<div class="card down" style="left:6px;top:-4px"></div>' : ''}${ns > 1 ? '<div class="card down" style="left:3px;top:-2px"></div>' : ''}<div class="card down"><span class="n">${ns}</span></div>`;
    else h += st.waste.length ? IC.restart : '—';
    h += '</button>';
    if (st.waste.length) {
      const src = { type: 'waste' }, id = st.waste[st.waste.length - 1];
      const cls = (isSel(src) ? 'sel' : '') + (isHintSrc(src) ? ' hint' : '') + (isJok(src) ? ' jok' : '');
      h += cardFace(L.cards[id], cw, cls, 'data-pick="w"');
    } else h += `<div class="card" style="opacity:.12"></div>`;
    const remaining = L.cats.length - st.done.length;
    h += `<div class="info">${remaining} catégorie${remaining > 1 ? 's' : ''} à terminer${st.waste.length ? '' : '<br>Touchez la pioche pour retourner une carte'}</div></div>`;
    // tableau
    h += '<div class="tableau">';
    st.cols.forEach((col, c) => {
      const n = col.length;
      let dn = ch * 0.2, up = ch * 0.36, sum = 0;
      col.forEach((x, i) => { if (i < n - 1) sum += x.up ? up : dn; });
      if (sum + ch > tabH && sum > 0) { const k = Math.max(0.25, (tabH - ch) / sum); dn *= k; up *= k; }
      const hc = isHintDst({ type: 'col', c }) ? ' drop-ok' : '';
      h += `<div class="col${hc}" data-drop="c:${c}" style="height:${Math.max(ch, tabH)}px">`;
      if (!n) h += '<div class="emptycol"></div>';
      let y = 0;
      col.forEach((x, i) => {
        const src = { type: 'col', c, i };
        if (!x.up) {
          // les clés restent repérables même face cachée
          const kc = L.cards[x.id];
          h += kc.kind === 'key'
            ? `<div class="card down keyback" style="top:${y}px;z-index:${i};color:${KEY_HEX[kc.color]};border-color:${KEY_HEX[kc.color]}" aria-label="Clé ${KEY_FR[kc.color]} cachée">${IC.key(Math.round(Math.min(cw * 0.32, (x.up ? up : dn) - 2 + 6)))}</div>`
            : `<div class="card down" style="top:${y}px;z-index:${i}"></div>`;
        }
        else {
          const movable = !st.locks[c] && Engine.runFrom(L, st, src);
          const cls = (isSel(src) && movable ? 'sel' : '') + (isHintSrc(src) ? ' hint' : '') + (isJok(src) ? ' jok' : '') + (i < n - 1 ? ' cov' : '');
          h += cardFace(L.cards[x.id], cw, cls, `style="top:${y}px;z-index:${i}" data-pick="c:${c}:${i}"`);
        }
        y += x.up ? up : dn;
      });
      if (st.locks[c]) {
        const lh = Math.max(ch, y - (n ? (col[n - 1].up ? up : dn) : 0) + ch) + 6;
        h += `<div class="lock ${st.locks[c]}" style="height:${lh}px" data-drop="c:${c}">${IC.lock(Math.round(cw * 0.45))}<span>Clé ${KEY_FR[st.locks[c]]}<br>requise</span></div>`;
      }
      h += '</div>';
    });
    h += '</div></div>';
    h += `<div class="tools">
      <button class="tool" data-act="undo" ${G.undo.length ? '' : 'disabled'}>${IC.undo}Annuler</button>
      <button class="tool" data-act="hint">${IC.hint}Indice</button>
      <button class="tool ${G.mode === 'joker' ? 'on' : ''}" data-act="joker">${IC.joker}Joker</button>
      <button class="tool" data-act="restart">${IC.restart}Rejouer</button>
    </div></div>`;
    $app.innerHTML = h;
    flashCat = null;
  }

  function shake(src) {
    let el = null;
    if (src.type === 'waste') el = $app.querySelector('[data-pick="w"]');
    else el = $app.querySelector(`[data-pick="c:${src.c}:${src.i}"]`);
    renderGame();
    el = src.type === 'waste' ? $app.querySelector('[data-pick="w"]') : $app.querySelector(`[data-pick="c:${src.c}:${src.i}"]`);
    if (el) { el.classList.add('shake'); }
  }

  const parsePick = (v) => v === 'w' ? { type: 'waste' } : (([, c, i]) => ({ type: 'col', c: +c, i: +i }))(v.split(':'));
  const parseDrop = (v) => { const [t, x] = v.split(':'); return t === 's' ? { type: 'slot', s: +x } : { type: 'col', c: +x }; };

  // Les cartes se déplacent uniquement en les faisant glisser. Un simple toucher ne déplace rien
  // (sauf en mode Joker, où l'on touche la carte à envoyer).
  let tapTipShown = 0;
  function onTapPick(src) {
    if (G.mode === 'joker') return applyJokerOn(src);
    if (Date.now() - tapTipShown > 4000) { tapTipShown = Date.now(); toast('Faites glisser la carte vers sa destination'); }
  }

  // ---------- Glisser-déposer ----------
  let press = null, drag = null;
  function dropAt(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const dropEl = el.closest('[data-drop]');
    if (dropEl) return parseDrop(dropEl.dataset.drop);
    const pickEl = el.closest('[data-pick]');
    if (pickEl && pickEl.dataset.pick.startsWith('c:')) return { type: 'col', c: +pickEl.dataset.pick.split(':')[1] };
    return null;
  }
  function pointerDown(e) {
    if (!G || $app.querySelector('.modal') || currentScreen !== 'game') return;
    const pickEl = e.target.closest('[data-pick]');
    press = { x: e.clientX, y: e.clientY, pickEl, target: e.target, id: e.pointerId };
    if (pickEl && e.pointerType !== 'mouse') e.preventDefault();
  }
  function pointerMove(e) {
    if (!press || press.id !== e.pointerId) return;
    if (!drag && press.pickEl && G.mode !== 'joker' && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) {
      const src = parsePick(press.pickEl.dataset.pick);
      const ids = Engine.runFrom(G.level, G.st, src);
      if (!ids) { press = null; return; }
      const els = src.type === 'waste' ? [press.pickEl] : [...$app.querySelectorAll(`[data-pick^="c:${src.c}:"]`)].filter(el => +el.dataset.pick.split(':')[2] >= src.i);
      const r0 = els[0].getBoundingClientRect();
      const ghost = document.createElement('div'); ghost.className = 'drag';
      els.forEach(el => { const r = el.getBoundingClientRect(); const cl = el.cloneNode(true); cl.style.top = (r.top - r0.top) + 'px'; cl.classList.remove('sel'); ghost.appendChild(cl); el.style.visibility = 'hidden'; });
      document.body.appendChild(ghost);
      drag = { src, ids, ghost, dx: press.x - r0.left, dy: press.y - r0.top, hover: '' };
    }
    if (drag) {
      e.preventDefault();
      drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px)`;
      const dst = dropAt(e.clientX, e.clientY);
      const key = dst ? dst.type + (dst.type === 'slot' ? dst.s : dst.c) : '';
      if (key !== drag.hover) {
        $app.querySelectorAll('.drop-ok').forEach(el => el.classList.remove('drop-ok'));
        drag.hover = key;
        if (dst && Engine.canDrop(G.level, G.st, drag.ids, dst)) {
          const el = $app.querySelector(dst.type === 'slot' ? `.slot[data-drop="s:${dst.s}"]` : `.col[data-drop="c:${dst.c}"]`);
          if (el) el.classList.add('drop-ok');
        }
      }
    }
  }
  function pointerUp(e) {
    if (!press || press.id !== e.pointerId) return;
    const p = press; press = null;
    if (drag) {
      const d = drag; drag = null;
      d.ghost.remove();
      const dst = dropAt(e.clientX, e.clientY);
      if (dst) tryMove(d.src, dst); else renderGame();
      return;
    }
    // simple toucher
    const t = p.target;
    const act = t.closest('[data-act]');
    if (act && !act.disabled) return onAct(act.dataset.act);
    if (p.pickEl) return onTapPick(parsePick(p.pickEl.dataset.pick));
    if (G.mode) { G.mode = null; renderGame(); }
  }
  document.addEventListener('pointerdown', pointerDown, { passive: false });
  document.addEventListener('pointermove', pointerMove, { passive: false });
  document.addEventListener('pointerup', pointerUp);
  document.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; renderGame(); } press = null; });

  function onAct(a) {
    if (a === 'draw') return draw();
    if (a === 'undo') return undo();
    if (a === 'hint') return useHint();
    if (a === 'joker') return toggleJoker();
    if (a === 'restart') return confirmBox('Recommencer le niveau ?', 'La partie repart de zéro avec les mêmes cartes.', 'Recommencer', () => restartLevel());
    if (a === 'pause') return showPause();
  }
  function restartLevel() { const n = G.n; S.current = null; startGame(n, { fresh: true }); }

  // ---------- Fenêtres ----------
  function modal(html, onClick) {
    closeModal();
    document.getElementById('toast').classList.remove('show');
    const m = document.createElement('div');
    m.className = 'modal'; m.innerHTML = `<div class="sheet">${html}</div>`;
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) onClick(b.dataset.m, m); });
    $app.appendChild(m);
    return m;
  }
  function closeModal() { const m = $app.querySelector('.modal'); if (m) m.remove(); }
  function confirmBox(title, text, ok, fn) {
    modal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><button class="bigbtn" data-m="ok">${esc(ok)}</button><button class="sec" data-m="no">Annuler</button>`,
      (k) => { closeModal(); if (k === 'ok') fn(); });
  }
  function showPause() {
    modal(`<h2>Pause</h2><p>Niveau ${G.n} · ${G.level.cats.length} catégories · ${S.settings.zen ? 'mode zen' : movesLeft() + ' coups restants'}</p>
      <button class="bigbtn" data-m="resume">Reprendre</button>
      <div class="two"><button class="sec" data-m="restart">Recommencer</button><button class="sec" data-m="map">Carte</button></div>`,
      (k) => { closeModal(); if (k === 'restart') restartLevel(); if (k === 'map') { G = null; go('home'); } });
  }
  function recapHtml() {
    return '<div class="recap">' + G.level.cats.map(c => {
      const items = G.level.cards.filter(x => x.kind === 'item' && G.level.cats[x.cat] === c).map(x => x.label);
      return `<div><b>${esc(c.name)}</b> — ${c.type === 'i' ? items.join(' ') : esc(items.join(', ').toLowerCase())}</div>`;
    }).join('') + '</div>';
  }
  function showEnd(win, reason, stars) {
    if (win) {
      const starRow = S.settings.zen ? '' : `<div class="stars">${IC.star(stars >= 1, 52)}${IC.star(stars >= 2, 66)}${IC.star(stars >= 3, 52)}</div>`;
      const note = S.settings.zen ? 'Mode zen : pas d’étoiles.' : G.bonus ? 'Réussi avec des coups en plus : pas d’étoile.' : G.used ? `Aides utilisées : ${G.used} (une étoile en moins chacune).` : stars === 3 ? 'Parfait !' : `Faites ${G.level.solution} coups ou moins (le score du solveur) pour 3 étoiles.`;
      modal(`${starRow}<h2>Niveau ${G.n} réussi !</h2><p>${note}</p>
        <div class="mini"><div><b>${S.settings.zen ? '∞' : movesLeft()}</b><span>coups restants</span></div><div><b>${G.level.cards.filter(c => c.kind !== 'key').length}</b><span>cartes rangées</span></div><div><b>${G.st.moves}</b><span>coups joués</span></div></div>
        ${recapHtml()}
        <button class="bigbtn" data-m="next">Niveau suivant</button>
        <div class="two"><button class="sec" data-m="replay">Rejouer</button><button class="sec" data-m="map">Carte</button></div>`,
        (k) => { const n = G.n; closeModal(); if (k === 'next') startGame(S.level); if (k === 'replay') { S.current = null; startGame(n, { fresh: true }); } if (k === 'map') { G = null; go('home'); } });
    } else {
      const left = G.level.cats.length - G.st.done.length;
      const txt = reason === 'coups' ? `Plus de coups. Il restait ${left} catégorie${left > 1 ? 's' : ''} à terminer.` : 'Plus aucun coup possible.';
      modal(`<div style="color:#C25A30">${IC.lock(56)}</div><h2>${reason === 'coups' ? 'Plus de coups…' : 'Bloqué…'}</h2><p>${txt}</p>
        <button class="bigbtn" data-m="retry">Réessayer</button>
        ${reason === 'coups' ? '<button class="sec" data-m="more">+10 coups (gratuit, sans étoile)</button>' : '<button class="sec" data-m="undo">Annuler les derniers coups</button>'}
        <button class="sec" data-m="map">Retour à la carte</button>`,
        (k) => {
          closeModal();
          const n = G.n;
          if (k === 'retry') { S.current = null; startGame(n, { fresh: true }); }
          if (k === 'more' || k === 'undo') {
            // on annule l'échec compté et on reprend
            if (!G.replay) { S.stats.played--; S.stats.lost--; }
            G.over = false;
            if (k === 'more') G.bonus += 10; else { const spent = G.st.moves; for (let i = 0; i < 3 && G.undo.length; i++) G.st = JSON.parse(G.undo.pop()); G.st.moves = spent; }
            persistGame(); renderGame();
          }
          if (k === 'map') { G = null; go('home'); }
        });
    }
  }

  // ---------- Écrans menus ----------
  let currentScreen = 'home';
  function go(screen, push = true) {
    if (!CapApp && push && screen !== 'home' && currentScreen === 'home') history.pushState({ s: screen }, '');
    currentScreen = screen;
    if (screen === 'game') renderGame();
    else if (screen === 'settings') renderSettings();
    else if (screen === 'stats') renderStats();
    else renderHome();
  }
  // Bouton retour Android : fenêtre ouverte → la fermer ; partie → pause ; sous-écran → carte ; carte → quitter.
  function handleBack() {
    if ($app.querySelector('.modal')) { closeModal(); return true; }
    if (currentScreen === 'game' && G && !G.over) { showPause(); return true; }
    if (currentScreen !== 'home') { G = null; go('home', false); return true; }
    return false;
  }
  const CapApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (CapApp) {
    CapApp.addListener('backButton', () => { if (!handleBack()) CapApp.exitApp(); });
    // sauvegarde quand l'appli passe en arrière-plan
    CapApp.addListener('pause', () => { persistGame(); });
  } else {
    window.addEventListener('popstate', () => { if (handleBack()) history.pushState({ s: currentScreen }, ''); });
  }
  window.addEventListener('resize', () => { if (currentScreen === 'game') renderGame(); });

  function navHtml(on) {
    return `<nav class="nav">
      <button class="${on === 'home' ? 'on' : ''}" data-go="home">${IC.map}Carte</button>
      <button class="${on === 'stats' ? 'on' : ''}" data-go="stats">${IC.stats}Stats</button>
      <button class="${on === 'settings' ? 'on' : ''}" data-go="settings">${IC.gear}Réglages</button></nav>`;
  }
  const starsTxt = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  function totalStars() { return Object.values(S.stars).reduce((a, b) => a + b, 0); }

  function renderHome() {
    const lv = S.defs[S.level] || null;
    if (!lv) requestLevel(S.level, () => { if (currentScreen === 'home' && !$app.querySelector('.modal')) renderHome(); });
    const cur = S.level;
    const resume = S.current && S.current.n === cur;
    let nodes = '';
    const from = Math.max(1, cur - 20);
    for (let n = from; n <= cur + 3; n++) {
      const side = n % 2 ? 'flex-start' : 'flex-end';
      if (n < cur) {
        const d = S.defs[n];
        nodes += `<div class="node past" style="align-self:${side}">${n % 2 ? '' : `<span class="st">${starsTxt(S.stars[n] || 0)}</span>`}<button class="dot" data-play="${n}" ${d ? '' : 'disabled'} aria-label="Rejouer le niveau ${n}">${n}</button>${n % 2 ? `<span class="st">${starsTxt(S.stars[n] || 0)}</span>` : ''}</div>`;
      } else if (n === cur) {
        nodes += `<div class="node cur" style="align-self:center;flex-direction:column"><button class="dot" data-play="${n}" id="curnode">${n}<small>JOUER</small></button>${lv ? `<span class="meta">${lv.cats.length} catégories · ${lv.S} emplacements · <span class="badge b-${lv.diff}">${lv.diff.toUpperCase()}</span>${lv.locks.some(Boolean) ? ' · cadenas' : ''}</span>` : '<span class="meta">Préparation du niveau…</span>'}</div>`;
      } else {
        nodes += `<div class="node fut" style="align-self:${side}"><div class="dot">${IC.lock(20)}</div><span class="meta">${n}</span></div>`;
      }
    }
    $app.innerHTML = `<div class="screen" style="background:${S.settings.felt}">
      <h1 class="title">Solitaire des Mots</h1><div class="sub">Hors ligne · sans pub · rien à acheter</div>
      <div class="statgrid"><div class="stat"><b style="color:var(--gold)">${totalStars()}</b><span>étoiles</span></div><div class="stat"><b>${cur - 1}</b><span>niveaux finis</span></div><div class="stat"><b>${Object.keys(S.seen).length}</b><span>catégories vues</span></div></div>
      <div class="map">${nodes}</div>
      <button class="bigbtn" data-play="${cur}">${resume ? 'Reprendre' : 'Jouer'} · Niveau ${cur}</button>
      ${navHtml('home')}</div>`;
    const cn = document.getElementById('curnode'); if (cn) cn.scrollIntoView({ block: 'center' });
  }

  function renderStats() {
    const st = S.stats, pct = st.played ? Math.round(st.won / st.played * 100) : 0;
    $app.innerHTML = `<div class="screen" style="background:${S.settings.felt}">
      <div class="topbar" style="justify-content:flex-start;gap:12px"><button class="iconbtn" data-go="home" aria-label="Retour">${IC.back}</button><h2 class="f" style="font-size:24px">Statistiques</h2></div>
      <div class="scroll">
        <div class="statgrid" style="margin:0"><div class="stat"><b>${st.played}</b><span>parties</span></div><div class="stat"><b>${st.won}</b><span>victoires</span></div><div class="stat"><b>${pct} %</b><span>réussite</span></div></div>
        <div class="statgrid" style="margin:0"><div class="stat"><b style="color:var(--gold)">${totalStars()}</b><span>étoiles</span></div><div class="stat"><b>${st.streak}</b><span>série en cours</span></div><div class="stat"><b>${st.best}</b><span>meilleure série</span></div></div>
        <div class="panel"><div class="opt"><span>Catégories découvertes<small>sur ${CATS.length} disponibles</small></span><b class="f" style="font-size:22px">${Object.keys(S.seen).length}</b></div>
        <div class="opt"><span>Sans répétition<small>une catégorie ne revient pas avant ${Engine.HISTORY_GAMES} parties</small></span></div></div>
      </div>${navHtml('stats')}</div>`;
  }

  function renderSettings() {
    const se = S.settings;
    const sw = (k, label, sub) => `<button class="opt" data-set="${k}" style="width:100%;text-align:left"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="switch ${se[k] ? 'on' : ''}" role="switch" aria-checked="${se[k]}"></span></button>`;
    const packs = S.packs.map((p, i) => `<div class="opt"><span>${esc(p.name)}<small>${p.cats.length} catégories · importé</small></span><span style="display:flex;gap:8px;align-items:center"><button class="sec" data-delpack="${i}" style="height:36px;padding:0 10px;border-radius:10px;background:rgba(255,255,255,.1)">Suppr.</button><button data-pack="${i}" class="switch ${p.on ? 'on' : ''}" role="switch" aria-checked="${p.on}" aria-label="Activer ${esc(p.name)}"></button></span></div>`).join('');
    $app.innerHTML = `<div class="screen" style="background:${se.felt}">
      <div class="topbar" style="justify-content:flex-start;gap:12px"><button class="iconbtn" data-go="home" aria-label="Retour">${IC.back}</button><h2 class="f" style="font-size:24px">Réglages</h2></div>
      <div class="scroll">
        <div class="sect">PARTIE</div>
        <div class="panel">${sw('zen', 'Mode zen', 'Coups illimités, pas d’étoiles')}${sw('sound', 'Sons')}${sw('vibe', 'Vibrations')}</div>
        <div class="sect">PACKS DE MOTS</div>
        <div class="panel">
          <div class="opt"><span>Français — général<small>${CATEGORIES.length} catégories (mots et icônes) · inclus</small></span><button data-set="base" class="switch ${se.base ? 'on' : ''}" role="switch" aria-checked="${se.base}" aria-label="Activer le pack de base"></button></div>
          ${packs}
          <label class="sec ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer">+ Importer un fichier JSON<input type="file" accept=".json,application/json" id="packfile" style="display:none"></label>
          <div style="display:flex;gap:8px;padding:0 14px 12px"><input type="url" id="packurl" placeholder="Lien d’un pack (connexion requise)" aria-label="Lien d’un pack"><button class="sec" data-m2="dl" style="width:110px;height:44px;border-radius:12px;background:rgba(255,255,255,.12)">Télécharger</button></div>
        </div>
        <div class="sect">TAPIS</div>
        <div class="panel swatches">${FELTS.map(f => `<button class="sw ${se.felt === f ? 'on' : ''}" data-felt="${f}" style="background:${f}" aria-label="Couleur ${f}"></button>`).join('')}</div>
        <button class="danger" data-m2="reset">Réinitialiser la progression</button>
      </div>${navHtml('settings')}</div>`;
    const fi = document.getElementById('packfile');
    fi.addEventListener('change', () => { const f = fi.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => importPack(rd.result, f.name); rd.readAsText(f); });
  }

  /* Format d'un pack :
     {"nom":"Mon pack","categories":[{"nom":"Desserts","type":"mots","elements":["Tarte","Flan","Crumble"]},
                                     {"nom":"Animaux","type":"icones","elements":["🐶","🐱","🐭"]}]} */
  function importPack(text, fallbackName) {
    try {
      const j = JSON.parse(text);
      const cats = (j.categories || []).map(c => ({ n: String(c.nom || '').slice(0, 40), t: /^ic/i.test(c.type || '') ? 'i' : 'w', w: [...new Set((c.elements || []).map(x => String(x).trim()).filter(Boolean))].slice(0, 8) }))
        .filter(c => c.n && c.w.length >= 3);
      if (!cats.length) throw new Error('vide');
      const name = String(j.nom || fallbackName || 'Pack').slice(0, 40);
      S.packs = S.packs.filter(p => p.name !== name);
      S.packs.push({ name, on: true, cats });
      buildCats(); save(); renderSettings();
      toast(`Pack « ${name} » ajouté : ${cats.length} catégories`);
    } catch (e) { toast('Fichier de pack invalide'); }
  }

  $app.addEventListener('click', (e) => {
    if (currentScreen === 'game') return;
    const t = e.target;
    const g = t.closest('[data-go]'); if (g) { go(g.dataset.go, false); return; }
    const p = t.closest('[data-play]'); if (p && !p.disabled) { startGame(+p.dataset.play); return; }
    const s = t.closest('[data-set]');
    if (s) {
      const k = s.dataset.set;
      if (k === 'base' && S.settings.base && !S.packs.some(x => x.on && x.cats.length >= 12)) { toast('Activez d’abord un pack d’au moins 12 catégories'); return; }
      S.settings[k] = !S.settings[k];
      if (k === 'base') buildCats();
      save(); renderSettings(); return;
    }
    const f = t.closest('[data-felt]'); if (f) { S.settings.felt = f.dataset.felt; save(); renderSettings(); return; }
    const pk = t.closest('[data-pack]'); if (pk) { const x = S.packs[+pk.dataset.pack]; x.on = !x.on; if (!x.on && !S.settings.base && !S.packs.some(y => y.on)) S.settings.base = true; buildCats(); save(); renderSettings(); return; }
    const dp = t.closest('[data-delpack]'); if (dp) { S.packs.splice(+dp.dataset.delpack, 1); if (!S.packs.some(y => y.on)) S.settings.base = true; buildCats(); save(); renderSettings(); return; }
    const m2 = t.closest('[data-m2]');
    if (m2 && m2.dataset.m2 === 'dl') {
      const url = document.getElementById('packurl').value.trim();
      if (!url) { toast('Collez d’abord un lien'); return; }
      toast('Téléchargement…');
      fetch(url).then(r => r.text()).then(txt => importPack(txt, url.split('/').pop())).catch(() => toast('Téléchargement impossible (connexion ?)'));
      return;
    }
    if (m2 && m2.dataset.m2 === 'reset') {
      confirmBox('Tout réinitialiser ?', 'Niveaux, étoiles et statistiques seront effacés. Les réglages et packs sont conservés.', 'Réinitialiser', () => {
        const keep = { settings: S.settings, packs: S.packs }; S = Object.assign(defaults(), keep); buildCats(); save(); go('home', false);
      });
    }
  });

  // accès pour les tests automatisés
  window.__sdm = { get G() { return G; }, get S() { return S; } };

  // ---------- Démarrage ----------
  if (!localStorage.getItem(SAVE_KEY)) save();
  go('home', false);
  // aide au premier lancement
  if (!S.seenTuto3) {
    S.seenTuto3 = true; save();
    modal(`<h2>Comment jouer</h2>
      <div class="recap" style="font-size:14px;gap:8px">
        <div><b>1.</b> Posez une carte <b>catégorie</b> (dorée) dans un emplacement du haut.</div>
        <div><b>2.</b> Rangez-y les cartes qui vont avec : uniquement des <b>mots</b> ou uniquement des <b>icônes</b>, selon la catégorie.</div>
        <div><b>3.</b> Dans les colonnes, empilez les cartes d’une même catégorie. Une carte catégorie peut se poser sur une carte de sa catégorie, mais rien ne se pose sur une carte catégorie. Une colonne vide accepte n’importe quelle carte.</div>
        <div><b>4.</b> Une colonne avec un <b>cadenas</b> s’ouvre avec la <b>clé de la même couleur</b>, cachée dans une autre colonne.</div>
        <div><b>5.</b> Faites <b>glisser</b> les cartes pour les déplacer. Chaque action coûte un coup, et <b>Annuler ne rend pas les coups</b> : terminez toutes les catégories avant d’être à court.</div>
      </div><button class="bigbtn" data-m="ok">C’est parti</button>`, () => { closeModal(); if (currentScreen === 'home') renderHome(); });
  }
})();
