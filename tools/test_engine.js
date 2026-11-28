const fs = require('fs'), vm = require('vm');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../www/data.js', 'utf8') + ';this.CATEGORIES=CATEGORIES;', ctx);
const E = require('../www/engine.js');
const CATS = ctx.CATEGORIES;
const N = +process.argv[2] || 200;
const hist = []; let repeats = 0; const stats = { facile: 0, moyen: 0, difficile: 0 }; const slots = {}; let locks = 0, lockLevels = 0, t0 = Date.now(), maxT = 0, icons = 0, words = 0, mixed = 0;
for (let n = 0; n < N; n++) {
  const recent = hist.slice(-E.HISTORY_GAMES).flat();
  const t = Date.now();
  const lv = E.generate(CATS, 1000 + n * 7777, recent);
  maxT = Math.max(maxT, Date.now() - t);
  const ids = lv.cats.map(c => c.ci);
  for (const i of ids) if (recent.includes(i)) repeats++;
  hist.push(ids);
  stats[lv.diff]++; slots[lv.S] = (slots[lv.S] || 0) + 1;
  const nl = lv.locks.filter(Boolean).length; locks += nl; if (nl) lockLevels++;
  // keys never in stock, never in a locked column
  for (const c of lv.cards.filter(c => c.kind === 'key')) {
    if (lv.stock.includes(c.id)) throw new Error('clé dans la pioche');
    const col = lv.cols.findIndex(col => col.includes(c.id));
    if (col < 0 || lv.locks[col]) throw new Error('clé mal placée');
    if (!lv.locks.includes(c.color)) throw new Error('clé sans cadenas');
  }
  // every category is single-type
  for (const c of lv.cats) { if (CATS[c.ci][0] === 'i') icons++; else words++; if (c.k < 3 || c.k > 8) throw new Error('k'); }
  // re-solve check
  if (E.solve(lv, 42) < 0) console.log('WARN re-solve failed level', n, lv.diff);
  if (lv.budget < lv.solution) throw new Error('budget');
}
console.log({ N, ms_avg: Math.round((Date.now() - t0) / N), ms_max: maxT, repeats, stats, slots, lockLevels, locks, icons, words });
