import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../poker/motore.js';

const r = s => P.migliore(s.split(' '));
test('valore delle mani', () => {
  assert.equal(P.nome(r('As Ks Qs Js 10s 2d 3c')), 'Scala reale');
  assert.equal(P.nome(r('Ah 2d 3c 4s 5h 9d Kc')), 'Scala');
  assert.ok(P.confronta(r('6h 2d 3c 4s 5h 9d Kc'), r('Ah 2d 3c 4s 5h 9d Kc')) > 0); // 6 alta batte la scala all'asso
  assert.equal(P.nome(r('Kh Kd Ks 4s 4h 9d 2c')), 'Full');
  assert.equal(P.nome(r('2h 7h 9h Jh Kh Kd Ks')), 'Colore');
  assert.ok(P.confronta(r('Ah Ad 9c 8s 4h 3d 2c'), r('Ah Ad 9c 8s 5h 3d 2c')) < 0); // decide il quinto kicker
  assert.equal(P.confronta(r('Ah Kd 9c 8s 4h 2d 2c'), r('As Kc 9d 8h 4c 2s 2h')), 0);
});

function tavolo(fiches) {
  const T = P.creaTavolo({ durata: 0, ricarica: 'sempre' }); fiches.forEach((f, i) => P.siede(T, 'p' + i, 'G' + i));
  P.inizia(T, 0); fiches.forEach((f, i) => { T.conti['p' + i].fiches = f });
  P.passo(T, 0); P.passo(T, 1e9); return T;
}
const totale = T => Object.values(T.conti).reduce((s, c) => s + c.fiches, 0) + T.posti.reduce((s, p) => s + p.inv, 0) * (T.fase === 'gioco');

test('piatti separati con tre all-in', () => {
  const T = tavolo([100, 300, 500]);
  // carte truccate: G0 ha il punto migliore, poi G1, poi G2
  T.posti[0].carte = ['Ah', 'Ad']; T.posti[1].carte = ['Kh', 'Kd']; T.posti[2].carte = ['Qh', 'Qd']; T.mazzo = ['3c', '2s', '9s', '8c', '4d', '7h', '6s', '5c'].reverse();
  let t = 2e9;
  while (T.fase === 'gioco' && !T.corsa) { const v = P.vista(T, T.posti[T.turno].pid, t); P.azione(T, T.posti[T.turno].pid, v.puo.rilancia ? { a: 'rilancia', n: v.puo.rilancia.max, k: v.k } : { a: 'vedi', k: v.k }, t) }
  while (T.fase === 'gioco') P.passo(T, t += 1e5);
  assert.deepEqual(T.posti.map(p => T.conti[p.pid].fiches), [300, 400, 200]);
});

test('mille mani a caso: le fiches non si creano e non si perdono', () => {
  for (let g = 0; g < 1000; g++) {
    const n = 2 + g % 7, T = tavolo(Array.from({ length: n }, (_, i) => 50 + ((g * 37 + i * 101) % 400)));
    const prima = totale(T); let t = 2e9, k = 0;
    while (T.fase === 'gioco' && k++ < 500) {
      if (T.corsa || (g + k) % 11 === 0) { P.passo(T, t += 1e5); continue }
      const pid = T.posti[T.turno].pid, v = P.vista(T, pid, t), u = (g * 7 + k * 13) % 10;
      const d = u < 2 ? { a: 'lascia' } : u < 5 && v.puo.rilancia ? { a: 'rilancia', n: u === 4 ? v.puo.rilancia.max : v.puo.rilancia.min } : v.puo.check ? { a: 'check' } : { a: 'vedi' };
      assert.ok(P.azione(T, pid, { ...d, k: v.k }, t), JSON.stringify(d));
    }
    assert.equal(T.fase, 'esito');
    assert.equal(totale(T), prima);
    for (const p of T.posti) assert.ok(T.conti[p.pid].fiches >= 0);
  }
});

test('la puntata che nessuno vede torna indietro e non conta nel piatto', () => {
  const T = tavolo([1000, 1000]); const t = 2e9, k = () => T.giro, chi = () => T.posti[T.turno].pid;
  const primo = chi(); P.azione(T, primo, { a: 'rilancia', n: 1000, k: k() }, t); P.azione(T, chi(), { a: 'lascia', k: k() }, t);
  const v = P.vista(T, primo, t);
  assert.equal(v.fase, 'esito'); assert.equal(v.piatto, 40); assert.equal(v.esito.piatti[0].tot, 40);
  assert.equal(totale(T), 2000);
});
