import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../verita/motore.js';

const tavolo = (imp = {}, n = 3, opz) => { const T = V.creaTavolo(imp, opz); for (let i = 0; i < n; i++) V.siede(T, 'p' + i, 'G' + i); assert.ok(V.inizia(T, 0)); return T };

test('verità fatta: un punto; obbligo passato: tre sorsi', () => {
  const T = tavolo();
  assert.equal(T.passo, 'scegli'); assert.equal(T.turno, 0);
  assert.equal(V.azione(T, 'p1', { a: 'scegli', tipo: 'verita' }, 1), false, 'non tocca a p1');
  assert.ok(V.azione(T, 'p0', { a: 'scegli', tipo: 'verita' }, 1));
  assert.equal(T.carta.tipo, 'verita'); assert.ok(!T.carta.testo.includes('{altro}'));
  assert.ok(V.azione(T, 'p0', { a: 'fatto', risposta: 'x'.repeat(500) }, 2));
  assert.equal(T.conti.p0.punti, 1); assert.equal(T.esito.risposta.length, 200);
  assert.ok(V.passo(T, 2 + V.TEMPI.esito)); assert.equal(T.turno, 1);
  V.azione(T, 'p1', { a: 'scegli', tipo: 'obbligo' }, 10); V.azione(T, 'p1', { a: 'passo' }, 11);
  assert.equal(T.conti.p1.sorsi, 3); assert.equal(T.conti.p1.punti, 0);
});

test('non ho mai: beve un sorso chi l\'ha fatto, si chiude quando rispondono tutti', () => {
  const T = tavolo();
  V.azione(T, 'p0', { a: 'scegli', tipo: 'nonhomai' }, 1); assert.equal(T.passo, 'nhm');
  V.azione(T, 'p0', { a: 'nhm', si: true }, 2); V.azione(T, 'p1', { a: 'nhm', si: false }, 2);
  assert.equal(T.passo, 'nhm');
  const v = V.vista(T, 'p0', 2); assert.equal(v.posti[1].risposto, true); assert.equal(v.mia, true);
  assert.equal(V.vista(T, 'p1', 2).posti[0].si, undefined, 'le risposte degli altri restano nascoste');
  V.azione(T, 'p2', { a: 'nhm', si: true }, 3);
  assert.equal(T.passo, 'esito'); assert.deepEqual(T.esito.si, ['p0', 'p2']);
  assert.equal(T.conti.p0.sorsi, 1); assert.equal(T.conti.p1.sorsi, 0);
});

test('tempo scaduto conta come passo; chi è uscito salta il turno senza penalità', () => {
  const T = tavolo({ tempo: 60 });
  V.azione(T, 'p0', { a: 'scegli', tipo: 'verita' }, 0);
  V.passo(T, 60001); assert.equal(T.conti.p0.sorsi, 2); assert.equal(T.esito.scaduto, true);
  V.esce(T, 'p1', 60002); V.passo(T, 60001 + V.TEMPI.esito);
  assert.equal(T.turno, 2, 'p1 era uscito: si passa a p2'); assert.equal(T.conti.p1.sorsi, 0);
  V.siede(T, 'p1', 'G1'); V.azione(T, 'p2', { a: 'scegli', tipo: 'obbligo' }, 70000); V.azione(T, 'p2', { a: 'fatto' }, 70001);
  V.esce(T, 'p0', 70002); V.passo(T, 70001 + V.TEMPI.esito); assert.equal(T.turno, 1, 'p1 è rientrato e p0 è uscito');
});

test('i giri finiscono la partita con la classifica', () => {
  const T = tavolo({ giri: 3, tipi: 'vo' }, 2); let t = 0;
  for (let k = 0; k < 50 && T.fase === 'gioco'; k++) {
    const pid = T.posti[T.turno].pid;
    if (T.passo === 'scegli') V.azione(T, pid, { a: 'scegli', tipo: k % 2 ? 'verita' : 'obbligo' }, t);
    else if (T.passo === 'carta') V.azione(T, pid, { a: pid === 'p0' ? 'fatto' : 'passo' }, t);
    else V.azione(T, pid, { a: 'avanti' }, t);
    t += 1000;
  }
  assert.equal(T.fase, 'fine'); assert.equal(T.mano, 6, '3 giri per 2 giocatori');
  const c = V.vista(T, 'p0', t).classifica;
  assert.equal(c.coraggio[0].nome, 'G0'); assert.equal(c.sorsi[0].nome, 'G1');
  assert.ok(V.ricomincia(T)); assert.equal(T.fase, 'sala');
});

test('solo non ho mai: niente scelta; telefono che gira segna tutti insieme', () => {
  const T = tavolo({ tipi: 'nhm' }, 3, { telefono: true });
  assert.equal(T.passo, 'nhm');
  assert.equal(V.azione(T, 'p0', { a: 'nhm-tutti', si: ['p1'] }, 1), false, 'solo dal telefono');
  assert.ok(V.azione(T, '*', { a: 'nhm-tutti', si: ['p1', 'p2'] }, 1));
  assert.equal(T.conti.p1.sorsi, 1); assert.equal(T.conti.p0.sorsi, 0);
  assert.ok(V.azione(T, '*', { a: 'avanti' }, 2)); assert.equal(T.turno, 1);
  const T2 = tavolo({}, 2); assert.equal(V.azione(T2, '*', { a: 'scegli', tipo: 'verita' }, 0), false, 'online non vale');
});

test('lontani: niente carte che servono nella stessa stanza', async () => {
  const C = (await import('../verita/carte.js')).default;
  const T = tavolo({ insieme: false, tipi: 'vo', tono: 'tutti' });
  for (let i = 0; i < 200; i++) {
    const tipo = i % 2 ? 'verita' : 'obbligo';
    T.passo = 'scegli'; T.turno = 0; V.azione(T, 'p0', { a: 'scegli', tipo }, 0);
    const testi = ['soft', 'festa', 'hot'].flatMap(x => C[tipo][x]).filter(c => c.v).map(c => c.t);
    assert.ok(!testi.includes(T.carta.testo));
  }
});

test('telefono solo: una partita ripresa riparte da dov\'era, con il tempo intero', () => {
  const T = tavolo({ tempo: 60 }, 2, { telefono: true });
  V.azione(T, '*', { a: 'scegli', tipo: 'verita' }, 1);
  const R = V.riprendi(JSON.parse(JSON.stringify(T)), 1e6);
  assert.equal(R.passo, 'carta'); assert.equal(R.posti.length, 2); assert.equal(R.scade, 1e6 + 60000);
  assert.equal(V.passo(R, 1e6 + 5000), false, 'nessuna penalità per la ricarica');
});
