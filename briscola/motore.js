// Briscola in 2, 3 o 4 (a coppie). I posti vuoti li prende la CPU. Motore puro: niente pagina, rete o orologio.
import { mazzoItaliano, pulitore, val, seme, vai, tavoloCarte, squadra, nSquadre, pronto } from '../comune/base.js?v=1';
export const SCELTE = { giocatori: [2, 3, 4], coppie: ['ordine', 'caso'], vittorie: [1, 2, 3], tempo: [20, 40, 90] };
export const IMP = { giocatori: 2, coppie: 'ordine', vittorie: 2, tempo: 40 };
export const TEMPI = { presa: 1900, conta: 15000 };
export const pulisciImp = pulitore(IMP, SCELTE);
const B = tavoloCarte(pulisciImp);
export const { crea: creaTavolo, siede, esce, imposta, ricomincia, riprendi } = B;

const PUNTI = { 1: 11, 3: 10, 10: 4, 9: 3, 8: 2 }, FORZA = [2, 4, 5, 6, 7, 8, 9, 10, 3, 1];
export const punti = c => PUNTI[val(c)] || 0;
const forza = c => FORZA.indexOf(val(c));
// chi sta prendendo: conta il seme della prima carta, ma la briscola batte tutto
export function prende(tavola, briscola) {
  let m = tavola[0];
  for (const x of tavola.slice(1)) if (seme(x.c) === seme(m.c) ? forza(x.c) > forza(m.c) : seme(x.c) === briscola) m = x;
  return m;
}

function smazzata(T, t) {
  const n = T.posti.length;
  T.mazzo = mazzoItaliano(); if (n === 3) T.mazzo = T.mazzo.filter(c => c !== '2c'); // in tre si toglie un due
  T.mano++; T.tavola = []; T.pronti = []; T.conta = null; T.mazziere = (T.mazziere + 1) % n;
  for (const p of T.posti) { p.prese = []; p.mano = T.mazzo.splice(-3) }
  T.briscola = T.mazzo[0]; // è l'ultima che si pesca
  T.turno = (T.mazziere + 1) % n; vai(T, 'gioca', 1, t); T.scade = B.tempo(T, t);
}
export function inizia(T, t = 0) { if (!B.prepara(T)) return false; T.vinte = Array(nSquadre(T)).fill(0); T.vincitori = []; smazzata(T, t); return true }

function cala(T, c, t) {
  const p = T.posti[T.turno]; p.mano = p.mano.filter(x => x !== c); T.tavola.push({ i: T.turno, c });
  if (T.tavola.length === T.posti.length) { vai(T, 'presa', TEMPI.presa, t); return }
  T.turno = (T.turno + 1) % T.posti.length; vai(T, 'gioca', 1, t); T.scade = B.tempo(T, t);
}
function raccogli(T, t) {
  const n = T.posti.length, w = prende(T.tavola, seme(T.briscola)).i;
  T.posti[w].prese.push(...T.tavola.map(x => x.c)); T.tavola = [];
  if (T.mazzo.length) for (let j = 0; j < n; j++) T.posti[(w + j) % n].mano.push(T.mazzo.pop());
  if (!T.posti[w].mano.length) return conta(T, t);
  T.turno = w; vai(T, 'gioca', 1, t); T.scade = B.tempo(T, t);
}
function conta(T, t) {
  const tot = Array(nSquadre(T)).fill(0); T.posti.forEach((p, i) => { tot[squadra(T, i)] += p.prese.reduce((s, c) => s + punti(c), 0) });
  const max = Math.max(...tot), chi = tot.flatMap((x, i) => x === max ? [i] : []);
  const vince = chi.length === 1 ? chi[0] : -1; if (vince >= 0) T.vinte[vince]++;
  T.conta = { punti: tot, vince }; vai(T, 'conta', TEMPI.conta, t);
}
function dopoConta(T, t) {
  const w = T.vinte.findIndex(x => x >= T.imp.vittorie);
  if (w >= 0) { T.fase = 'fine'; T.vincitori = [w]; vai(T, '', 0, t) } else smazzata(T, t);
}
export function termina(T) {
  if (T.fase !== 'gioco') return false;
  const m = Math.max(...T.vinte); T.vincitori = T.vinte.flatMap((x, i) => x === m ? [i] : []); T.fase = 'fine'; T.passo = ''; T.scade = 0; T.k++; return true;
}

/* ---------- la CPU ---------- */
// Vede solo ciò che vedrebbe una persona al suo posto: le sue carte, il tavolo e la briscola.
export function scegliCpu(T, i) {
  const br = seme(T.briscola), n = T.posti.length, ultimo = T.tavola.length === n - 1, piatto = T.tavola.reduce((s, x) => s + punti(x.c), 0);
  const costo = c => punti(c) * .35 + (seme(c) === br ? 2.5 + forza(c) * .55 : 0); // quanto dispiace consumarla
  const voto = c => {
    if (!T.tavola.length) return -punti(c) * 1.3 - (seme(c) === br ? 4 + forza(c) * .5 : 0) + (seme(c) !== br && !punti(c) ? 1 : 0);
    const w = prende([...T.tavola, { i, c }], br), nostra = squadra(T, w.i) === squadra(T, i), tot = piatto + punti(c);
    const sicura = ultimo ? 1 : w.i === i && seme(c) === br ? .75 : .45;
    return (nostra ? tot * sicura - (1 - sicura) * tot : -tot) - costo(c);
  };
  return [...T.posti[i].mano].sort((a, b) => voto(b) - voto(a))[0];
}

export function azione(T, pid, d, t) {
  const i = T.posti.findIndex(p => p.pid === pid); if (i < 0 || T.fase !== 'gioco') return false;
  if (d.a === 'gioca') { if (T.passo !== 'gioca' || T.turno !== i || d.k !== T.k || !T.posti[i].mano.includes(d.c)) return false; cala(T, d.c, t); return true }
  if (d.a === 'avanti' && T.passo === 'conta') { if (pronto(T, pid)) dopoConta(T, t); return true }
  return false;
}
export function passo(T, t) {
  if (T.fase !== 'gioco' || !T.scade || t < T.scade) return false;
  if (T.passo === 'gioca') cala(T, scegliCpu(T, T.turno), t);
  else if (T.passo === 'presa') raccogli(T, t);
  else dopoConta(T, t);
  return true;
}

export function vista(T, pid, t) {
  const io = T.posti.findIndex(p => p.pid === pid), presa = T.passo === 'presa';
  return {
    imp: T.imp, fase: T.fase, passo: T.passo, k: T.k, mano: T.mano, resta: T.scade ? Math.max(0, T.scade - t) : 0, io, coda: T.coda.length, inCoda: T.coda.includes(pid),
    posti: T.posti.map((p, i) => ({ nome: T.conti[p.pid].nome, via: p.via, cpu: p.cpu, n: p.mano.length, prese: p.prese.length, sq: squadra(T, i) })),
    carte: io >= 0 ? T.posti[io].mano : [], tavola: T.tavola, briscola: T.briscola || '', mazzo: T.mazzo.length, turno: T.fase === 'gioco' && T.passo === 'gioca' ? T.turno : -1,
    prende: T.tavola.length ? prende(T.tavola, seme(T.briscola)).i : -1, valgono: presa ? T.tavola.reduce((s, x) => s + punti(x.c), 0) : 0,
    vinte: T.vinte || [], conta: T.passo === 'conta' || T.fase === 'fine' ? T.conta : null, pronto: T.pronti.includes(pid), vincitori: T.vincitori || []
  };
}
