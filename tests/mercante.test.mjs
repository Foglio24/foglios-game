import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../mercante/motore.js';

const soldi = T => Object.values(T.conti).reduce((s, c) => s + c.soldi, 0) + T.piatto;
const tavolo = (n, imp) => { const T = M.creaTavolo(imp); for (let i = 0; i < n; i++) M.siede(T, 'p' + i, 'G' + i, 0); return T };
// gioca da solo: ognuno offre, lascia o vende a caso; a ogni passo controlla che non spariscano né soldi né carte
function gioca(T, t = 1000, fino = () => false) {
  assert.ok(M.inizia(T, t)); const tot = soldi(T);
  for (let g = 0; g < 20000 && T.fase === 'gioco' && !fino(T); g++) {
    t += 250;
    for (const p of T.posti) {
      const v = M.vista(T, p.pid, t), x = Math.random();
      if (v.puo.offri && x < .15) assert.ok(M.azione(T, p.pid, { a: 'offri', n: v.asta.minimo, k: v.k }, t));
      else if (v.puo.offri && x < .25) assert.ok(M.azione(T, p.pid, { a: 'lascia', k: v.k }, t));
      else if (v.puo.vendi && x < .03) assert.ok(M.azione(T, p.pid, { a: 'vendi', c: v.mie[0], x: 2 }, t));
    }
    M.passo(T, t);
    assert.equal(soldi(T), tot, T.passo);
    assert.ok(Object.values(T.conti).every(c => c.soldi >= 0));
    const inAsta = T.asta && !T.asta.da && T.passo === 'asta' ? T.asta.carte : [];
    const tutte = [...Object.values(T.mani).flat(), ...T.lotti.flatMap(l => l.carte), ...inAsta, ...T.invendute, ...T.uscite];
    assert.equal(tutte.length, 40, T.passo); assert.equal(new Set(tutte).size, 40);
  }
  return t;
}
test('mercante: partite intere da 2 a 12 giocatori, soldi e carte tornano sempre', () => {
  for (const n of [2, 3, 5, 8, 12]) for (const premi of [3, 4, 5]) {
    const T = tavolo(n, { round: 3, premi, soldi: 500, quota: 30, aste: 9 }); gioca(T);
    assert.equal(T.fase, 'fine'); assert.equal(T.round, 3); assert.equal(T.piatto, 0); assert.equal(soldi(T), n * 500);
  }
});
test('mercante: impostazioni di soldi e round', () => {
  const T = tavolo(2, { soldi: 5000, round: 7 }); assert.equal(T.imp.soldi, 5000); assert.equal(T.imp.round, 7);
  assert.ok(M.imposta(T, { round: 1, soldi: 77 })); assert.equal(T.imp.round, 1); assert.equal(T.imp.soldi, 1000);
  M.inizia(T, 1); assert.equal(M.imposta(T, { round: 5 }), false); assert.equal(T.conti.p0.soldi, 800); assert.equal(T.piatto, 400);
});
test('mercante: offerte non valide respinte', () => {
  const T = tavolo(3); M.inizia(T, 0); let t = 0; while (T.passo !== 'asta') M.passo(T, t += 250);
  const off = (p, n, k = T.k) => M.azione(T, p, { a: 'offri', n, k }, t), b = T.asta.base;
  assert.equal(off('p0', b - 1), false); assert.equal(off('p0', 99999), false); assert.equal(off('p0', b + .5), false); assert.equal(off('p0', b, T.k - 1), false); assert.equal(off('zz', b), false);
  assert.ok(off('p0', b)); assert.equal(off('p0', b + 50), false); assert.equal(off('p1', b), false); assert.ok(off('p1', b + 10));
});
test('mercante: le vincenti restano segrete fino ai premi, e così la mano degli altri', () => {
  const T = tavolo(4, { round: 1 });
  gioca(T, 1000, T => {
    for (const pid of ['p0', 'spettatore']) {
      const v = M.vista(T, pid, 0), s = JSON.stringify(v);
      assert.ok(!s.includes('vincenti') && !('mazzo' in v) && !('mani' in v));
      if (['copre', 'fiera', 'asta', 'venduta'].includes(T.passo)) assert.ok(v.premi.every(p => p.c === null && p.chi === -1));
      if (T.passo === 'asta' && T.asta.buio) assert.equal(v.asta.carte, null);
      assert.deepEqual(v.mie, T.mani[pid] || []);
    }
  });
});
test('mercante: terminare in ogni momento divide tutto il montepremi', () => {
  for (const passo of ['distribuisci', 'asta', 'copre', 'fiera', 'premi', 'conto']) {
    const T = tavolo(4, { round: 2 }); gioca(T, 1000, T => T.passo === passo);
    if (T.fase === 'gioco') M.termina(T); assert.equal(T.piatto, 0, passo); assert.equal(soldi(T), 4000, passo);
  }
});
test('mercante: chi esce e rientra ritrova soldi e carte; a tavolo vuoto la fiera aspetta', () => {
  const T = tavolo(2); M.inizia(T, 0); const m = T.mani.p1.length, s = T.conti.p1.soldi;
  M.esce(T, 'p1', 10); M.siede(T, 'p1', 'G1', 20); assert.equal(M.vista(T, 'p1', 20).mie.length, m); assert.equal(T.conti.p1.soldi, s);
  M.esce(T, 'p0', 30); M.esce(T, 'p1', 30); assert.equal(M.passo(T, 1e6), false); M.siede(T, 'p0', 'G0', 1e6); assert.equal(M.passo(T, 1e6 + 100), false); assert.ok(M.passo(T, 1e6 + 5000));
});
test('mercante: chi arriva a partita iniziata entra dal round dopo con i soldi iniziali', () => {
  const T = tavolo(2, { round: 2 }); M.inizia(T, 0); M.siede(T, 'p9', 'Nuovo', 5); assert.equal(T.posti.length, 2);
  let t = 5; while (T.round < 2) M.passo(T, t += 1000);
  assert.equal(T.posti.length, 3); assert.equal(T.conti.p9.soldi, 800); assert.ok(T.mani.p9.length);
});
