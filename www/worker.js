/* Génère les niveaux en arrière-plan pour ne pas figer l'écran. */
importScripts('data.js', 'engine.js');
let CATS = CATEGORIES;
onmessage = (e) => {
  const m = e.data;
  if (m.type === 'cats') { CATS = m.cats; return; }
  if (m.type === 'gen') {
    try { postMessage({ type: 'level', n: m.n, level: Engine.generate(CATS, m.seed, m.recent) }); }
    catch (err) { postMessage({ type: 'error', n: m.n, error: String(err) }); }
  }
};
