import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../poker/motore.js';

// tavolo con n giocatori e la prima mano già data
function tavolo(fiches) {
  const T = P.creaTavolo({ durata: 0, ricarica: 'sempre' }); fiches.forEach((f, i) => P.siede(T, 'p' + i, 'G' + i));
  P.inizia(T, 0); fiches.forEach((f, i) => { T.conti['p' + i].fiches = f });
  P.passo(T, 0); P.passo(T, 1e9); return T;
}
const chi = T => T.posti[T.turno]?.pid;
const fai = (T, a, n) => { const pid = chi(T); return P.azione(T, pid, { a, n, k: T.giro }, 2e9) };
const puo = T => P.vista(T, chi(T), 2e9).puo;

test('a due: il bottone mette il piccolo buio, parla primo prima del flop e ultimo dopo', () => {
  const T = tavolo([1000, 1000]);
  assert.equal(T.sb, T.bottone); assert.equal(T.turno, T.bottone);
  assert.equal(T.posti[T.sb].puntata, 10); assert.equal(T.posti[T.bb].puntata, 20);
  assert.ok(fai(T, 'vedi'));
  assert.equal(T.turno, T.bb, 'il grande buio ha la sua scelta');
  assert.ok(puo(T).check && puo(T).rilancia);
  assert.ok(fai(T, 'check'));
  assert.equal(T.tavola.length, 3); assert.equal(T.turno, T.bb, 'dopo il flop parla per primo il grande buio');
});

test('a tre: parla primo chi siede dopo il grande buio, il bottone gira', () => {
  const T = tavolo([1000, 1000, 1000]), b = T.bottone;
  assert.equal(T.sb, (b + 1) % 3); assert.equal(T.bb, (b + 2) % 3); assert.equal(T.turno, b);
  fai(T, 'vedi'); fai(T, 'vedi'); assert.equal(T.turno, T.bb); fai(T, 'check');
  assert.equal(T.tavola.length, 3); assert.equal(T.turno, T.sb, 'dopo il flop parla il primo dopo il bottone');
  for (let k = 0; k < 9; k++) fai(T, 'check');
  assert.equal(T.fase, 'esito'); assert.equal(T.tavola.length, 5);
  P.passo(T, 3e9); assert.equal(T.bottone, (b + 1) % 3, 'il bottone passa al giocatore dopo');
});

test('rilancio minimo e all-in corto che non riapre il giro', () => {
  const T = tavolo([1000, 1000, 135]);
  // bottone = p0 parla primo, p1 piccolo buio, p2 grande buio con 135
  assert.equal(puo(T).rilancia.min, 40);
  assert.ok(!fai(T, 'rilancia', 30), 'sotto il minimo');
  assert.ok(fai(T, 'rilancia', 100)); // rilancio di 80
  assert.equal(puo(T).rilancia.min, 180, 'il prossimo rilancio è almeno di 80');
  assert.ok(fai(T, 'vedi'));          // p1 vede 100
  assert.ok(fai(T, 'rilancia', 135)); // p2 all-in a 135: solo 35 in più
  assert.equal(chi(T), 'p0');
  assert.equal(puo(T).vedi, 35); assert.equal(puo(T).rilancia, null, 'l\'all-in corto non riapre i rilanci');
  assert.ok(!fai(T, 'rilancia', 300));
  fai(T, 'vedi'); assert.equal(puo(T).rilancia, null); fai(T, 'vedi');
  assert.equal(T.strada, 1);
});

test('piatto diviso a metà con punti uguali', () => {
  const T = tavolo([1000, 1000, 1000]), b = T.bottone;
  fai(T, 'vedi'); fai(T, 'lascia');                 // bottone vede, piccolo buio lascia: piatto 50
  fai(T, 'check');
  T.mazzo = ['5s', '2c', '3h', '9h', '8d', 'Jc', 'Qd', 'Kh'].reverse(); // flop 2c 3h 9h, turn Jc, river Kh
  T.posti[b].carte = ['Ah', '4d']; T.posti[T.bb].carte = ['Ad', '4c'];
  // la tavola esce dal mazzo truccato: brucia, flop, brucia, turn, brucia, river
  T.tavola = []; T.strada = 0;
  for (let k = 0; k < 8; k++) if (T.fase === 'gioco') fai(T, 'check');
  assert.equal(T.fase, 'esito');
  const v = T.esito.vinto; assert.equal(v[b] + v[T.bb], 50);
  assert.equal(v[T.bb], 25); assert.equal(v[b], 25);
});

test('vince chi resta da solo: le sue carte restano coperte per gli altri', () => {
  const T = tavolo([1000, 1000, 1000]), b = T.bottone;
  fai(T, 'rilancia', 60); fai(T, 'lascia'); fai(T, 'lascia');
  assert.equal(T.fase, 'esito'); assert.equal(T.esito.vinto[b], 50, 'raccoglie i bui più i suoi 20 pareggiati; gli altri 40 tornano indietro');
  assert.equal(T.conti['p' + b].fiches, 1030);
  assert.deepEqual(P.vista(T, 'p' + T.sb, 3e9).posti[b].carte, [null, null]);
});

test('tempo scaduto: check se si può, altrimenti lascia', () => {
  const T = tavolo([1000, 1000]);
  P.passo(T, T.scade); assert.equal(T.posti[T.sb].stato, 'passa');
  const U = tavolo([1000, 1000]); fai(U, 'vedi'); P.passo(U, U.scade);
  assert.equal(U.posti[U.bb].stato, 'attivo'); assert.equal(U.tavola.length, 3);
});

test('gli altri non vedono mai le mie carte prima dello showdown, né il mazzo', () => {
  const T = tavolo([1000, 1000, 1000]);
  const v = P.vista(T, 'p0', 2e9);
  assert.ok(!('mazzo' in v));
  v.posti.forEach((p, i) => i !== v.io && assert.deepEqual(p.carte, [null, null]));
  assert.equal(v.posti[v.io].carte.filter(Boolean).length, 2);
});

test('tra una mano e l\'altra: 3 secondi se lasciano tutti, 5 se si guardano le carte', () => {
  const T = tavolo([1000, 1000]), t = 5e8;
  P.azione(T, T.posti[T.turno].pid, { a: 'lascia', k: T.giro }, t);
  assert.equal(T.fase, 'esito'); assert.equal(T.scade, t + 3000);
  assert.equal(P.passo(T, t + 2999), false); assert.ok(P.passo(T, t + 3000)); assert.equal(T.fase, 'gioco');
  const U = tavolo([1000, 1000]); let q = t;
  for (let i = 0; i < 60 && U.fase !== 'esito'; i++) {
    const p = U.posti[U.turno]; q += 10;
    if (!P.azione(U, p.pid, { a: 'check', k: U.giro }, q)) P.azione(U, p.pid, { a: 'vedi', k: U.giro }, q);
  }
  assert.equal(U.fase, 'esito'); assert.equal(U.tavola.length, 5); assert.equal(U.scade, q + 5000);
});
