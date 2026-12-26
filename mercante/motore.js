// Il mercante in fiera. Motore puro: niente pagina, rete o orologio. Il mercante è la CPU: dà le carte, fa le aste, gira il mazzo e paga.
// Due mazzi uguali di 40 carte. Con uno si vende ai giocatori; dall'altro il mercante copre le carte vincenti e poi gira tutte le altre:
// chi ha la carta girata la perde. Alla fine restano solo le vincenti. Le carte che nessuno ha comprato escono dal gioco, quindi ogni premio ha un vincitore.
// Tutto ciò che si paga finisce nel montepremi e il montepremi va tutto ai vincitori: i soldi al tavolo restano sempre gli stessi.
import { mescola, caso, pulitore, vai, sedie } from '../comune/base.js?v=2';

export const POSTI = 12, CARTE = 40, VENDITE = 2;
export const SCELTE = {
  soldi: [500, 1000, 2000, 5000, 10000],
  round: [1, 2, 3, 5, 7, 10],
  quota: [10, 20, 30],
  premi: [3, 4, 5],
  aste: [3, 6, 9],
  mercato: [true, false],
  ritmo: ['calmo', 'normale', 'veloce']
};
export const IMP = { soldi: 1000, round: 3, quota: 20, premi: 3, aste: 6, mercato: true, ritmo: 'normale' };
export const pulisciImp = pulitore(IMP, SCELTE);
export const PARTI = { 3: [50, 30, 20], 4: [45, 25, 18, 12], 5: [40, 25, 15, 12, 8] };
export const BASI = [2, 5, 10, 20]; // prezzi di partenza per chi rivende, in rilanci
const TEMPI = { distribuisci: 5000, asta: 13000, rilancio: 7000, chiude: 1300, venduta: 3200, copre: 5000, premio: 5000, conto: 25000 };
const ms = (T, k) => TEMPI[k] * { calmo: 1.4, normale: 1, veloce: .7 }[T.imp.ritmo];
// all'inizio le carte girano in fretta, verso la fine il mercante si fa desiderare
const attesa = T => (T.mazzo.length > 14 ? 2000 : T.mazzo.length > 6 ? 2800 : 4000) * { calmo: 1.4, normale: 1, veloce: .7 }[T.imp.ritmo];

export const rilancio = imp => Math.max(10, imp.soldi / 100);
export const quota = imp => Math.round(imp.soldi * imp.quota / 1000) * 10;
export const aTesta = n => Math.min(8, Math.floor(28 / n));

const S = sedie(() => POSTI, () => ({ soldi: 0, vinti: 0 }));
const presenti = T => T.posti.filter(p => !p.via);
export const creaTavolo = imp => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', passo: '', scade: 0, k: 0, round: 0, posti: [], coda: [], conti: {}, ...vuoto() });
const vuoto = () => ({ mani: {}, lotti: [], nAsta: 0, asta: null, vendite: [], vendute: {}, invendute: [], piatto: 0, vincenti: [], mazzo: [], uscite: [], ultima: null, premi: [], svelati: 0, pronti: [], fermo: false });

export function siede(T, pid, nome, t = 0) {
  S.siede(T, pid, nome);
  // se se n'erano andati tutti la fiera era ferma: chi torna ha il tempo di guardarsi intorno
  if (T.fermo && T.posti.some(p => p.pid === pid && !p.via)) { T.fermo = false; if (T.scade) T.scade = Math.max(T.scade, t + 4000) }
}
export function esce(T, pid, t) { S.esce(T, pid); if (T.passo === 'asta') stringi(T, t) }

/* ---------- il round ---------- */
function nuovoRound(T, t) {
  T.round++;
  if (T.coda.length) T.posti = T.posti.filter(p => !p.via || T.posti.length + T.coda.length <= POSTI);
  const nuovi = T.coda.slice(0, POSTI - T.posti.length);
  S.riempi(T); for (const pid of nuovi) if (!T.conti[pid].dentro) Object.assign(T.conti[pid], { soldi: T.imp.soldi, vinti: 0, dentro: true });
  Object.assign(T, vuoto());
  const chi = presenti(T), mazzo = mescola([...Array(CARTE).keys()]), n = aTesta(chi.length), q = quota(T.imp);
  for (const p of T.posti) T.mani[p.pid] = [];
  for (const p of chi) {
    const c = T.conti[p.pid], paga = Math.min(q, c.soldi);
    c.soldi -= paga; T.piatto += paga;
    // chi non arriva alla quota mette quello che ha e gioca con metà delle carte: nessuno resta a guardare
    T.mani[p.pid] = mazzo.splice(0, paga < q ? Math.ceil(n / 2) : n).sort((a, b) => a - b);
  }
  for (let i = 0; i < T.imp.aste && mazzo.length; i++) T.lotti.push({ carte: mazzo.splice(0, caso([1, 1, 2, 2, 3])), buio: caso([0, 0, 0, 1]) === 1 });
  T.invendute = mazzo;
  vai(T, 'distribuisci', ms(T, 'distribuisci'), t);
}
function apriAsta(T, t) {
  const l = T.lotti.shift(); if (!l) return copri(T, t);
  T.nAsta++; bandisci(T, { ...l, da: null, base: rilancio(T.imp) * l.carte.length * caso([1, 2, 3]) }, t);
}
function bandisci(T, a, t) { T.asta = { ...a, prezzo: 0, chi: null, passati: [] }; vai(T, 'asta', ms(T, 'asta'), t); stringi(T, t) }
const minimo = T => T.asta.chi ? T.asta.prezzo + rilancio(T.imp) : T.asta.base;
const puoOffrire = (T, p) => p.pid !== T.asta.da && p.pid !== T.asta.chi && !T.asta.passati.includes(p.pid) && T.conti[p.pid].soldi >= minimo(T);
// se nessun altro può o vuole rilanciare, il martello scende subito
function stringi(T, t) { if (presenti(T).length && !presenti(T).some(p => puoOffrire(T, p))) T.scade = Math.min(T.scade, t + TEMPI.chiude) }
function martello(T, t) {
  const a = T.asta;
  if (a.chi) {
    T.conti[a.chi].soldi -= a.prezzo;
    if (a.da) { T.conti[a.da].soldi += a.prezzo; T.mani[a.da] = T.mani[a.da].filter(c => !a.carte.includes(c)) } else T.piatto += a.prezzo;
    T.mani[a.chi] = [...T.mani[a.chi], ...a.carte].sort((x, y) => x - y);
  } else if (!a.da) T.invendute.push(...a.carte);
  vai(T, 'venduta', ms(T, 'venduta'), t);
}
function copri(T, t) {
  T.asta = null;
  const carte = mescola(Object.values(T.mani).flat()), parti = PARTI[T.imp.premi];
  T.vincenti = carte.splice(0, parti.length); T.mazzo = carte;
  // i premi si arrotondano alla decina; quello che avanza va al primo
  T.premi = parti.map(x => Math.floor(T.piatto * x / 1000) * 10); T.premi[0] += T.piatto - T.premi.reduce((a, b) => a + b, 0);
  vai(T, 'copre', ms(T, 'copre'), t);
}
const padrone = (T, c) => Object.keys(T.mani).find(pid => T.mani[pid].includes(c)) || null;
function gira(T, t) {
  // prima le carte che qualcuno ha messo in vendita, se sono ancora sue
  while (T.vendite.length) { const x = T.vendite.shift(); if (T.mani[x.pid]?.includes(x.c)) { T.vendute[x.pid] = (T.vendute[x.pid] || 0) + 1; return bandisci(T, { carte: [x.c], buio: false, da: x.pid, base: x.base }, t) } }
  T.asta = null;
  if (!T.mazzo.length) { T.svelati = 0; return svela(T, t) }
  const c = T.mazzo.pop(), pid = padrone(T, c);
  T.mani[pid] = T.mani[pid].filter(x => x !== c); T.uscite.push(c); T.ultima = { c, pid };
  vai(T, 'fiera', attesa(T), t);
}
// dal premio più piccolo al più grande
function svela(T, t) {
  if (T.svelati === T.premi.length) { T.pronti = []; return vai(T, 'conto', TEMPI.conto, t) }
  const i = T.premi.length - 1 - T.svelati++, pid = padrone(T, T.vincenti[i]);
  T.conti[pid].soldi += T.premi[i]; T.conti[pid].vinti += T.premi[i]; T.piatto -= T.premi[i];
  vai(T, 'premi', ms(T, 'premio'), t);
}
function avanti(T, t) { if (T.round < T.imp.round) nuovoRound(T, t); else { T.fase = 'fine'; vai(T, '', 0, t) } }

export function passo(T, t) {
  if (T.fase !== 'gioco' || t < T.scade) return false;
  if (!presenti(T).length) { T.fermo = true; return false }
  if (T.passo === 'distribuisci') apriAsta(T, t);
  else if (T.passo === 'asta') martello(T, t);
  else if (T.passo === 'venduta') T.asta.da ? gira(T, t) : apriAsta(T, t);
  else if (T.passo === 'copre' || T.passo === 'fiera') gira(T, t);
  else if (T.passo === 'premi') svela(T, t);
  else avanti(T, t);
  return true;
}

export function azione(T, pid, d, t) {
  const p = T.posti.find(x => x.pid === pid); if (!p || T.fase !== 'gioco') return false;
  if (d.a === 'vendi') {
    const c = Number(d.c), x = Number(d.x);
    if (!puoVendere(T, pid) || !T.mani[pid].includes(c) || !BASI.includes(x)) return false;
    T.vendite.push({ pid, c, base: x * rilancio(T.imp) }); return true;
  }
  if (d.a === 'ritira') { const n = T.vendite.length; T.vendite = T.vendite.filter(x => x.pid !== pid); return T.vendite.length < n }
  if (d.k !== T.k) return false;
  if (T.passo === 'asta' && d.a === 'offri') {
    const n = Number(d.n); if (!puoOffrire(T, p) || !Number.isInteger(n) || n < minimo(T) || n > T.conti[pid].soldi) return false;
    Object.assign(T.asta, { prezzo: n, chi: pid }); T.scade = t + ms(T, 'rilancio'); stringi(T, t); return true;
  }
  if (T.passo === 'asta' && d.a === 'lascia') { if (!puoOffrire(T, p)) return false; T.asta.passati.push(pid); stringi(T, t); return true }
  if (T.passo === 'conto' && d.a === 'avanti') { if (T.pronti.includes(pid)) return false; T.pronti.push(pid); if (presenti(T).every(x => T.pronti.includes(x.pid))) avanti(T, t); return true }
  return false;
}
const puoVendere = (T, pid) => T.imp.mercato && T.fase === 'gioco' && T.passo === 'fiera' && T.mazzo.length > 0 && !!T.mani[pid]?.length && (T.vendute[pid] || 0) < VENDITE && !T.vendite.some(x => x.pid === pid);

export function imposta(T, imp) { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.k++; return true }
export function inizia(T, t) {
  if (T.fase !== 'sala' || T.posti.length < 2) return false;
  S.pulisciConti(T, () => ({ soldi: T.imp.soldi, vinti: 0, dentro: true }));
  for (const pid of T.coda) T.conti[pid].dentro = false;
  T.fase = 'gioco'; T.round = 0; nuovoRound(T, t); return true;
}
// a metà round le vincite non ci sono ancora: ognuno riprende la sua parte del montepremi in proporzione alle carte che ha
export function termina(T) {
  if (T.fase !== 'gioco') return false;
  const chi = Object.keys(T.mani).filter(pid => T.mani[pid].length), tot = chi.reduce((s, pid) => s + T.mani[pid].length, 0);
  const uscito = T.svelati ? [] : chi; let resta = T.piatto;
  uscito.forEach((pid, i) => { const x = i === uscito.length - 1 ? resta : Math.floor(T.piatto * T.mani[pid].length / tot); T.conti[pid].soldi += x; resta -= x });
  if (T.svelati) for (let i = T.premi.length - 1 - T.svelati; i >= 0; i--) { const pid = padrone(T, T.vincenti[i]); T.conti[pid].soldi += T.premi[i]; T.conti[pid].vinti += T.premi[i] }
  T.piatto = 0; T.asta = null; T.fase = 'fine'; T.passo = ''; T.scade = 0; T.k++; return true;
}
export function ricomincia(T) { Object.assign(T, vuoto()); T.round = 0; return S.allaSala(T) }
export function riprendi(T, t) {
  T.coda = [];
  if (T.fase === 'sala') { T.posti = []; return T }
  for (const p of T.posti) p.via = true;
  if (T.scade) T.scade = Math.max(T.scade, t + 12000);
  return T;
}

export function vista(T, pid, t) {
  const qui = x => T.posti.findIndex(p => p.pid === x), io = qui(pid), a = T.asta, gioco = T.fase === 'gioco', p = T.posti[io];
  // un lotto al buio si scopre solo quando è venduto; le vincenti solo quando si pagano
  const buio = !!a?.buio && T.passo === 'asta', dopo = ['premi', 'conto'].includes(T.passo);
  return {
    imp: T.imp, fase: T.fase, passo: T.passo, k: T.k, resta: T.scade ? Math.max(0, T.scade - t) : 0, round: T.round, io, coda: T.coda.length, inCoda: T.coda.includes(pid),
    posti: T.posti.map(x => ({ nome: T.conti[x.pid].nome, soldi: T.conti[x.pid].soldi, via: x.via, n: T.mani[x.pid]?.length || 0 })),
    piatto: T.piatto, quota: quota(T.imp), passoOfferta: rilancio(T.imp), mie: T.mani[pid] || [], asteFatte: T.nAsta, asteTot: T.nAsta + T.lotti.length,
    asta: a && gioco ? { carte: buio ? null : a.carte, n: a.carte.length, buio: a.buio, da: a.da ? qui(a.da) : -1, base: a.base, prezzo: a.prezzo, chi: a.chi ? qui(a.chi) : -1, minimo: minimo(T), passati: a.passati.map(qui) } : null,
    invendute: ['copre', 'fiera', 'premi', 'conto', 'venduta'].includes(T.passo) && (T.vincenti.length > 0) ? T.invendute : [], uscite: T.uscite, mancano: T.mazzo.length,
    ultima: T.ultima ? { c: T.ultima.c, chi: qui(T.ultima.pid) } : null,
    premi: T.premi.map((x, i) => { const su = dopo && i >= T.premi.length - T.svelati; return { x, c: su ? T.vincenti[i] : null, chi: su ? qui(padrone(T, T.vincenti[i])) : -1 } }),
    vendo: T.vendite.find(x => x.pid === pid)?.c ?? -1, inVendita: T.vendite.length,
    puo: { offri: !!p && gioco && T.passo === 'asta' && puoOffrire(T, p), vendi: puoVendere(T, pid) }, pronto: T.pronti.includes(pid),
    classifica: T.posti.map(x => ({ nome: T.conti[x.pid].nome, soldi: T.conti[x.pid].soldi, vinti: T.conti[x.pid].vinti })).sort((x, y) => y.soldi - x.soldi)
  };
}
