const E = require('../www/engine.js');
const L = { S: 2, T: 3, cats: [{ name: 'A', type: 'w', k: 2 }, { name: 'B', type: 'w', k: 2 }],
  cards: [{ id: 0, kind: 'cat', cat: 0 }, { id: 1, kind: 'item', cat: 0, label: 'a1' }, { id: 2, kind: 'item', cat: 0, label: 'a2' }, { id: 3, kind: 'cat', cat: 1 }, { id: 4, kind: 'item', cat: 1, label: 'b1' }, { id: 5, kind: 'item', cat: 1, label: 'b2' }],
  cols: [[1], [0], [4]], locks: [null, null, null], stock: [2, 3, 5] };
const ok = (c, m) => { if (!c) { console.log('ÉCHEC', m); process.exitCode = 1; } else console.log('ok  ', m); };
let st = E.newState(L);
ok(E.apply(L, E.clone(st), { type: 'move', src: { type: 'col', c: 1, i: 0 }, dst: { type: 'col', c: 0 } }).ok, 'catégorie A posée sur un mot A');
ok(!E.apply(L, E.clone(st), { type: 'move', src: { type: 'col', c: 1, i: 0 }, dst: { type: 'col', c: 2 } }).ok, 'catégorie A refusée sur un mot B');
ok(!E.apply(L, E.clone(st), { type: 'move', src: { type: 'col', c: 0, i: 0 }, dst: { type: 'col', c: 1 } }).ok, 'mot refusé sur une carte catégorie');
E.apply(L, st, { type: 'move', src: { type: 'col', c: 1, i: 0 }, dst: { type: 'col', c: 0 } });
ok(E.runFrom(L, st, { type: 'col', c: 0, i: 0 }).length === 2, 'pile mot + catégorie au sommet déplaçable');
const r = E.apply(L, st, { type: 'move', src: { type: 'col', c: 0, i: 0 }, dst: { type: 'slot', s: 0 } });
ok(r.ok && st.slots[0] && st.slots[0].n === 1, 'pile posée dans un emplacement : 1/2');
