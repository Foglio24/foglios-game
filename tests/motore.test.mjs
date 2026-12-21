import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../blackjack/motore.js';

// carte nell'ordine in cui escono: giocatore, banco, giocatore, banco, poi le pescate
function mano(uscite, mosse = [], puntata = 100) {
  const T = M.creaTavolo(); let t = 1000;
  M.siede(T, 'a', 'Anna'); assert.ok(M.inizia(T));
  T.mazzo = [...M.nuovoMazzo().slice(0, 200), ...uscite.split(' ').reverse()];
  assert.ok(M.azione(T, 'a', { a: 'punta', n: puntata }, t)); M.passo(T, t);
  for (const a of mosse) assert.ok(M.azione(T, 'a', typeof a === 'string' ? { a, k: T.giro } : a, t), `rifiutata: ${JSON.stringify(a)} in ${T.fase}`);
  for (let i = 0; i < 40 && T.fase !== 'esito'; i++) { t += 1000; if (T.fase === 'gioco') assert.fail('la mano aspetta ancora'); M.passo(T, t) }
  return { T, f: T.conti.a.fiches, e: T.posti[0].mani.map(m => m.esito).join() };
}

test('valore delle mani', () => {
  for (const [c, tot, morbido] of [['As Kh', 21, true], ['As Ah', 12, true], ['As Ah 9c', 21, true], ['As 9h 5c', 15, false], ['Ks Qh 2c', 22, false], ['10s 7h', 17, false]])
    assert.deepEqual(M.valore(c.split(' ')), { tot, morbido }, c);
});

test('il mazzo ha 312 carte, ognuna sei volte', () => {
  const n = {}; for (const c of M.nuovoMazzo()) n[c] = (n[c] || 0) + 1;
  assert.equal(Object.keys(n).length, 52); assert.ok(Object.values(n).every(x => x === 6));
});

test('pagamenti', () => {
  const casi = [
    ['As 9h Kd 8c', [], 'bj', 1150],                      // blackjack 3 a 2
    ['As Kh Kd Ac', [], 'pari', 1000],                    // blackjack contro blackjack
    ['10s Kh 10d Ac', [], 'perde', 900],                  // il banco sbircia e chiude subito
    ['10s 9h 10d 8c', ['stai'], 'vince', 1100],
    ['10s 9h 8d 9c', ['stai'], 'pari', 1000],             // 18 pari
    ['10s 9h 6d 8c Ks', ['carta'], 'sballa', 900],
    ['10s 6h 8d Ac', ['stai'], 'vince', 1100],            // il banco sta su 17 morbido
    ['6s 6h 5d 10c 10h Ks', ['raddoppia'], 'vince', 1200],
    ['8s 6h 8d 10c 3h 10s 10d Kc', ['dividi', 'carta', 'stai'], 'vince,vince', 1200],
    ['As 6h Ad 10c Kh 9s Kc', ['dividi'], 'vince,vince', 1200], // 21 dopo la divisione non è blackjack
    ['10s Ah 9d Kc', [{ a: 'assicura', si: true }], 'perde', 1000], // assicurazione 2 a 1
    ['10s Ah 9d 9c', [{ a: 'assicura', si: true }, 'stai'], 'perde', 850]
  ];
  for (const [u, m, e, f] of casi) { const r = mano(u, m); assert.equal(r.e, e, u); assert.equal(r.f, f, u) }
});

test('azioni non valide rifiutate', () => {
  const T = M.creaTavolo(); M.siede(T, 'a', 'Anna'); M.siede(T, 'b', 'Bea'); M.inizia(T);
  for (const n of [5, 15, -10, 1010, 2000, NaN, '1e9', null, undefined, 10.5]) if (n !== null) assert.equal(M.azione(T, 'a', { a: 'punta', n }, 0), false, String(n));
  assert.equal(M.azione(T, 'a', { a: 'ricarica' }, 0), false);
  assert.equal(M.azione(T, 'x', { a: 'punta', n: 10 }, 0), false);
  T.mazzo.push(...'10s 10s 5h 9c 5h 5h'.split(' '));
  M.azione(T, 'a', { a: 'punta', n: 100 }, 0); M.azione(T, 'b', { a: 'punta', n: 100 }, 0); M.passo(T, 0);
  assert.equal(M.azione(T, 'b', { a: 'carta', k: T.giro }, 0), false, 'non è il suo turno');
  const k = T.giro; assert.ok(M.azione(T, 'a', { a: 'carta', k }, 0));
  assert.equal(M.azione(T, 'a', { a: 'carta', k }, 0), false, 'doppio tocco');
  assert.equal(M.azione(T, 'a', { a: 'constructor', k: T.giro }, 0), false);
});

test('mille tavoli a caso: fiches giuste, nessun blocco, nessun segreto fuori', () => {
  const r = n => Math.floor(Math.random() * n), pids = 'abcdefghi'.split('');
  for (let g = 0; g < 1000; g++) {
    const T = M.creaTavolo(); let t = 1, fermo = 0;
    pids.slice(0, 1 + r(9)).forEach(p => M.siede(T, p, p)); M.inizia(T);
    for (let i = 0; i < 400; i++) {
      t += r(3) ? 300 : 5000;
      const p = pids[r(9)];
      if (!r(40)) M.esce(T, p, t); else if (!r(30) && T.conti[p]) M.siede(T, p, p);
      else M.azione(T, p, [{ a: 'punta', n: 10 * r(30) }, { a: 'ricarica' }, { a: 'assicura', si: !!r(2) }, ...['carta', 'stai', 'raddoppia', 'dividi', 'dividi'].map(a => ({ a, k: T.giro }))][r(8)], t);
      fermo = M.passo(T, t) ? 0 : fermo + 1;
      assert.ok(T.fase === 'puntate' || fermo < 120, 'bloccato in ' + T.fase);
      for (const c of Object.values(T.conti)) assert.ok(Number.isInteger(c.fiches) && c.fiches >= 0);
      assert.ok(T.posti.length <= M.POSTI && new Set(T.posti.map(x => x.pid)).size === T.posti.length);
      if (T.fase === 'puntate') assert.ok(T.posti.every(x => !x.mani.length));
      const v = M.vista(T, p, t);
      assert.ok(!('mazzo' in v)); if (T.banco.coperta && T.banco.carte.length) assert.equal(v.banco.carte[1], null);
      JSON.parse(JSON.stringify(v));
    }
  }
});

test('chi resta senza fiches ricarica anche mentre gli altri giocano', () => {
  const T = M.creaTavolo({}); M.siede(T, 'a', 'A'); M.siede(T, 'b', 'B'); M.inizia(T, 0);
  T.conti.a.fiches = 0;
  assert.ok(M.azione(T, 'b', { a: 'punta', n: 100 }, 0)); M.passo(T, 0); // b punta subito e si parte
  assert.notEqual(T.fase, 'puntate');
  assert.equal(M.vista(T, 'a', 0).puo.ricarica, true);
  assert.equal(M.azione(T, 'b', { a: 'ricarica' }, 0), false); // b è in mano
  assert.ok(M.azione(T, 'a', { a: 'ricarica' }, 0));
  assert.equal(T.conti.a.fiches, T.imp.fiches);
  assert.equal(M.azione(T, 'a', { a: 'ricarica' }, 0), false);
});
