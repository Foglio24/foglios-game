import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../sette/motore.js';
import * as B from '../briscola/motore.js';
import * as C from '../scopa/motore.js';

test('sette e mezzo: valori, matta e carta coperta', () => {
  assert.equal(S.valore(['7d', '8c'], true), 7.5); assert.equal(S.valore(['4d', '3c', '9s'], true), 7.5); assert.equal(S.valore(['5d', '3c'], true), 8);
  assert.equal(S.valore(['10d'], true), 7); assert.equal(S.valore(['10d', '7c'], true), 7.5); assert.equal(S.valore(['10d', '3c', '8s'], true), 7.5);
  assert.equal(S.valore(['10d', '7c', '8c'], true), 8); assert.equal(S.valore(['10d', '3c'], false), 3.5);
  const T = S.creaTavolo(); S.siede(T, 'a', 'A'); S.siede(T, 'b', 'B'); assert.ok(S.inizia(T));
  assert.equal(S.vista(T, 'a', 0).posti[1].carte[0], null); assert.equal(S.vista(T, 'a', 0).posti[0].carte[0], T.posti[0].carte[0]);
  assert.ok(!JSON.stringify(S.vista(T, 'a', 0)).includes('mazzo'));
});
test('sette e mezzo: paga doppio con due carte, a parità vince il banco', () => {
  const mano = (carte, banco, imp = {}) => {
    const T = S.creaTavolo({ ...imp }); S.siede(T, 'a', 'A'); S.inizia(T); T.posti[0].carte = [carte[0]]; T.mazzo = [...carte.slice(1), ...[]].reverse(); T.mazzo.unshift(...banco.slice(1).reverse()); T.mazzo.push(banco[0]);
    let t = 1; S.azione(T, 'a', { a: 'punta', n: 100 }, t); S.passo(T, t);
    for (let j = 1; j < carte.length; j++) assert.ok(S.azione(T, 'a', { a: 'carta', k: T.k }, t));
    if (T.fase === 'gioco') S.azione(T, 'a', { a: 'stai', k: T.k }, t);
    for (let j = 0; j < 20 && T.fase !== 'esito'; j++) S.passo(T, t += 5000);
    return T.conti.a.fiches;
  };
  assert.equal(mano(['7c', '8c'], ['6s']), 1200); assert.equal(mano(['6c'], ['6s']), 900); assert.equal(mano(['6c'], ['6s'], { pari: 'pari' }), 1000);
  assert.equal(mano(['6c'], ['4s', '5b']), 1100); assert.equal(mano(['6c', '5c'], ['4s']), 900);
});
test('sette e mezzo: le fiches tornano sempre, anche chi non decide gioca', () => {
  const T = S.creaTavolo(); for (const p of 'abcdefg') S.siede(T, p, p); S.inizia(T); let t = 0, mani = 0;
  for (let j = 0; j < 4000; j++) {
    t += 700; if (T.fase === 'puntate') S.azione(T, 'a', { a: 'punta', n: 50 }, t);
    if (T.fase === 'gioco' && T.turno >= 0) S.azione(T, T.posti[T.turno].pid, { a: j % 3 ? 'carta' : 'stai', k: T.k }, t);
    for (const p of 'abcdefg') S.azione(T, p, { a: 'ricarica' }, t);
    if (S.passo(T, t) && T.fase === 'esito') { mani++; for (const p of T.posti) { assert.ok(p.esito); assert.ok(T.conti[p.pid].fiches >= 0) } }
  }
  assert.ok(mani > 40);
});

test('briscola: chi prende', () => {
  const w = (carte, br) => B.prende(carte.split(' ').map((c, i) => ({ i, c })), br).i;
  assert.equal(w('4c 1c', 'd'), 1); assert.equal(w('3c 10c', 'd'), 0); assert.equal(w('1c 2d', 'd'), 1); assert.equal(w('5c 1s 7c', 'd'), 2); assert.equal(w('2d 1c 4d', 'd'), 2);
});
for (const n of [2, 3, 4]) test(`briscola in ${n} con la CPU: 120 punti a smazzata, la partita finisce`, () => {
  const T = B.creaTavolo({ giocatori: n, vittorie: 3 }); B.siede(T, 'a', 'Anna'); assert.ok(B.inizia(T, 0)); let t = 0, conte = 0;
  for (let j = 0; j < 9000 && T.fase === 'gioco'; j++) {
    const tutte = [...T.mazzo, ...T.tavola.map(x => x.c), ...T.posti.flatMap(p => [...p.mano, ...p.prese])]; assert.equal(new Set(tutte).size, n === 3 ? 39 : 40);
    if (T.passo === 'gioca') { const i = T.turno, v = B.vista(T, 'a', t); assert.ok(!v.posti.some(p => p.mano || p.carte)); assert.equal(B.azione(T, 'a', { a: 'gioca', c: T.posti[i].mano[0], k: T.k - 1 }, t), false); if (T.posti[i].pid === 'a') { assert.ok(B.azione(T, 'a', { a: 'gioca', c: v.carte[0], k: v.k }, t)); continue } }
    if (T.passo === 'conta') { conte++; assert.equal(T.conta.punti.reduce((a, b) => a + b), 120); assert.ok(B.azione(T, 'a', { a: 'avanti' }, t)); continue }
    t = Math.max(t, T.scade); B.passo(T, t);
  }
  assert.equal(T.fase, 'fine'); assert.ok(conte >= 3); assert.equal(T.vinte[T.vincitori[0]], 3);
  B.ricomincia(T); assert.deepEqual(T.posti.map(p => p.pid), ['a']);
});
test('carte: chi arriva prende il posto della CPU, chi esce lascia giocare la CPU', () => {
  const T = B.creaTavolo({ giocatori: 4 }); B.siede(T, 'a', 'Anna'); B.inizia(T, 0); B.siede(T, 'b', 'Bea', 0);
  assert.equal(T.posti.filter(p => p.cpu).length, 2); assert.ok(B.vista(T, 'b', 0).carte.length === 3);
  B.esce(T, 'b', 0); const i = T.posti.findIndex(p => p.pid === 'b'); assert.ok(T.posti[i].via);
  for (let t = 0, j = 0; j < 200 && T.posti[i].prese.length + T.posti[i].mano.length >= 3 && T.passo !== 'conta'; j++) { t = T.scade; B.passo(T, t) }
  const Q = C.creaTavolo({ giocatori: 4 }); 'abcd'.split('').forEach(p => C.siede(Q, p, p)); C.imposta(Q, { giocatori: 2 }); assert.equal(Q.posti.length, 2); assert.deepEqual(Q.coda, ['c', 'd']);
});

test('scopa: prese possibili', () => {
  const f = (t, c) => C.prese(t.split(' '), c).map(x => x.join('+'));
  assert.deepEqual(f('7c 3d 4s', '7d'), ['7c']); assert.deepEqual(f('3d 4s 2c 5b', '7d'), ['3d+4s', '2c+5b']); assert.deepEqual(f('9c 8d', '7d'), []); assert.deepEqual(f('5c 5d', '5s'), ['5c', '5d']);
});
test('scopa: conta dei punti e primiera', () => {
  assert.equal(C.primiera(['7d', '7c', '7s', '7b']), 84); assert.equal(C.primiera(['7d', '7c', '7s']), 0); assert.equal(C.primiera(['7d', '6d', '1c', '10s', '5b']), 21 + 16 + 10 + 15);
  const r = C.contaPunti([['7d', '1d', '2c', '3s', '4b'], ['5c', '6s', '2d']], [1, 0]); assert.deepEqual(r.punti, [5, 0]); // carte, denari, settebello, primiera e una scopa
  assert.equal(C.contaPunti([['7d', '1c'], ['1d', '2c']], [0, 0]).vince.denari, -1);
});
for (const n of [2, 3, 4]) test(`scopa in ${n} con la CPU: 40 carte sempre, la partita finisce`, () => {
  const T = C.creaTavolo({ giocatori: n, punti: 11 }); C.siede(T, 'a', 'Anna'); assert.ok(C.inizia(T, 0)); let t = 0;
  for (let j = 0; j < 20000 && T.fase === 'gioco'; j++) {
    const tutte = [...T.mazzo, ...T.tavola, ...(T.mossa ? [T.mossa.c] : []), ...T.posti.flatMap(p => [...p.mano, ...p.prese])]; assert.equal(tutte.length, 40); assert.equal(new Set(tutte).size, 40);
    if (T.passo === 'gioca' && T.posti[T.turno].pid === 'a') {
      const v = C.vista(T, 'a', t), c = v.carte[0], op = C.prese(v.tavola, c);
      if (op.length > 1) assert.equal(C.azione(T, 'a', { a: 'gioca', c, k: v.k }, t), false, 'bisogna scegliere la presa');
      assert.ok(C.azione(T, 'a', { a: 'gioca', c, k: v.k, presa: op[0] || [] }, t)); continue;
    }
    t = Math.max(t, T.scade); C.passo(T, t);
  }
  assert.equal(T.fase, 'fine'); assert.ok(T.tot[T.vincitori[0]] >= 11);
});

test('in sala il tavolo si allarga da solo fino a quattro', () => {
  for (const G of [B, C]) {
    const T = G.creaTavolo({ giocatori: 2 }); 'abcde'.split('').forEach(p => G.siede(T, p, p));
    assert.equal(T.imp.giocatori, 4); assert.equal(T.posti.length, 4); assert.deepEqual(T.coda, ['e']);
    G.imposta(T, { giocatori: 2 }); G.siede(T, 'c', 'c'); assert.equal(T.imp.giocatori, 2); // chi è già in coda non cambia la scelta fatta
  }
});
