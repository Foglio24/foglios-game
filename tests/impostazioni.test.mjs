import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../blackjack/motore.js';
import * as P from '../poker/motore.js';

test('impostazioni: solo valori ammessi, solo nella sala', () => {
  const T = B.creaTavolo({ fiches: 123, paga: '6:5', tempo: '25' });
  assert.equal(T.imp.fiches, 1000); assert.equal(T.imp.paga, '6:5'); assert.equal(T.imp.tempo, 25);
  B.siede(T, 'a', 'A'); assert.ok(B.imposta(T, { fiches: 5000 })); assert.ok(B.inizia(T));
  assert.equal(T.conti.a.fiches, 5000); assert.equal(B.imposta(T, { fiches: 500 }), false);
});

function bj(imp, uscite, mosse = []) {
  const T = B.creaTavolo(imp); B.siede(T, 'a', 'A'); B.inizia(T); let t = 1;
  T.mazzo = [...B.nuovoMazzo().slice(0, 200), ...uscite.split(' ').reverse()];
  B.azione(T, 'a', { a: 'punta', n: 100 }, t); B.passo(T, t);
  for (const a of mosse) assert.ok(B.azione(T, 'a', { a, k: T.giro }, t));
  for (let i = 0; i < 40 && T.fase !== 'esito'; i++) B.passo(T, t += 30000);
  return T;
}
test('blackjack 6 a 5 e banco che pesca su 17 morbido', () => {
  assert.equal(bj({ paga: '6:5' }, 'As 9h Kd 8c').conti.a.fiches, 1120);
  assert.equal(bj({ s17: true }, '10s 6h 8d Ac 5c 9d').conti.a.fiches, 1100);   // si ferma su A+6
  assert.equal(bj({ s17: false }, '10s 6h 8d Ac 5c 9d').conti.a.fiches, 900); // pesca: 6+A+5 = 12, poi 9 = 21
});

test('consigli della strategia di base', () => {
  const c = (carte, su, puo = { raddoppia: true, dividi: false }) => B.consiglio({ carte: carte.split(' ') }, su, puo);
  assert.equal(c('10s 6h', '7c'), 'carta'); assert.equal(c('10s 6h', '5c'), 'stai');
  assert.equal(c('6s 5h', '10c'), 'raddoppia'); assert.equal(c('6s 5h', 'Ac'), 'carta');
  assert.equal(c('8s 8h', 'Kc', { raddoppia: true, dividi: true }), 'dividi');
  assert.equal(c('As 7h', '9c'), 'carta'); assert.equal(c('As 7h', '2c'), 'stai'); assert.equal(c('As 7h', '5c'), 'raddoppia');
  assert.equal(c('10s 2h', '4c'), 'stai'); assert.equal(c('10s 2h', '2c'), 'carta');
});

test('poker: i bui salgono col tempo, 10 volte nella durata scelta', () => {
  const imp = P.pulisciImp({ durata: 60, bui: '10-20', fiches: 1000 });
  const g = Array.from({ length: 12 }, (_, i) => P.grandeBuio(imp, i));
  assert.equal(g[0], 20);
  for (let i = 1; i < g.length; i++) assert.ok(g[i] > g[i - 1] && g[i] % 2 === 0, g.join());
  assert.ok(g[10] >= 400 && g[10] <= 700, 'all\'ultimo livello circa metà delle fiches: ' + g[10]);
  const T = P.creaTavolo({ durata: 60 }); P.siede(T, 'a', 'A'); P.siede(T, 'b', 'B'); P.inizia(T, 0);
  P.passo(T, 0); P.passo(T, 10000); assert.equal(T.grande, 20);
  T.fase = 'attesa'; T.scade = 0; P.passo(T, 7 * 60000); P.passo(T, 8 * 60000);
  assert.equal(T.grande, g[1], 'dopo 6 minuti secondo livello');
  assert.equal(P.vista(T, 'a', 8 * 60000).bui.poi, g[2]);
});

test('poker torneo: chi resta senza fiches è eliminato, l\'ultimo vince', () => {
  const T = P.creaTavolo({ durata: 0, ricarica: 'mai' }); ['a', 'b', 'c'].forEach(p => P.siede(T, p, p.toUpperCase())); P.inizia(T, 0);
  let t = 1;
  for (let k = 0; k < 2000 && T.fase !== 'fine'; k++) {
    t += 40000;
    if (T.fase === 'gioco' && !T.corsa) { const pid = T.posti[T.turno].pid, v = P.vista(T, pid, t); P.azione(T, pid, v.puo.rilancia ? { a: 'rilancia', n: v.puo.rilancia.max, k: v.k } : { a: 'vedi', k: v.k }, t) }
    P.passo(T, t);
    const somma = Object.values(T.conti).reduce((s, c) => s + c.fiches, 0) + T.posti.reduce((s, p) => s + (T.fase === 'gioco' ? p.inv : 0), 0);
    assert.equal(somma, 3000);
  }
  assert.equal(T.fase, 'fine'); assert.equal(T.conti[T.vincitore].fiches, 3000);
  const v = P.vista(T, 'a', t); assert.equal(v.classifica[0].fiches, 3000); assert.equal(v.classifica.length, 3);
  assert.equal(P.azione(T, 'a', { a: 'ricarica' }, t), false);
  assert.ok(P.ricomincia(T)); assert.equal(T.fase, 'sala');
});
