// L'impostore: tutti vedono la parola segreta tranne uno (o due). Indizi a turno, si discute, si vota.
// Motore puro: niente pagina, rete o orologio. La parola va solo a chi la può sapere.
import { pulitore, aCaso, caso, mescola, vai, sedie } from '../comune/base.js?v=1';
import { PAROLE, CATEGORIE } from './parole.js?v=1';
export { PAROLE };
export const MINIMO = 3, POSTI = 12;
export const SCELTE = {
  categoria: ['tutte', ...CATEGORIE], impostori: [1, 2], aiuto: [true, false], scritti: [false, true],
  giri: [1, 2, 3], manche: [3, 5, 10, 0], tempo: [30, 60, 120], discuti: [60, 120, 240], sorsi: [true, false]
};
export const IMP = { categoria: 'tutte', impostori: 1, aiuto: true, scritti: false, giri: 2, manche: 5, tempo: 60, discuti: 120, sorsi: true };
export const TEMPI = { parola: 25000, voto: 45000, indovina: 30000, esito: 20000, assente: 2500 };
export const pulisciImp = pulitore(IMP, SCELTE);
const S = sedie(() => POSTI, () => ({ punti: 0, sorsi: 0 }));

export const creaTavolo = imp => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', passo: '', scade: 0, k: 0, manche: 0, posti: [], coda: [], conti: {}, usate: [], gioca: [], impostori: [], pronti: [], voti: {}, indizi: [] });
const qui = (T, pid) => T.posti.some(p => p.pid === pid && !p.via);
const attivi = T => T.gioca.filter(pid => qui(T, pid));
const nome = (T, pid) => T.conti[pid]?.nome || '';

export function siede(T, pid, n, t = 0) { S.siede(T, pid, n); if (T.fase === 'gioco' && T.passo === 'attesa') nuova(T, t) }
export function esce(T, pid, t) {
  if (!S.esce(T, pid) || T.passo === 'attesa' || T.passo === 'esito') return;
  // senza impostore, o in meno di tre, la manche non ha più senso
  if (!T.impostori.some(x => qui(T, x)) || attivi(T).length < MINIMO) return annulla(T, t);
  if (T.passo === 'indizi' && T.ordine[T.turno] === pid) T.scade = Math.min(T.scade, t + TEMPI.assente);
  controlla(T, t);
}
export const imposta = (T, imp) => { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.k++; return true };
export function inizia(T, t = 0) {
  if (T.fase !== 'sala' || T.posti.length < MINIMO) return false;
  S.pulisciConti(T, () => ({ punti: 0, sorsi: 0 })); T.fase = 'gioco'; T.manche = 0; nuova(T, t); return true;
}
export const ricomincia = T => { T.impostori = []; T.parola = ''; return S.allaSala(T) };
export function termina(T) { if (T.fase !== 'gioco') return false; T.fase = 'fine'; T.passo = ''; T.scade = 0; T.k++; return true }

function pesca(T) {
  const cat = T.imp.categoria === 'tutte' ? CATEGORIE : [T.imp.categoria];
  let lib = cat.flatMap(c => PAROLE[c][1].filter(p => !T.usate.includes(p)).map(p => [c, p]));
  if (!lib.length) { T.usate = []; lib = cat.flatMap(c => PAROLE[c][1].map(p => [c, p])) }
  // prima la categoria, poi la parola: così le categorie corte escono quanto le lunghe
  const c = caso([...new Set(lib.map(x => x[0]))]); [T.cat, T.parola] = caso(lib.filter(x => x[0] === c)); T.usate.push(T.parola);
}
function nuova(T, t) {
  T.posti = T.posti.filter(p => !p.via); S.riempi(T);
  Object.assign(T, { pronti: [], voti: {}, indizi: [], esito: null, impostori: [], gioca: T.posti.map(p => p.pid) });
  if (T.gioca.length < MINIMO) return vai(T, 'attesa', 0, t);
  T.manche++; pesca(T);
  // con meno di cinque persone due impostori sono troppi
  T.impostori = mescola(T.gioca).slice(0, T.gioca.length >= 5 ? T.imp.impostori : 1);
  T.ordine = mescola(T.gioca); T.turno = 0; T.giro = 1; T.opzioni = [];
  vai(T, 'parola', TEMPI.parola, t);
}
function annulla(T, t) { T.esito = { annullata: true, parola: T.parola, impostori: [...T.impostori], beve: [] }; vai(T, 'esito', 9000, t) }
const tempoIndizio = T => qui(T, T.ordine[T.turno]) ? T.imp.tempo * 1000 : TEMPI.assente;
function avantiIndizi(T, t) {
  T.turno++;
  if (T.turno >= T.ordine.length) { T.turno = 0; T.giro++; if (T.giro > T.imp.giri) { T.pronti = []; return vai(T, 'discuti', T.imp.discuti * 1000, t) } }
  vai(T, 'indizi', tempoIndizio(T), t);
}
// quando tutti hanno fatto la loro parte si va avanti senza aspettare il tempo
function controlla(T, t) {
  const a = attivi(T);
  if (T.passo === 'parola' && a.every(p => T.pronti.includes(p))) { T.pronti = []; vai(T, 'indizi', tempoIndizio(T), t) }
  else if (T.passo === 'discuti' && T.pronti.filter(p => a.includes(p)).length * 2 > a.length) { T.voti = {}; vai(T, 'voto', TEMPI.voto, t) }
  else if (T.passo === 'voto' && a.every(p => T.voti[p])) spoglio(T, t);
}
function spoglio(T, t) {
  const c = {}; for (const x of Object.values(T.voti)) c[x] = (c[x] || 0) + 1;
  const max = Math.max(0, ...Object.values(c)), primi = Object.keys(c).filter(x => c[x] === max);
  T.preso = primi.length === 1 ? primi[0] : null;
  if (T.preso && T.impostori.includes(T.preso) && qui(T, T.preso)) {
    T.opzioni = mescola([T.parola, ...mescola(PAROLE[T.cat][1].filter(p => p !== T.parola)).slice(0, 5)]);
    return vai(T, 'indovina', TEMPI.indovina, t);
  }
  chiudi(T, null, t);
}
function chiudi(T, scelta, t) {
  const presi = !!T.preso && T.impostori.includes(T.preso), giusta = scelta === T.parola, gruppo = T.gioca.filter(p => !T.impostori.includes(p)), punti = {}, beve = [];
  const da = (pid, n) => { if (n) { punti[pid] = (punti[pid] || 0) + n; T.conti[pid].punti += n } }, bevi = (pid, n) => { beve.push([pid, n]); T.conti[pid].sorsi += n };
  for (const p of gruppo) if (T.impostori.includes(T.voti[p])) da(p, 1); // chi aveva capito
  if (!presi) { for (const p of T.impostori) da(p, 3); for (const p of gruppo) bevi(p, 2) }
  else if (giusta) { for (const p of T.impostori) da(p, 2); for (const p of gruppo) bevi(p, 1) }
  else { for (const p of gruppo) da(p, 1); for (const p of T.impostori) bevi(p, 3) }
  T.esito = { presi, preso: T.preso, scelta, giusta, parola: T.parola, impostori: [...T.impostori], punti, beve, voti: { ...T.voti } };
  T.pronti = []; vai(T, 'esito', TEMPI.esito, t);
}
function dopoEsito(T, t) { if (T.imp.manche && T.manche >= T.imp.manche && !T.esito?.annullata) termina(T); else { if (T.esito?.annullata) T.manche--; nuova(T, t) } }

export function azione(T, pid, d, t) {
  if (T.fase !== 'gioco' || !T.gioca.includes(pid) || !qui(T, pid)) return false;
  const segna = () => { if (T.pronti.includes(pid)) return false; T.pronti.push(pid); return true };
  if (d.a === 'visto' && T.passo === 'parola' || d.a === 'voto-pronto' && T.passo === 'discuti') { if (!segna()) return false; controlla(T, t); return true }
  if (d.a === 'indizio' && T.passo === 'indizi' && d.k === T.k && T.ordine[T.turno] === pid) {
    const testo = String(d.testo || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (T.imp.scritti) { if (!testo) return false; T.indizi.push({ pid, giro: T.giro, testo }) }
    avantiIndizi(T, t); return true;
  }
  if (d.a === 'vota' && T.passo === 'voto') {
    const x = T.posti[d.chi]?.pid; if (T.voti[pid] || !x || x === pid || !T.gioca.includes(x)) return false;
    T.voti[pid] = x; controlla(T, t); return true;
  }
  if (d.a === 'indovina' && T.passo === 'indovina' && T.preso === pid && T.opzioni.includes(d.parola)) { chiudi(T, d.parola, t); return true }
  if (d.a === 'avanti' && T.passo === 'esito') { if (!segna()) return false; if (attivi(T).every(p => T.pronti.includes(p))) dopoEsito(T, t); return true }
  return false;
}
export function passo(T, t) {
  if (T.fase !== 'gioco' || !T.scade || t < T.scade) return false;
  if (T.passo === 'parola') { T.pronti = []; vai(T, 'indizi', tempoIndizio(T), t) }
  else if (T.passo === 'indizi') { if (T.imp.scritti) T.indizi.push({ pid: T.ordine[T.turno], giro: T.giro, testo: '' }); avantiIndizi(T, t) }
  else if (T.passo === 'discuti') { T.voti = {}; vai(T, 'voto', TEMPI.voto, t) }
  else if (T.passo === 'voto') spoglio(T, t);
  else if (T.passo === 'indovina') chiudi(T, null, t);
  else if (T.passo === 'esito') dopoEsito(T, t);
  return true;
}
export function riprendi(T, t) {
  T.coda = []; if (T.fase !== 'gioco') { T.posti = []; if (T.fase === 'fine') S.allaSala(T); return T }
  for (const p of T.posti) p.via = true;
  if (T.scade) T.scade = Math.max(T.scade, t + 30000);
  return T;
}

export function vista(T, pid, t) {
  const idx = p => T.posti.findIndex(x => x.pid === p), io = idx(pid), gioco = T.gioca.includes(pid), e = T.esito, impo = T.impostori.includes(pid), aperto = T.passo === 'esito';
  return {
    imp: T.imp, fase: T.fase, passo: T.passo, k: T.k, resta: T.scade ? Math.max(0, T.scade - t) : 0, io, coda: T.coda.length, inCoda: T.coda.includes(pid) || io >= 0 && T.fase === 'gioco' && !gioco,
    manche: T.manche, giro: T.giro || 1, quanti: T.impostori.length,
    posti: T.posti.map(p => ({ nome: nome(T, p.pid), via: p.via, punti: T.conti[p.pid].punti || 0, sorsi: T.conti[p.pid].sorsi || 0, fatto: T.passo === 'voto' ? !!T.voti[p.pid] : T.pronti.includes(p.pid) })),
    turno: T.fase === 'gioco' && T.passo === 'indizi' ? idx(T.ordine[T.turno]) : -1,
    ruolo: T.fase !== 'gioco' || T.passo === 'attesa' || !gioco ? null : impo ? { impostore: true, cat: T.imp.aiuto ? PAROLE[T.cat][0] : '' } : { impostore: false, parola: T.parola, cat: PAROLE[T.cat][0] },
    indizi: T.indizi.map(x => ({ chi: nome(T, x.pid), i: idx(x.pid), giro: x.giro, testo: x.testo })),
    pronto: T.pronti.includes(pid), votato: T.voti[pid] ? idx(T.voti[pid]) : -1,
    preso: T.passo === 'indovina' ? idx(T.preso) : -1, opzioni: T.passo === 'indovina' && T.preso === pid ? T.opzioni : [],
    esito: aperto && e ? { ...e, impostori: e.impostori.map(p => nome(T, p)), preso: e.preso ? nome(T, e.preso) : '', beve: e.beve.map(([p, n]) => [nome(T, p), n]), punti: Object.entries(e.punti || {}).map(([p, n]) => [nome(T, p), n]), voti: Object.entries(e.voti || {}).map(([a, b]) => [nome(T, a), nome(T, b)]) } : null,
    ultima: T.imp.manche > 0 && T.manche >= T.imp.manche
  };
}
