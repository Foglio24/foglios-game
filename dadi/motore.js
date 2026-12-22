// Bugiardo con i dadi: ognuno vede solo i suoi. Si rilancia, oppure si dà del bugiardo a chi ha parlato prima.
// Motore puro: niente pagina, rete o orologio.
import { pulitore, aCaso, vai, sedie } from '../comune/base.js?v=2';
export const MINIMO = 2, POSTI = 8;
export const SCELTE = { dadi: [3, 4, 5], jolly: [true, false], tempo: [20, 40, 90], sorsi: [true, false] };
export const IMP = { dadi: 5, jolly: true, tempo: 40, sorsi: true };
export const TEMPI = { lancio: 2200, scopre: 14000, assente: 2500 };
export const pulisciImp = pulitore(IMP, SCELTE);
const S = sedie(() => POSTI, () => ({ sorsi: 0, vinte: 0 }));

export const creaTavolo = imp => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', passo: '', scade: 0, k: 0, mano: 0, posti: [], coda: [], conti: {}, turno: 0, detto: null, pronti: [], fuori: [] });
const nome = (T, p) => T.conti[p.pid]?.nome || '';
export const totale = T => T.posti.reduce((s, p) => s + (p.dadi?.length || 0), 0);
const uguali = (T, f) => T.posti.reduce((s, p) => s + p.dadi.filter(d => d === f || T.imp.jolly && d === 1).length, 0);
const tempo = (T, t) => t + (T.posti[T.turno].via ? TEMPI.assente : T.imp.tempo * 1000);
const dopo = (T, i) => { do i = (i + 1) % T.posti.length; while (!T.posti[i].n); return i };

// chi rientra nel suo turno ha di nuovo il tempo per giocare
export function siede(T, pid, n, t = 0) { const p = T.posti.find(x => x.pid === pid), era = p?.via; S.siede(T, pid, n); if (era && t && T.fase === 'gioco' && T.passo === 'gioca' && T.posti[T.turno] === p) T.scade = tempo(T, t) }
export function esce(T, pid, t) { const p = S.esce(T, pid); if (!p) return; if (T.passo === 'gioca' && T.posti[T.turno] === p) T.scade = Math.min(T.scade, t + TEMPI.assente); if (T.passo === 'scopre') pronti(T, t) }
export const imposta = (T, imp) => { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.k++; return true };
export function inizia(T, t = 0) {
  if (T.fase !== 'sala' || T.posti.length < MINIMO) return false;
  S.pulisciConti(T, () => ({ sorsi: 0 })); T.posti = T.posti.map(p => ({ pid: p.pid, via: false, n: T.imp.dadi, dadi: [] }));
  T.fase = 'gioco'; T.mano = 0; T.fuori = []; T.turno = aCaso(T.posti.length); lancia(T, t); return true;
}
export const ricomincia = T => { T.detto = null; return S.allaSala(T) };
export function termina(T) {
  if (T.fase !== 'gioco') return false;
  const v = T.posti.filter(p => p.n).sort((a, b) => a.n - b.n); T.fuori.push(...v.map(p => p.pid)); chiudi(T); return true;
}
function chiudi(T) { const w = T.fuori.at(-1); if (T.conti[w]) T.conti[w].vinte++; T.fase = 'fine'; T.passo = ''; T.scade = 0; T.k++ }

function lancia(T, t) {
  T.mano++; T.detto = null; T.storia = []; T.pronti = []; T.esito = null;
  for (const p of T.posti) p.dadi = Array.from({ length: p.n }, () => aCaso(6) + 1).sort();
  vai(T, 'lancio', TEMPI.lancio, t);
}
export const vale = (T, q, f) => Number.isInteger(q) && Number.isInteger(f) && f >= 1 && f <= 6 && q >= 1 && q <= totale(T) && (!T.detto || q > T.detto.q || q === T.detto.q && f > T.detto.f);
function dice(T, q, f, t) { T.detto = { q, f, i: T.turno }; T.storia.push(T.detto); T.turno = dopo(T, T.turno); vai(T, 'gioca', 1, t); T.scade = tempo(T, t) }
function dubita(T, t) {
  const d = T.detto, veri = uguali(T, d.f), perde = veri >= d.q ? T.turno : d.i, p = T.posti[perde];
  p.n--; const sorsi = p.n ? 1 : 3; T.conti[p.pid].sorsi += sorsi; if (!p.n) T.fuori.push(p.pid);
  T.esito = { ...d, veri, perde, chi: T.turno, sorsi, fuori: !p.n }; T.pronti = []; vai(T, 'scopre', TEMPI.scopre, t);
}
function dopoScopre(T, t) {
  const vivi = T.posti.filter(p => p.n); if (vivi.length < 2) { T.fuori.push(...vivi.map(p => p.pid)); return chiudi(T) }
  T.turno = T.posti[T.esito.perde].n ? T.esito.perde : dopo(T, T.esito.perde); lancia(T, t);
}
const pronti = (T, t) => { if (T.posti.every(p => p.via || T.pronti.includes(p.pid))) dopoScopre(T, t) };
// Chi non risponde in tempo: dubita se la puntata è poco credibile, altrimenti rilancia di poco.
function daSola(T, t) {
  const p = T.posti[T.turno], conto = f => p.dadi.filter(d => d === f || T.imp.jolly && d === 1).length, altri = totale(T) - p.n, d = T.detto;
  if (!d) { const f = [2, 3, 4, 5, 6].sort((a, b) => conto(b) - conto(a))[0]; return dice(T, Math.max(1, conto(f)), f, t) }
  if (d.q > conto(d.f) + altri * (T.imp.jolly && d.f > 1 ? 1 / 3 : 1 / 6) + .8) return dubita(T, t);
  if (d.f < 6) return dice(T, d.q, d.f + 1, t);
  return d.q < totale(T) ? dice(T, d.q + 1, 2, t) : dubita(T, t);
}
export function azione(T, pid, d, t) {
  const i = T.posti.findIndex(p => p.pid === pid); if (T.fase !== 'gioco' || i < 0) return false;
  if (d.a === 'avanti' && T.passo === 'scopre') { if (T.pronti.includes(pid)) return false; T.pronti.push(pid); pronti(T, t); return true }
  if (T.passo !== 'gioca' || T.turno !== i || d.k !== T.k) return false;
  if (d.a === 'rilancia' && vale(T, d.q, d.f)) { dice(T, d.q, d.f, t); return true }
  if (d.a === 'bugiardo' && T.detto) { dubita(T, t); return true }
  return false;
}
export function passo(T, t) {
  if (T.fase !== 'gioco' || !T.scade || t < T.scade) return false;
  if (T.passo === 'lancio') { vai(T, 'gioca', 1, t); T.scade = tempo(T, t) } else if (T.passo === 'gioca') daSola(T, t); else dopoScopre(T, t);
  return true;
}
export function riprendi(T, t) {
  T.coda = []; if (T.fase !== 'gioco') { T.posti = []; if (T.fase === 'fine') S.allaSala(T); return T }
  for (const p of T.posti) p.via = true; if (T.scade) T.scade = t + 15000; return T;
}
export function vista(T, pid, t) {
  const io = T.posti.findIndex(p => p.pid === pid), aperto = T.passo === 'scopre', gioco = T.fase === 'gioco';
  return {
    imp: T.imp, fase: T.fase, passo: T.passo, k: T.k, mano: T.mano, resta: T.scade ? Math.max(0, T.scade - t) : 0, io, coda: T.coda.length, inCoda: T.coda.includes(pid),
    posti: T.posti.map((p, i) => ({ nome: nome(T, p), via: p.via, n: gioco ? p.n : 0, dadi: aperto && p.dadi ? p.dadi : [], sorsi: T.conti[p.pid].sorsi || 0, fatto: aperto && T.pronti.includes(p.pid) })),
    miei: gioco && io >= 0 ? T.posti[io].dadi : [], tutti: gioco ? totale(T) : 0, turno: gioco && T.passo === 'gioca' ? T.turno : -1, detto: T.detto, storia: (T.storia || []).slice(-6),
    esito: aperto ? T.esito : null, pronto: T.pronti.includes(pid), classifica: T.fase === 'fine' ? [...T.fuori].reverse().map(p => ({ nome: T.conti[p]?.nome || '', sorsi: T.conti[p]?.sorsi || 0 })) : []
  };
}
