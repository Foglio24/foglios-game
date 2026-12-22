import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../impostore/motore.js';
import * as L from '../lupus/motore.js';
import * as D from '../dadi/motore.js';
const siedi = (M, n, imp) => { const T = M.creaTavolo(imp); for (let i = 0; i < n; i++) M.siede(T, 'p' + i, 'N' + i); return T };

test('impostore: parole senza doppioni e abbastanza', () => {
  const tutte = Object.values(I.PAROLE).flatMap(x => x[1]); assert.ok(tutte.length > 600, String(tutte.length)); assert.ok(tutte.every(p => p && p.length < 26));
  for (const [k, [, l]] of Object.entries(I.PAROLE)) assert.equal(new Set(l).size, l.length, k);
});
test('impostore: la parola non arriva mai a chi non la deve sapere', () => {
  for (const n of [3, 5, 8, 12]) for (let r = 0; r < 15; r++) {
    const T = siedi(I, n, { impostori: 2, manche: 3, scritti: r % 2 === 0 }); assert.ok(I.inizia(T, 0)); let t = 0;
    for (let j = 0; j < 900 && T.fase === 'gioco'; j++) {
      assert.equal(T.impostori.length, n >= 5 ? 2 : 1);
      for (const p of T.posti) {
        const v = I.vista(T, p.pid, t), io = T.impostori.includes(p.pid);
        if (T.passo === 'esito') break;
        assert.equal(v.ruolo.impostore, io); if (io && T.passo !== 'indovina') assert.ok(!JSON.stringify({ ...v, posti: 0, indizi: 0 }).includes(`"${T.parola}"`));
        assert.ok(!('impostori' in v)); assert.equal(v.esito, null);
      }
      const a = T.passo; t += 1000;
      if (a === 'parola') T.posti.forEach(p => I.azione(T, p.pid, { a: 'visto' }, t));
      else if (a === 'indizi') assert.ok(I.azione(T, T.ordine[T.turno], { a: 'indizio', testo: 'ciao', k: T.k }, t));
      else if (a === 'discuti') T.posti.forEach(p => I.azione(T, p.pid, { a: 'voto-pronto' }, t));
      else if (a === 'voto') T.posti.forEach((p, i) => I.azione(T, p.pid, { a: 'vota', chi: (i + 1 + r % (n - 1)) % n }, t));
      else if (a === 'indovina') assert.ok(I.azione(T, T.preso, { a: 'indovina', parola: T.opzioni[r % 6] }, t));
      else T.posti.forEach(p => I.azione(T, p.pid, { a: 'avanti' }, t));
    }
    assert.equal(T.fase, 'fine'); assert.equal(T.manche, 3);
  }
});
test('impostore: se esce l\'impostore la manche si rifà, e da soli i tempi portano avanti il gioco', () => {
  const T = siedi(I, 4, { manche: 3 }); I.inizia(T, 0); const x = T.impostori[0]; I.esce(T, x, 1); assert.ok(T.esito.annullata); I.passo(T, 20000); assert.equal(T.passo, 'parola'); assert.equal(T.manche, 1); assert.equal(T.posti.length, 3);
  I.esce(T, T.posti[0].pid, 1); I.passo(T, 60000); assert.equal(T.passo, 'attesa'); I.siede(T, 'z', 'Zoe', 60001); assert.equal(T.passo, 'parola');
  const Q = siedi(I, 5, { manche: 3 }); I.inizia(Q, 0); for (let j = 0, t = 0; j < 200 && Q.fase === 'gioco'; j++) { t = Math.max(t + 1, Q.scade); assert.ok(I.passo(Q, t)) } assert.equal(Q.fase, 'fine');
});

test('lupus: ruoli segreti e partite che finiscono sempre', () => {
  const esiti = {};
  for (let n = 6; n <= 16; n++) for (let r = 0; r < 12; r++) {
    const T = siedi(L, n, { ruoli: r % 2 ? 'tutti' : 'base' }); assert.ok(L.inizia(T, 0)); let t = 0, j = 0;
    const nl = Object.values(T.ruoli).filter(x => x === 'lupo').length; assert.equal(nl, L.quantiLupi(n, 0)); assert.ok(nl * 2 < n);
    for (; j < 400 && T.fase === 'gioco'; j++) {
      t += 500;
      for (const p of T.posti) {
        const v = L.vista(T, p.pid, t); assert.ok(!JSON.stringify(v).includes('"ruoli":{'));
        if (v.vivo) v.posti.forEach((q, i) => { if (q.ruolo && i !== v.io && q.vivo) assert.ok(v.ruolo === 'lupo' && q.ruolo === 'lupo') });
        if (T.passo === 'notte' && v.vivo && v.ruolo !== 'lupo') assert.equal(v.branco.length, 0);
      }
      const k = T.k;
      if (['notte', 'voto', 'cacciatore'].includes(T.passo)) { for (const p of T.posti) { if (T.k !== k) break; const b = L.vista(T, p.pid, t).puoi; if (b.length) assert.ok(L.azione(T, p.pid, { a: 'scegli', chi: b[(j * 7 + r) % b.length], k }, t)) } if (T.k === k) { t = T.scade; L.passo(T, t) } }
      else for (const p of T.posti) L.azione(T, p.pid, { a: 'pronto', k }, t);
    }
    assert.equal(T.fase, 'fine', `${n} ${T.passo}`); esiti[T.esito.chi] = (esiti[T.esito.chi] || 0) + 1;
  }
  assert.ok(esiti.lupi && esiti.villaggio, JSON.stringify(esiti));
});
test('lupus: guardia, veggente e chi sparisce', () => {
  const T = siedi(L, 6); L.inizia(T, 0); const di = r => Object.keys(T.ruoli).find(p => T.ruoli[p] === r), i = p => T.posti.findIndex(x => x.pid === p);
  L.passo(T, 30000); assert.equal(T.passo, 'notte'); const vit = di('villico'), k = T.k;
  assert.ok(!L.azione(T, di('lupo'), { a: 'scegli', chi: i(di('lupo')), k }, 1)); assert.ok(L.azione(T, di('lupo'), { a: 'scegli', chi: i(vit), k }, 1)); assert.ok(L.azione(T, di('guardia'), { a: 'scegli', chi: i(vit), k }, 1)); assert.ok(L.azione(T, di('veggente'), { a: 'scegli', chi: i(di('lupo')), k }, 1));
  assert.equal(L.vista(T, di('veggente'), 1).scoperto, 'lupo'); assert.equal(L.vista(T, vit, 1).posti[i(di('lupo'))].visto, '');
  L.passo(T, 90000); assert.equal(T.passo, 'alba'); assert.equal(T.vivi.length, 6); L.passo(T, 110000); assert.equal(T.passo, 'giorno');
  L.esce(T, vit, 110000); assert.ok(!L.passo(T, 150000)); assert.ok(L.passo(T, 201000)); assert.ok(!T.vivi.includes(vit));
  const Q = siedi(L, 8); L.inizia(Q, 0); for (let j = 0, t = 0; j < 300 && Q.fase === 'gioco'; j++) { t = Math.max(t + 1, Q.scade); L.passo(Q, t) } assert.equal(Q.fase === 'gioco' || Q.fase === 'fine', true);
});

test('dadi: chi sbaglia perde un dado, i dadi degli altri restano nascosti', () => {
  const T = siedi(D, 3); D.inizia(T, 0); D.passo(T, 3000); T.turno = 0; T.posti[0].dadi = [1, 2, 2, 3, 4]; T.posti[1].dadi = [2, 3, 3, 5, 6]; T.posti[2].dadi = [1, 4, 4, 5, 6];
  assert.ok(!JSON.stringify(D.vista(T, 'p0', 1).posti).includes('[2,')); assert.deepEqual(D.vista(T, 'p1', 1).miei, [2, 3, 3, 5, 6]);
  assert.ok(!D.azione(T, 'p0', { a: 'bugiardo', k: T.k }, 1)); assert.ok(D.azione(T, 'p0', { a: 'rilancia', q: 5, f: 2, k: T.k }, 1)); assert.ok(!D.azione(T, 'p1', { a: 'rilancia', q: 5, f: 2, k: T.k }, 1)); assert.ok(!D.azione(T, 'p1', { a: 'rilancia', q: 4, f: 6, k: T.k }, 1));
  assert.ok(D.azione(T, 'p1', { a: 'bugiardo', k: T.k }, 1)); assert.equal(T.esito.veri, 5); assert.equal(T.esito.perde, 1); assert.equal(T.posti[1].n, 4); assert.equal(T.conti.p1.sorsi, 1);
  for (const p of ['p0', 'p1', 'p2']) D.azione(T, p, { a: 'avanti' }, 1); assert.equal(T.passo, 'lancio'); assert.equal(T.turno, 1);
});
test('dadi: ogni partita finisce, anche se nessuno tocca niente', () => {
  for (const n of [2, 5, 8]) for (const jolly of [true, false]) { const T = siedi(D, n, { jolly }); D.inizia(T, 0); let t = 0, j = 0; for (; j < 5000 && T.fase === 'gioco'; j++) { t = Math.max(t + 1, T.scade); assert.ok(D.passo(T, t)) } assert.equal(T.fase, 'fine'); assert.equal(new Set(T.fuori).size, n); assert.equal(D.vista(T, 'p0', t).classifica.length, n) }
});
test('impostore con un telefono solo: il telefono passa da tutti, si accusa insieme, si arriva alla fine', () => {
  for (const n of [3, 6, 12]) for (let r = 0; r < 12; r++) {
    const T = I.creaTavolo({ impostori: 2, manche: 3 }, { telefono: true }); for (let i = 0; i < n; i++) I.siede(T, 'g' + i, 'N' + i);
    assert.ok(I.inizia(T, 0)); let t = 0;
    for (let j = 0; j < 500 && T.fase === 'gioco'; j++) {
      t += 1000; const v = I.vista(T, '*', t), a = (d, k = T.k) => I.azione(T, '*', { ...d, k }, t);
      assert.ok(v.telefono);
      if (T.passo === 'parola') {
        const chi = T.gioca[T.passa]; assert.equal(v.posti[v.io].nome, 'N' + chi.slice(1)); assert.equal(v.ruolo.impostore, T.impostori.includes(chi));
        const k = T.k; assert.ok(a({ a: 'visto' })); assert.ok(!a({ a: 'visto' }, k), 'un doppio tocco non salta nessuno');
      } else {
        if (T.passo !== 'indovina') assert.equal(v.ruolo, null);
        if (T.passo === 'indizi') { assert.ok(!I.passo(T, t + 1e7), 'nessun tempo sugli indizi'); assert.ok(a({ a: 'indizio' })) }
        else if (T.passo === 'discuti') assert.ok(a({ a: 'voto-pronto' }));
        else if (T.passo === 'voto') assert.ok(a({ a: 'vota', chi: r % 3 ? T.posti.findIndex(p => p.pid === T.impostori[0]) : r % 2 ? -1 : 0 }));
        else if (T.passo === 'indovina') assert.ok(a({ a: 'indovina', parola: T.opzioni[r % 6] }));
        else assert.ok(a({ a: 'avanti' }));
      }
    }
    assert.equal(T.fase, 'fine'); assert.equal(T.manche, 3);
  }
  const N = siedi(I, 3); I.inizia(N, 0); assert.ok(!I.azione(N, '*', { a: 'visto', k: N.k }, 1), 'nei tavoli normali * non esiste');
});
