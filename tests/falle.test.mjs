// Falle trovate e corrette: ogni prova ripete il caso che andava storto.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M7 from '../sette/motore.js';
import * as BJ from '../blackjack/motore.js';
import * as PK from '../poker/motore.js';
import * as I from '../impostore/motore.js';
import * as L from '../lupus/motore.js';
import * as D from '../dadi/motore.js';
import * as V from '../verita/motore.js';
const siedi = (M, n, imp, opz) => { const T = M.creaTavolo(imp, opz); for (let i = 0; i < n; i++) M.siede(T, 'p' + i, 'N' + i, 1); return T };

test('sette e mezzo: uscire e rientrare non cambia la carta né la puntata', () => {
  const T = siedi(M7, 2, {}); M7.inizia(T); const c = T.posti[0].carte[0];
  M7.azione(T, 'p0', { a: 'punta', n: 200 }, 1);
  for (let i = 0; i < 9; i++) { M7.esce(T, 'p0', 2); M7.siede(T, 'p0', 'N0', 3) }
  assert.deepEqual(T.posti[0].carte, [c]); assert.equal(T.posti[0].puntata, 200); assert.equal(T.conti.p0.fiches, 800);
  M7.riprendi(T, 10); assert.ok(!M7.passo(T, 11), 'dopo una ripresa si aspettano gli altri');
  M7.siede(T, 'p0', 'N0', 12); M7.siede(T, 'p1', 'N1', 12); assert.deepEqual(T.posti[0].carte, [c]);
  M7.passo(T, 13); M7.esce(T, 'p1', 13); assert.ok(M7.passo(T, 14)); assert.equal(T.fase, 'gioco'); assert.equal(T.posti[1].stato, '');
});
test('chi rientra nel suo turno ha il tempo per giocare', () => {
  const T = siedi(D, 3, { tempo: 40 }); D.inizia(T, 1); D.passo(T, 5000); const p = T.posti[T.turno].pid;
  D.esce(T, p, 6000); assert.ok(T.scade <= 8500); D.siede(T, p, 'x', 7000); assert.equal(T.scade, 47000);
  const P = siedi(PK, 3, {}); PK.inizia(P, 1); for (let t = 1000; P.fase !== 'gioco'; t += 1000) PK.passo(P, t);
  const q = P.posti[P.turno].pid; PK.esce(P, q, 50000); PK.siede(P, q, 'x', 51000); assert.equal(P.scade, 51000 + P.imp.tempo * 1000);
  const O = siedi(V, 3, { tipi: 'vo', tempo: 90 }); V.inizia(O, 1); const o = O.posti[O.turno].pid; V.azione(O, o, { a: 'scegli', tipo: 'obbligo' }, 1000);
  V.esce(O, o, 2000); V.siede(O, o, 'x', 4000); assert.equal(O.scade, 94000);
});
test('impostore: scoperto o durante il voto, uscire non lo salva', () => {
  for (const quando of ['voto', 'indovina']) {
    const T = siedi(I, 5, { impostori: 1, giri: 1 }); I.inizia(T, 1); const x = T.impostori[0];
    T.posti.forEach(p => I.azione(T, p.pid, { a: 'visto' }, 2));
    while (T.passo === 'indizi') I.azione(T, T.ordine[T.turno], { a: 'indizio', k: T.k }, 3);
    T.posti.forEach(p => I.azione(T, p.pid, { a: 'voto-pronto' }, 4)); assert.equal(T.passo, 'voto');
    if (quando === 'indovina') { T.posti.forEach(p => I.azione(T, p.pid, { a: 'vota', chi: T.posti.findIndex(y => y.pid === (p.pid === x ? T.posti.find(z => z.pid !== x).pid : x)) }, 5)); assert.equal(T.passo, 'indovina') }
    I.esce(T, x, 6); assert.equal(T.passo, 'esito'); assert.ok(!T.esito.annullata); assert.equal(T.conti[x].sorsi, 3);
  }
});
test('lupus: il cacciatore non vede i ruoli prima di sparare, poi sì', () => {
  const T = siedi(L, 8, { ruoli: 'tutti', svela: false }); L.inizia(T, 1); const c = T.posti.find(p => T.ruoli[p.pid] === 'cacciatore').pid;
  T.posti.forEach(p => L.azione(T, p.pid, { a: 'pronto', k: T.k }, 2)); assert.equal(T.passo, 'notte');
  for (const p of T.posti) T.scelte[p.pid] = T.ruoli[p.pid] === 'guardia' ? p.pid : c; T.scade = 3; L.passo(T, 4);
  const visti = () => L.vista(T, c, 5).posti.filter(p => p.ruolo).length;
  assert.equal(T.passo, 'alba'); assert.equal(visti(), 1); T.scade = 5; L.passo(T, 6); assert.equal(T.passo, 'cacciatore'); assert.equal(visti(), 1);
  T.scade = 7; L.passo(T, 8); assert.equal(visti(), 8);
});
test('lupus: chi è fuggito non muore una seconda volta e il veggente ha sempre qualcuno da toccare', () => {
  const T = siedi(L, 8, {}); L.inizia(T, 1); T.posti.forEach(p => L.azione(T, p.pid, { a: 'pronto', k: T.k }, 2));
  const v = T.posti.find(p => T.ruoli[p.pid] === 'villico').pid, lupi = T.vivi.filter(x => T.ruoli[x] === 'lupo'), veg = T.vivi.find(x => T.ruoli[x] === 'veggente');
  for (const x of T.vivi) T.visti[x] = 'buono'; assert.ok(L.bersagli(T, veg).length > 0);
  L.esce(T, v, 3); for (const l of lupi) T.scelte[l] = v; T.scade = 1e6; L.passo(T, 200000);
  assert.ok(!T.vivi.includes(v)); assert.ok(lupi.every(l => !T.scelte[l])); assert.equal(T.morti.length, 1);
});
test('poker: niente fiches nuove a chi arriva quando non si ricarica più, e il torneo finisce se resta uno solo', () => {
  const T = siedi(PK, 2, { ricarica: 'mai' }); PK.inizia(T, 1); let t = 1000; for (; T.fase !== 'gioco'; t += 1000) PK.passo(T, t);
  PK.siede(T, 'z', 'Zoe', t); assert.equal(T.conti.z.fiches, 0);
  PK.esce(T, 'p1', t); for (let j = 0; j < 400 && T.fase !== 'fine'; j++) PK.passo(T, t += 1000);
  assert.equal(T.fase, 'fine'); assert.equal(T.vincitore, 'p0');
});
test('poker a due: contro un grande buio all-in più corto non si perde più di quanto ha messo', () => {
  let visto = 0;
  for (let r = 0; r < 6; r++) {
    const T = siedi(PK, 2, {}); PK.inizia(T, 1); T.bottone = 1; T.conti.p0.fiches = 1995; T.conti.p1.fiches = 5; let t = 1000; for (; T.fase === 'attesa'; t += 1000) PK.passo(T, t);
    if (T.posti[T.bb].pid !== 'p1') continue; visto++; assert.equal(T.turno, -1); assert.ok(T.corsa);
    for (let j = 0; j < 60 && T.fase === 'gioco'; j++) PK.passo(T, t += 3000);
    assert.ok(T.conti.p0.fiches >= 1990); assert.equal(T.conti.p0.fiches + T.conti.p1.fiches, 2000);
  }
  assert.ok(visto);
});
test('blackjack: dopo una ripresa durante l\'assicurazione si aspettano gli altri', () => {
  const T = siedi(BJ, 2, {}); BJ.inizia(T); T.fase = 'assicurazione'; T.banco.carte = ['As', '9d']; for (const p of T.posti) { p.puntata = 100; p.mani = [{ carte: ['10s', '6d'], puntata: 100, stato: 'gioca' }] }
  BJ.riprendi(T, 1000); assert.ok(!BJ.passo(T, 1100)); assert.equal(T.fase, 'assicurazione');
});
test('obbligo o verità: niente punti con risposte malformate, e con un telefono solo il «non ho mai» aspetta', () => {
  const T = siedi(V, 2, { tipi: 'vo' }); V.inizia(T, 1); const p = T.posti[T.turno].pid; V.azione(T, p, { a: 'scegli', tipo: 'verita' }, 2);
  V.azione(T, p, { a: 'fatto', risposta: { toString: 1, valueOf: 1 } }, 3); assert.equal(T.passo, 'esito'); assert.equal(T.conti[p].punti, 1);
  const N = siedi(V, 3, { tipi: 'nhm' }, { telefono: true }); V.inizia(N, 1); assert.equal(N.passo, 'nhm'); assert.ok(!V.passo(N, 1e7)); assert.equal(N.passo, 'nhm');
});
