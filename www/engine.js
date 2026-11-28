/* Solitaire des Mots — moteur de jeu, générateur de niveaux et solveur.
   Aucun accès au DOM : utilisable dans le navigateur et dans Node (tests). */
const Engine = (() => {
  'use strict';

  // ---------- Aléatoire déterministe ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const randInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function shuffle(r, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function weighted(r, table) { // [[valeur, poids], ...]
    const tot = table.reduce((s, x) => s + x[1], 0);
    let v = r() * tot;
    for (const [val, w] of table) { if ((v -= w) < 0) return val; }
    return table[table.length - 1][0];
  }

  const KEY_COLORS = ['rouge', 'bleu', 'vert'];
  const HISTORY_GAMES = 75;
  const MAX_CATS_EXPORT = 11;

  /* Plus difficile : plus de catégories que d'emplacements, plus de cartes cachées,
     et une marge de coups serrée par rapport à la meilleure solution trouvée. */
  /* Beaucoup plus de catégories que d'emplacements : il faut choisir lesquelles poser.
     La pioche reste assez grande pour servir de réserve, sinon les donnes sont insolubles. */
  const DIFF = {
    facile:    { extra: [[2, 50], [3, 50]], k: [4, 6], tab: 0.55, factor: 1.12, slack: 2, locks: [[0, 40], [1, 60]] },
    moyen:     { extra: [[3, 50], [4, 50]], k: [5, 7], tab: 0.55, factor: 1.05, slack: 1, locks: [[0, 20], [1, 50], [2, 30]] },
    difficile: { extra: [[4, 50], [5, 35], [6, 15]], k: [6, 8], tab: 0.52, factor: 1.00, slack: 0, locks: [[0, 10], [1, 50], [2, 40]] },
  };
  const MAX_CATS = 11;
  const DIFF_WEIGHTS = [['facile', 20], ['moyen', 40], ['difficile', 40]];

  // ---------- Choix des catégories ----------
  function chooseCategories(r, CATS, count, recent) {
    const banned = new Set(recent);
    for (let attempt = 0; attempt < 200; attempt++) {
      // Si l'historique épuise le stock (improbable), on relâche progressivement.
      const relax = attempt > 120;
      const pool = [];
      for (let i = 0; i < CATS.length; i++) if (relax || !banned.has(i)) pool.push(i);
      shuffle(r, pool);
      const chosen = [], groups = new Set(), conflicts = new Set();
      for (const ci of pool) {
        const c = CATS[ci];
        if (groups.has(c[2]) || conflicts.has(ci)) continue;
        chosen.push(ci); groups.add(c[2]);
        for (const x of c[4]) conflicts.add(x);
        if (chosen.length === count) return chosen;
      }
    }
    throw new Error('Pas assez de catégories compatibles');
  }

  // ---------- Construction d'un niveau ----------
  /* Un niveau est un objet JSON autonome : il peut être sauvegardé et rejoué. */
  function buildDeal(r, CATS, diffName, S, catIdx) {
    const P = DIFF[diffName];
    const T = 5;
    const cards = [];
    const cats = catIdx.map((ci, n) => {
      const c = CATS[ci];
      const k = Math.min(c[3].length, randInt(r, P.k[0], P.k[1]));
      const items = shuffle(r, c[3].slice()).slice(0, k);
      cards.push({ id: cards.length, kind: 'cat', cat: n });
      for (const label of items) cards.push({ id: cards.length, kind: 'item', cat: n, label });
      return { ci, name: c[1], type: c[0], k };
    });
    let nLocks = Math.min(weighted(r, P.locks), T - 2);
    const lockedCols = shuffle(r, [...Array(T).keys()]).slice(0, nLocks);
    const locks = Array(T).fill(null);
    lockedCols.forEach((c, i) => { locks[c] = KEY_COLORS[i]; });
    const keys = lockedCols.map((c, i) => {
      const card = { id: cards.length, kind: 'key', color: KEY_COLORS[i] };
      cards.push(card); return card;
    });

    const normal = shuffle(r, cards.filter(c => c.kind !== 'key').map(c => c.id));
    const nTab = Math.max(T * 2, Math.round(normal.length * P.tab));
    const tab = normal.slice(0, nTab), stock = normal.slice(nTab);
    const cols = Array.from({ length: T }, () => []);
    tab.forEach((id, i) => cols[i % T].push(id));
    // Les clés vont toujours dans une colonne sans cadenas, jamais dans la pioche.
    const open = [...Array(T).keys()].filter(c => !locks[c]);
    for (const key of keys) {
      const col = cols[pick(r, open)];
      col.splice(randInt(r, 0, col.length), 0, key.id);
    }
    return { T, S, cards, cats, cols, locks, stock };
  }

  // ---------- État de partie ----------
  function newState(level) {
    const st = {
      cols: level.cols.map((col, c) => col.map((id, i) => ({ id, up: i === col.length - 1 && !level.locks[c] }))),
      locks: level.locks.slice(),
      stock: level.stock.slice(),
      waste: [],
      slots: Array(level.S).fill(null),
      done: [],
      moves: 0,
    };
    return st;
  }
  const clone = (st) => ({
    cols: st.cols.map(c => c.map(x => ({ id: x.id, up: x.up }))),
    locks: st.locks.slice(), stock: st.stock.slice(), waste: st.waste.slice(),
    slots: st.slots.map(x => x ? { cat: x.cat, n: x.n, last: x.last } : null),
    done: st.done.slice(), moves: st.moves,
  });
  const card = (level, id) => level.cards[id];

  /* Une pile déplaçable : des mots/icônes d'une même catégorie, éventuellement
     surmontés de la carte catégorie correspondante (qui est toujours au-dessus). */
  function runFrom(level, st, src) {
    if (src.type === 'waste') return st.waste.length ? [st.waste[st.waste.length - 1]] : null;
    const col = st.cols[src.c];
    if (st.locks[src.c] || src.i < 0 || src.i >= col.length) return null;
    const run = col.slice(src.i);
    if (!run.every(x => x.up)) return null;
    const ids = run.map(x => x.id);
    return validRun(level, ids) ? ids : null;
  }
  function validRun(level, ids) {
    if (ids.length === 1) return true;
    const cs = ids.map(id => card(level, id));
    const cat = cs[0].cat;
    for (let n = 0; n < cs.length; n++) {
      const c = cs[n];
      if (c.kind === 'key' || c.cat !== cat) return false;
      if (c.kind === 'cat' && n !== cs.length - 1) return false; // la catégorie ne peut être qu'au sommet
    }
    return true;
  }

  function canDrop(level, st, ids, dst) {
    const cs = ids.map(id => card(level, id));
    if (cs.some(c => c.kind === 'key') && !(dst.type === 'col')) return false;
    if (dst.type === 'slot') {
      const slot = st.slots[dst.s];
      if (!slot) return cs.some(c => c.kind === 'cat') && validRun(level, ids);
      return cs.every(c => c.kind === 'item' && c.cat === slot.cat);
    }
    const c = dst.c;
    if (st.locks[c]) return ids.length === 1 && cs[0].kind === 'key' && cs[0].color === st.locks[c];
    const col = st.cols[c];
    if (!col.length) return true;
    const top = col[col.length - 1];
    if (!top.up) return false;
    const tc = card(level, top.id);
    // on ne pose rien sur une carte catégorie ni sur une clé
    if (tc.kind !== 'item') return false;
    return validRun(level, ids) && cs.every(x => x.kind !== 'key' && x.cat === tc.cat);
  }

  function flipTop(st, c) {
    const col = st.cols[c];
    if (col.length && !col[col.length - 1].up && !st.locks[c]) col[col.length - 1].up = true;
  }

  /* Applique un coup. Retourne {ok, completed:[cat], unlocked:col, win} ; ne modifie rien si invalide. */
  function apply(level, st, move, free = false) {
    const res = { ok: false, completed: [], unlocked: null, win: false };
    if (move.type === 'draw') {
      if (st.stock.length) st.waste.push(st.stock.pop());
      else if (st.waste.length) { st.stock = st.waste.reverse(); st.waste = []; }
      else return res;
      if (!free) st.moves++;
      res.ok = true; return res;
    }
    const ids = move.ids || runFrom(level, st, move.src);
    if (!ids || !canDrop(level, st, ids, move.dst)) return res;
    // retirer de la source
    if (move.src.type === 'waste') st.waste.pop();
    else {
      const col = st.cols[move.src.c];
      col.splice(move.src.i, ids.length);
      flipTop(st, move.src.c);
    }
    // poser
    const d = move.dst;
    if (d.type === 'slot') {
      const first = card(level, ids[0]);
      const items = ids.filter(id => card(level, id).kind === 'item');
      if (!st.slots[d.s]) st.slots[d.s] = { cat: first.cat, n: 0, last: null };
      if (items.length) { st.slots[d.s].n += items.length; st.slots[d.s].last = items[items.length - 1]; }
      const sl = st.slots[d.s];
      if (sl.n >= level.cats[sl.cat].k) { st.done.push(sl.cat); res.completed.push(sl.cat); st.slots[d.s] = null; }
    } else if (st.locks[d.c]) {
      st.locks[d.c] = null; res.unlocked = d.c; flipTop(st, d.c);
    } else {
      for (const id of ids) st.cols[d.c].push({ id, up: true });
    }
    if (!free) st.moves++;
    res.ok = true;
    res.win = st.done.length === level.cats.length;
    return res;
  }

  /* Joker : envoie une carte découverte (n'importe où dans une colonne ouverte, ou la défausse)
     dans sa catégorie déjà posée (ou une carte catégorie dans un emplacement libre). Gratuit. */
  function jokerTargets(level, st) {
    const out = [];
    const visit = (id, src) => {
      const c = card(level, id);
      if (c.kind === 'item') {
        const s = st.slots.findIndex(x => x && x.cat === c.cat);
        if (s >= 0) out.push({ id, src, dst: { type: 'slot', s } });
      } else if (c.kind === 'cat') {
        const s = st.slots.findIndex(x => !x);
        if (s >= 0) out.push({ id, src, dst: { type: 'slot', s } });
      }
    };
    if (st.waste.length) visit(st.waste[st.waste.length - 1], { type: 'waste' });
    st.cols.forEach((col, c) => {
      if (st.locks[c]) return;
      col.forEach((x, i) => { if (x.up) visit(x.id, { type: 'col', c, i }); });
    });
    return out;
  }
  function applyJoker(level, st, t) {
    if (t.src.type === 'waste') st.waste.pop();
    else { st.cols[t.src.c].splice(t.src.i, 1); flipTop(st, t.src.c); }
    // on pose comme un coup normal, sans coût
    const res = { ok: true, completed: [], unlocked: null, win: false };
    const c = card(level, t.id);
    if (c.kind === 'cat') st.slots[t.dst.s] = { cat: c.cat, n: 0, last: null };
    else {
      const sl = st.slots[t.dst.s]; sl.n++; sl.last = t.id;
      if (sl.n >= level.cats[sl.cat].k) { st.done.push(sl.cat); res.completed.push(sl.cat); st.slots[t.dst.s] = null; }
    }
    res.win = st.done.length === level.cats.length;
    return res;
  }

  // ---------- Coups légaux (pour solveur, indice, détection de blocage) ----------
  function legalMoves(level, st) {
    const moves = [];
    const T = st.cols.length;
    const sources = [];
    if (st.waste.length) sources.push({ type: 'waste' });
    for (let c = 0; c < T; c++) {
      if (st.locks[c]) continue;
      const col = st.cols[c];
      for (let i = col.length - 1; i >= 0; i--) {
        if (!col[i].up) break;
        if (runFrom(level, st, { type: 'col', c, i })) sources.push({ type: 'col', c, i });
        else break;
      }
    }
    for (const src of sources) {
      const ids = runFrom(level, st, src);
      for (let s = 0; s < st.slots.length; s++) {
        const dst = { type: 'slot', s };
        if (canDrop(level, st, ids, dst)) moves.push({ type: 'move', src, dst, ids });
        if (!st.slots[s]) break; // un seul emplacement vide suffit (ils sont équivalents)
      }
      let emptyDone = false;
      for (let c = 0; c < T; c++) {
        if (src.type === 'col' && src.c === c) continue;
        const dst = { type: 'col', c };
        const isEmpty = !st.locks[c] && st.cols[c].length === 0;
        if (isEmpty && emptyDone) continue;
        if (canDrop(level, st, ids, dst)) { moves.push({ type: 'move', src, dst, ids }); if (isEmpty) emptyDone = true; }
      }
    }
    if (st.stock.length || st.waste.length) moves.push({ type: 'draw' });
    return moves;
  }

  function scoreMove(level, st, m, r) {
    if (m.type === 'draw') return 4 + r() * 6;
    const first = card(level, m.ids[0]);
    const reveals = m.src.type === 'col' && m.src.i > 0 && !st.cols[m.src.c][m.src.i - 1].up;
    const empties = m.src.type === 'col' && m.src.i === 0;
    let s = 0;
    if (m.dst.type === 'slot') {
      if (st.slots[m.dst.s]) s = 100;
      else {
        // poser une catégorie : mieux si ses cartes sont accessibles, pénalisé si elles sont enterrées
        let vis = 0, hid = 0, stk = 0;
        const cat = first.cat;
        const isMine = (id) => { const c = card(level, id); return c.kind === 'item' && c.cat === cat; };
        st.cols.forEach((col, c) => col.forEach(x => { if (isMine(x.id)) { if (x.up && !st.locks[c]) vis++; else hid++; } }));
        for (const id of st.stock) if (isMine(id)) stk++;
        for (const id of st.waste) if (isMine(id)) stk++;
        const free = st.slots.filter(x => !x).length;
        s = 40 + vis * 10 + stk * 4 - hid * 7 + (m.ids.length - 1) * 12;
        if (free === 1) s -= 25; // garder un emplacement libre si possible
      }
    } else if (st.locks[m.dst.c]) s = 95;
    else {
      const destEmpty = st.cols[m.dst.c].length === 0;
      if (destEmpty) {
        if (m.src.type === 'col' && !reveals) return -1; // déplacement inutile
        s = reveals ? 35 : 12;
        if (first.kind === 'key') s = 8;
      } else {
        if (m.src.type === 'col' && !reveals && !empties) return -1;
        s = m.src.type === 'waste' ? 22 : 30;
      }
    }
    if (reveals) s += 25;
    if (empties) s += 10;
    return s + r() * 20;
  }

  /* Solveur glouton randomisé, depuis un état donné : renvoie {n, first} ou null. */
  function greedyFrom(level, st0, r, maxSteps = 900) {
    const st = clone(st0);
    const start = st.moves;
    let sinceProgress = 0, first = null;
    const path = [];
    for (let step = 0; step < maxSteps; step++) {
      const moves = legalMoves(level, st);
      let best = null, bs = -1;
      for (const m of moves) {
        const sc = scoreMove(level, st, m, r);
        if (sc > bs) { bs = sc; best = m; }
      }
      if (!best) return null;
      if (!first) first = best;
      path.push(best);
      const res = apply(level, st, best);
      if (!res.ok) return null;
      if (res.win) return { n: st.moves - start, first, path };
      if (best.type === 'draw') { if (++sinceProgress > (st.stock.length + st.waste.length) * 2 + 4) return null; }
      else sinceProgress = 0;
    }
    return null;
  }
  // ---------- Recherche en faisceau (solveur fort) ----------
  function stateKey(st) {
    let k = '';
    for (const col of st.cols) { for (const x of col) k += (x.up ? 'u' : 'd') + x.id + ','; k += '|'; }
    k += st.locks.join(',') + '|' + st.stock.join(',') + '|' + st.waste.join(',') + '|';
    for (const sl of st.slots) k += sl ? sl.cat + ':' + sl.n + ',' : '-,';
    return k;
  }
  function evaluate(level, st) {
    let placed = 0, down = 0;
    for (const sl of st.slots) if (sl) placed += sl.n;
    for (const c of st.done) placed += level.cats[c].k + 1;
    for (const col of st.cols) for (const x of col) if (!x.up) down++;
    const locks = st.locks.filter(Boolean).length;
    const free = st.slots.filter(x => !x).length;
    // catégories posées dont les cartes sont accessibles (visibles ou dans la pioche)
    let access = 0;
    for (const sl of st.slots) if (sl) {
      for (const col of st.cols) for (const x of col) { const c = level.cards[x.id]; if (c.kind === 'item' && c.cat === sl.cat) access += x.up ? 2 : -1; }
      for (const id of st.stock) { const c = level.cards[id]; if (c.kind === 'item' && c.cat === sl.cat) access += 1; }
    }
    return placed * 12 + st.done.length * 20 - down * 5 - locks * 12 + free * 4 + access * 2;
  }
  function beamFrom(level, st0, width = 60, maxDepth = 500) {
    let frontier = [{ st: st0, parent: null, move: null }];
    const seen = new Set([stateKey(st0)]);
    for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
      const next = [];
      for (const node of frontier) {
        for (const m of legalMoves(level, node.st)) {
          if (m.type === 'move' && scoreMove(level, node.st, m, () => 0) < 0) continue;
          const st = clone(node.st);
          const res = apply(level, st, m);
          if (!res.ok) continue;
          const child = { st, parent: node, move: m };
          if (res.win) {
            const path = [];
            for (let n = child; n.parent; n = n.parent) path.push(n.move);
            path.reverse();
            return { n: st.moves - st0.moves, first: path[0], path };
          }
          const k = stateKey(st);
          if (seen.has(k)) continue;
          seen.add(k);
          child.h = evaluate(level, st);
          next.push(child);
        }
      }
      next.sort((a, b) => b.h - a.h);
      frontier = next.slice(0, width);
    }
    return null;
  }

  const greedySolve = (level, r) => { const x = greedyFrom(level, newState(level), r); return x ? x.n : -1; };

  /* Cherche la solution la plus courte possible : plusieurs largeurs de faisceau + essais gloutons.
     Plus la solution de référence est courte, plus la limite de coups est réellement serrée. */
  function solveFull(level, seed, attempts = 40) {
    const r = rng(seed ^ 0x9e3779b9);
    const st0 = newState(level);
    let best = beamFrom(level, st0, 50);
    if (!best) return null;
    for (const w of [120, 200]) {
      const x = beamFrom(level, st0, w, best.n);
      if (x && x.n < best.n) best = x;
    }
    for (let a = 0; a < attempts; a++) {
      const x = greedyFrom(level, st0, r);
      if (x && x.n < best.n) best = x;
    }
    return best;
  }
  const solve = (level, seed, attempts) => { const b = solveFull(level, seed, attempts); return b ? b.n : -1; };

  /* Génère un niveau jouable. recent = indices de catégories des 75 dernières parties. */
  function generate(CATS, seed, recent = []) {
    const r = rng(seed);
    let diff = weighted(r, DIFF_WEIGHTS);
    const S = randInt(r, 3, 6);
    let relax = 0;
    for (let tries = 0; tries < 60; tries++) {
      if (tries > 0 && tries % 15 === 0) relax++; // donnes trop bloquées : une catégorie de moins
      const P = DIFF[diff];
      const C = Math.max(S, Math.min(MAX_CATS, S + weighted(r, P.extra) - relax));
      const catIdx = chooseCategories(r, CATS, C, recent);
      const deal = buildDeal(r, CATS, diff, S, catIdx);
      const sol = solveFull(deal, seed + tries * 7919);
      if (sol) {
        const best = sol.n;
        deal.seed = seed; deal.diff = diff; deal.solution = best;
        deal.path = sol.path.map(m => m.type === 'draw' ? { type: 'draw' } : { type: 'move', src: m.src, dst: m.dst });
        deal.budget = Math.ceil(best * P.factor) + P.slack;
        return deal;
      }
    }
    throw new Error('Génération impossible');
  }

  /* Indice : plus courte solution trouvée depuis l'état actuel (liste de coups), ou null. */
  function plan(level, st, attempts = 30) {
    const r = rng((st.moves + 1) * 2654435761);
    let best = null;
    for (let a = 0; a < attempts; a++) {
      const x = greedyFrom(level, st, r);
      if (x && (!best || x.n < best.n)) best = x;
    }
    if (!best) best = beamFrom(level, st);
    return best ? best.path : null;
  }
  function hint(level, st, attempts = 30) {
    const p = plan(level, st, attempts);
    if (p) return p[0];
    const moves = legalMoves(level, st);
    let m = null, bs = -Infinity;
    for (const mv of moves) { const sc = scoreMove(level, st, mv, () => 0.5); if (sc > bs) { bs = sc; m = mv; } }
    return m;
  }
  /* Le niveau peut-il encore être gagné (estimation) ? */
  function winnable(level, st, attempts = 20) {
    const r = rng(st.moves * 7 + 3);
    for (let a = 0; a < attempts; a++) if (greedyFrom(level, st, r)) return true;
    return false;
  }

  /* 3 étoiles : aussi bien ou mieux que le solveur ; 2 : dans la première moitié de la marge. */
  function stars(level, st, used) {
    const sol = level.solution || level.budget;
    const margin = Math.max(1, level.budget - sol);
    let s = st.moves <= sol ? 3 : st.moves <= sol + margin / 2 ? 2 : 1;
    s -= used;
    return Math.max(1, s);
  }

  return { rng, generate, newState, clone, apply, runFrom, canDrop, legalMoves, jokerTargets, applyJoker, hint, plan, winnable, stars, solve, HISTORY_GAMES, KEY_COLORS };
})();
if (typeof module !== 'undefined') module.exports = Engine;
