// Scopa in 2, 3 o 4 (a coppie). I posti vuoti li prende la CPU. Motore puro: niente pagina, rete o orologio.
import { mazzoItaliano, pulitore, val, seme, vai, tavoloCarte, squadra, nSquadre, pronto, SEMI } from '../comune/base.js?v=1';
export const SCELTE = { giocatori: [2, 3, 4], coppie: ['ordine', 'caso'], punti: [0, 11, 21], tempo: [25, 45, 90] };
export const IMP = { giocatori: 2, coppie: 'ordine', punti: 11, tempo: 45 };
export const TEMPI = { mossa: 1700, conta: 25000 };
export const pulisciImp = pulitore(IMP, SCELTE);
const B = tavoloCarte(pulisciImp);
export const { crea: creaTavolo, siede, esce, imposta, ricomincia, riprendi } = B;
const PRIMIERA = { 7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10 };

// Le prese possibili con una carta: se in tavola ce n'è una uguale si deve prendere quella, altrimenti ogni somma giusta.
export function prese(tavola, c) {
  const v = val(c), uguali = tavola.filter(x => val(x) === v); if (uguali.length) return uguali.map(x => [x]);
  const r = [], cerca = (da, resto, sc) => {
    if (!resto) { r.push(sc); return }
    for (let j = da; j < tavola.length; j++) if (val(tavola[j]) <= resto) cerca(j + 1, resto - val(tavola[j]), [...sc, tavola[j]]);
  };
  cerca(0, v, []); return r;
}
const firma = a => [...a].sort().join();

function distribuisci(T) { for (const p of T.posti) p.mano = T.mazzo.splice(-3) }
const turno = (T, t) => { vai(T, 'gioca', 1, t); T.scade = B.tempo(T, t) };
function smazzata(T, t) {
  const n = T.posti.length;
  do { T.mazzo = mazzoItaliano(); T.tavola = T.mazzo.splice(-4) } while (T.tavola.filter(c => val(c) === 10).length > 2); // con tre re in tavola si ridanno le carte
  T.mano++; T.pronti = []; T.conta = null; T.mossa = null; T.ultima = -1; T.mazziere = (T.mazziere + 1) % n;
  for (const p of T.posti) { p.prese = []; p.scope = 0 }
  distribuisci(T); T.turno = (T.mazziere + 1) % n; turno(T, t);
}
export function inizia(T, t = 0) { if (!B.prepara(T)) return false; T.tot = Array(nSquadre(T)).fill(0); T.vincitori = []; smazzata(T, t); return true }

function cala(T, c, presa, t) {
  const p = T.posti[T.turno]; p.mano = p.mano.filter(x => x !== c);
  const fine = !T.mazzo.length && T.posti.every(x => !x.mano.length);
  // con l'ultima carta della smazzata la scopa non vale
  T.mossa = { i: T.turno, c, presa, scopa: presa.length > 0 && presa.length === T.tavola.length && !fine };
  vai(T, 'mossa', presa.length ? TEMPI.mossa : 650, t);
}
function applica(T, t) {
  const { i, c, presa, scopa } = T.mossa, p = T.posti[i];
  if (presa.length) { T.tavola = T.tavola.filter(x => !presa.includes(x)); p.prese.push(c, ...presa); T.ultima = i; if (scopa) p.scope++ } else T.tavola.push(c);
  T.mossa = null;
  if (T.posti.every(x => !x.mano.length)) {
    if (!T.mazzo.length) { if (T.ultima >= 0) T.posti[T.ultima].prese.push(...T.tavola); T.tavola = []; return conta(T, t) }
    distribuisci(T);
  }
  T.turno = (T.turno + 1) % T.posti.length; turno(T, t);
}

export function primiera(carte) {
  const m = SEMI.map(s => Math.max(0, ...carte.filter(c => seme(c) === s).map(c => PRIMIERA[val(c)])));
  return m.every(Boolean) ? m.reduce((a, b) => a + b) : 0; // serve almeno una carta per seme
}
// chi ha di più prende il punto; a pari merito non lo prende nessuno
const primo = a => { const m = Math.max(...a); return m > 0 && a.filter(x => x === m).length === 1 ? a.indexOf(m) : -1 };
export function contaPunti(mazzetti, scope) {
  const carte = mazzetti.map(m => m.length), denari = mazzetti.map(m => m.filter(c => seme(c) === 'd').length), prim = mazzetti.map(primiera), sette = mazzetti.findIndex(m => m.includes('7d'));
  const vince = { carte: primo(carte), denari: primo(denari), settebello: sette, primiera: primo(prim) };
  return { carte, denari, prim, scope, vince, punti: mazzetti.map((_, i) => Object.values(vince).filter(x => x === i).length + scope[i]) };
}
function conta(T, t) {
  const n = nSquadre(T), m = Array.from({ length: n }, () => []), s = Array(n).fill(0);
  T.posti.forEach((p, i) => { m[squadra(T, i)].push(...p.prese); s[squadra(T, i)] += p.scope });
  T.conta = contaPunti(m, s); T.tot = T.tot.map((x, i) => x + T.conta.punti[i]); vai(T, 'conta', TEMPI.conta, t);
}
function dopoConta(T, t) {
  const m = Math.max(...T.tot), chi = T.tot.flatMap((x, i) => x === m ? [i] : []);
  // a pari punti in cima si gioca un'altra smazzata
  if (m >= T.imp.punti && chi.length === 1) { T.fase = 'fine'; T.vincitori = chi; vai(T, '', 0, t) } else smazzata(T, t);
}
export function termina(T) {
  if (T.fase !== 'gioco') return false;
  const m = Math.max(...T.tot); T.vincitori = T.tot.flatMap((x, i) => x === m ? [i] : []); T.fase = 'fine'; T.passo = ''; T.scade = 0; T.k++; return true;
}

/* ---------- la CPU: guarda le sue carte e la tavola, come una persona ---------- */
export function scegliCpu(T, i) {
  const pregio = c => (c === '7d' ? 9 : 0) + (seme(c) === 'd' ? 1.4 : 0) + (val(c) === 7 ? 2.6 : val(c) === 6 ? 1 : val(c) === 1 ? .7 : 0) + .5;
  const rischio = tav => { // che cosa si lascia a chi gioca dopo
    const s = tav.reduce((a, c) => a + val(c), 0); let r = tav.length && s <= 10 ? 5 : 0;
    for (const c of tav) r += pregio(c) * .35;
    return r;
  };
  let meglio = null;
  for (const c of T.posti[i].mano) {
    const op = prese(T.tavola, c);
    for (const presa of op.length ? op : [[]]) {
      const resto = presa.length ? T.tavola.filter(x => !presa.includes(x)) : [...T.tavola, c];
      const voto = (presa.length ? pregio(c) + presa.reduce((a, x) => a + pregio(x), 0) + (resto.length ? 0 : 8) : 0) - rischio(resto);
      if (!meglio || voto > meglio.voto) meglio = { c, presa, voto };
    }
  }
  return meglio;
}

export function azione(T, pid, d, t) {
  const i = T.posti.findIndex(p => p.pid === pid); if (i < 0 || T.fase !== 'gioco') return false;
  if (d.a === 'gioca') {
    if (T.passo !== 'gioca' || T.turno !== i || d.k !== T.k || !T.posti[i].mano.includes(d.c)) return false;
    const op = prese(T.tavola, d.c), presa = op.length ? op.find(o => firma(o) === firma(Array.isArray(d.presa) ? d.presa : [])) || (op.length === 1 ? op[0] : null) : [];
    if (!presa) return false; // c'è da scegliere quale presa fare
    cala(T, d.c, presa, t); return true;
  }
  if (d.a === 'avanti' && T.passo === 'conta') { if (pronto(T, pid)) dopoConta(T, t); return true }
  return false;
}
export function passo(T, t) {
  if (T.fase !== 'gioco' || !T.scade || t < T.scade) return false;
  if (T.passo === 'gioca') { const m = scegliCpu(T, T.turno); cala(T, m.c, m.presa, t) }
  else if (T.passo === 'mossa') applica(T, t);
  else dopoConta(T, t);
  return true;
}

export function vista(T, pid, t) {
  const io = T.posti.findIndex(p => p.pid === pid);
  return {
    imp: T.imp, fase: T.fase, passo: T.passo, k: T.k, mano: T.mano, resta: T.scade ? Math.max(0, T.scade - t) : 0, io, coda: T.coda.length, inCoda: T.coda.includes(pid),
    posti: T.posti.map((p, i) => ({ nome: T.conti[p.pid].nome, via: p.via, cpu: p.cpu, n: p.mano.length, prese: p.prese.length, scope: p.scope, sq: squadra(T, i) })),
    carte: io >= 0 ? T.posti[io].mano : [], tavola: T.tavola, mossa: T.mossa || null, mazzo: T.mazzo.length, turno: T.fase === 'gioco' && T.passo === 'gioca' ? T.turno : -1,
    tot: T.tot || [], conta: T.passo === 'conta' || T.fase === 'fine' ? T.conta : null, pronto: T.pronti.includes(pid), vincitori: T.vincitori || []
  };
}
