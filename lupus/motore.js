// Lupus in fabula: il narratore è il sito. Motore puro: niente pagina, rete o orologio.
// Ognuno riceve solo ciò che il suo ruolo può sapere. Di notte tutti toccano un nome, anche i villici:
// così guardando gli altri non si capisce chi sta agendo davvero.
import { pulitore, caso, mescola, vai, sedie } from '../comune/base.js?v=2';
import * as R from './racconti.js?v=1';
export const MINIMO = 6, POSTI = 16;
export const SCELTE = { lupi: [0, 1, 2, 3], ruoli: ['base', 'tutti'], giorno: [60, 120, 180, 300], notte: [30, 45, 60], svela: [true, false], sorsi: [true, false] };
export const IMP = { lupi: 0, ruoli: 'base', giorno: 120, notte: 45, svela: true, sorsi: true };
export const TEMPI = { ruolo: 30000, alba: 12000, voto: 45000, condanna: 12000, cacciatore: 25000, sparito: 90000 };
export const SORSI = { muore: 1, perde: 3 };
export const pulisciImp = pulitore(IMP, SCELTE);
const S = sedie(() => POSTI, () => ({ vinte: 0, sorsi: 0 }));

export const creaTavolo = imp => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', passo: '', scade: 0, k: 0, notte: 0, posti: [], coda: [], conti: {}, ruoli: {}, vivi: [], scelte: {}, voti: {}, pronti: [], visti: {}, racconto: '', morti: [] });
export const quantiLupi = (n, scelti) => Math.min(scelti || (n <= 7 ? 1 : n <= 11 ? 2 : 3), Math.max(1, Math.floor((n - 1) / 3)));
const posto = (T, pid) => T.posti.find(p => p.pid === pid), nome = (T, pid) => T.conti[pid]?.nome || '';
const vivo = (T, pid) => T.vivi.includes(pid), svegli = T => T.vivi.filter(x => !posto(T, x)?.via);
const lupi = T => T.vivi.filter(x => T.ruoli[x] === 'lupo');
const di = (T, frasi, pid) => caso(frasi).replaceAll('X', () => nome(T, pid));

export function siede(T, pid, n) { S.siede(T, pid, n); const p = posto(T, pid); if (p) p.da = 0 }
export function esce(T, pid, t) { const p = S.esce(T, pid); if (p) { p.da = t; controlla(T, t) } }
export const imposta = (T, imp) => { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.k++; return true };
export function inizia(T, t = 0) {
  if (T.fase !== 'sala' || T.posti.length < MINIMO) return false;
  const dentro = new Set([...T.posti.map(p => p.pid), ...T.coda]);
  for (const pid of Object.keys(T.conti)) if (!dentro.has(pid)) delete T.conti[pid];
  const pids = T.posti.map(p => p.pid), n = pids.length, carte = [...Array(quantiLupi(n, T.imp.lupi)).fill('lupo'), 'veggente', 'guardia'];
  if (T.imp.ruoli === 'tutti') { carte.push('cacciatore'); if (n >= 8) carte.push('matto') }
  while (carte.length < n) carte.push('villico');
  const m = mescola(carte); T.ruoli = Object.fromEntries(pids.map((p, i) => [p, m[i]]));
  Object.assign(T, { fase: 'gioco', vivi: [...pids], notte: 0, scelte: {}, voti: {}, pronti: [], visti: {}, morti: [], protetto: null, esito: null, racconto: '', fuga: '', ultimo: null, cacciatore: null });
  vai(T, 'ruolo', TEMPI.ruolo, t); return true;
}
export const ricomincia = T => { T.ruoli = {}; T.vivi = []; T.morti = []; T.scelte = {}; T.visti = {}; return S.allaSala(T) };
export function termina(T) { if (T.fase !== 'gioco') return false; T.fase = 'fine'; T.passo = ''; T.scade = 0; T.esito = { chi: 'nessuno' }; T.k++; return true }

function notte(T, t) { T.notte++; T.scelte = {}; T.pronti = []; T.racconto = `${caso(R.NOTTE)} ${caso(R.NOTTE2)}`; vai(T, 'notte', T.imp.notte * 1000, t) }
function muore(T, pid, come) {
  T.vivi = T.vivi.filter(x => x !== pid); T.morti.push({ pid, come, notte: T.notte });
  if (T.imp.sorsi) T.conti[pid].sorsi += SORSI.muore;
}
const conta = voti => { const c = {}; for (const x of voti) c[x] = (c[x] || 0) + 1; const m = Math.max(0, ...Object.values(c)); return { c, primi: Object.keys(c).filter(x => c[x] === m) } };
function alba(T, t) {
  const L = lupi(T), { primi } = conta(L.map(x => T.scelte[x]).filter(Boolean)), vittima = primi.length ? caso(primi) : null;
  const g = T.vivi.find(x => T.ruoli[x] === 'guardia'), scudo = g && T.scelte[g] || null; T.protetto = scudo;
  const colpito = vittima && vittima !== scudo ? vittima : null;
  T.ultimo = colpito; T.racconto = `${caso(R.ALBA)} ${colpito ? di(T, R.MORTE, colpito) : caso(R.SALVO)}`;
  if (colpito) muore(T, colpito, 'lupi');
  T.dopo = 'giorno'; T.pronti = []; vai(T, 'alba', TEMPI.alba, t);
}
function voto(T, tra, t) { T.voti = {}; T.fuga = ''; T.tra = tra; vai(T, 'voto', TEMPI.voto, t) }
function spoglio(T, t) {
  const { c, primi } = conta(Object.values(T.voti)); T.spoglio = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([p, n]) => [p, n]);
  if (primi.length > 1 && !T.tra) { T.racconto = 'Voti pari: si rivota tra i più votati.'; return voto(T, primi, t) }
  const via = primi.length === 1 ? primi[0] : null; T.ultimo = via;
  T.racconto = via ? di(T, R.CONDANNA, via) : caso(R.NESSUNO);
  if (via) muore(T, via, 'piazza');
  T.dopo = 'notte'; T.pronti = []; vai(T, 'condanna', TEMPI.condanna, t);
}
// dopo una morte: il cacciatore spara, si guarda se qualcuno ha vinto, poi si continua
function prosegui(T, t) {
  const u = T.ultimo; T.ultimo = null;
  if (u && T.ruoli[u] === 'matto' && T.passo === 'condanna') return finita(T, 'matto', u);
  if (u && T.ruoli[u] === 'cacciatore' && !posto(T, u)?.via && T.vivi.length > 1) { T.cacciatore = u; return vai(T, 'cacciatore', TEMPI.cacciatore, t) }
  if (vinto(T)) return;
  if (T.dopo === 'giorno') { T.pronti = []; T.tra = null; vai(T, 'giorno', T.imp.giorno * 1000, t) } else notte(T, t);
}
function vinto(T) {
  const L = lupi(T).length; if (!L) { finita(T, 'villaggio'); return true }
  if (L * 2 >= T.vivi.length) { finita(T, 'lupi'); return true } return false;
}
const squadra = r => r === 'lupo' ? 'lupi' : r === 'matto' ? 'matto' : 'villaggio';
function finita(T, chi) {
  for (const [pid, r] of Object.entries(T.ruoli)) { const c = T.conti[pid]; if (!c) continue; if (squadra(r) === chi) c.vinte++; else if (T.imp.sorsi) c.sorsi += SORSI.perde }
  T.esito = { chi }; T.fase = 'fine'; T.passo = ''; T.scade = 0; T.k++;
}
function spara(T, pid, t) {
  T.racconto = pid ? di(T, R.COLPO, pid) : 'Il cacciatore non fa in tempo a sparare.'; if (pid) muore(T, pid, 'cacciatore');
  T.cacciatore = null; T.ultimo = null; T.pronti = []; vai(T, 'sparo', 7000, t);
}
// si va avanti appena hanno agito tutti quelli che ci sono
function controlla(T, t) {
  if (T.fase !== 'gioco') return; const s = svegli(T); if (!s.length) return;
  if (T.passo === 'ruolo' && s.every(x => T.pronti.includes(x))) notte(T, t);
  else if (T.passo === 'notte' && s.every(x => T.scelte[x])) alba(T, t);
  else if (T.passo === 'giorno' && T.pronti.filter(x => s.includes(x)).length * 2 > s.length) voto(T, null, t);
  else if (T.passo === 'voto' && s.every(x => T.voti[x])) spoglio(T, t);
  else if (['alba', 'condanna', 'sparo'].includes(T.passo) && s.every(x => T.pronti.includes(x))) prosegui(T, t);
}
// chi si può toccare adesso
export function bersagli(T, pid) {
  if (T.passo === 'cacciatore') return T.cacciatore === pid ? T.vivi : [];
  if (!vivo(T, pid)) return [];
  if (T.passo === 'voto') return (T.tra || T.vivi).filter(x => x !== pid && vivo(T, x));
  if (T.passo !== 'notte' || T.scelte[pid]) return [];
  const r = T.ruoli[pid];
  if (r === 'lupo') return T.vivi.filter(x => T.ruoli[x] !== 'lupo');
  if (r === 'guardia') return T.vivi.filter(x => x !== T.protetto);
  // se li ha già visti tutti ne tocca uno qualsiasi: restare l'unico fermo lo farebbe scoprire
  if (r === 'veggente') { const l = T.vivi.filter(x => x !== pid && !T.visti[x]); if (l.length) return l }
  return T.vivi.filter(x => x !== pid);
}
export function azione(T, pid, d, t) {
  if (T.fase !== 'gioco') return false;
  if (d.a === 'pronto') {
    if (!vivo(T, pid) || !['ruolo', 'alba', 'giorno', 'condanna', 'sparo'].includes(T.passo) || T.pronti.includes(pid) || d.k !== T.k) return false;
    T.pronti.push(pid); controlla(T, t); return true;
  }
  if (d.a === 'scegli') {
    const x = T.posti[d.chi]?.pid; if (d.k !== T.k || !x || !bersagli(T, pid).includes(x)) return false;
    if (T.passo === 'cacciatore') { spara(T, x, t); return true }
    if (T.passo === 'voto') { if (T.voti[pid]) return false; T.voti[pid] = x }
    else { T.scelte[pid] = x; if (T.ruoli[pid] === 'veggente') T.visti[x] = T.ruoli[x] === 'lupo' ? 'lupo' : 'buono' }
    controlla(T, t); return true;
  }
  return false;
}
export function passo(T, t) {
  if (T.fase !== 'gioco') return false;
  // chi è sparito da un minuto e mezzo lascia il villaggio, se no la partita si blocca su di lui
  const via = ['notte', 'giorno'].includes(T.passo) && svegli(T).length && T.posti.find(p => p.via && p.da && t - p.da > TEMPI.sparito && vivo(T, p.pid));
  if (via) { muore(T, via.pid, 'fuga'); T.fuga = di(T, R.FUGA, via.pid); delete T.scelte[via.pid]; for (const x in T.scelte) if (T.scelte[x] === via.pid) delete T.scelte[x]; T.k++; if (!vinto(T)) controlla(T, t); return true }
  if (!T.scade || t < T.scade) return false;
  if (T.passo === 'ruolo') notte(T, t);
  else if (T.passo === 'notte') alba(T, t);
  else if (T.passo === 'giorno') voto(T, null, t);
  else if (T.passo === 'voto') spoglio(T, t);
  else if (T.passo === 'cacciatore') spara(T, null, t);
  else prosegui(T, t);
  return true;
}
export function riprendi(T, t) {
  T.coda = []; if (T.fase !== 'gioco') { T.posti = []; if (T.fase === 'fine') S.allaSala(T); return T }
  for (const p of T.posti) { p.via = true; p.da = t }
  if (T.scade) T.scade = Math.max(T.scade, t + 30000);
  return T;
}

export function vista(T, pid, t) {
  const idx = p => T.posti.findIndex(x => x.pid === p), io = idx(pid), r = T.ruoli[pid] || null, v = vivo(T, pid), fine = T.fase === 'fine';
  const gioca = T.fase !== 'sala' && !!r, lupo = r === 'lupo', spirito = gioca && !v;
  // chi è morto vede tutto, ma il cacciatore solo dopo aver sparato
  const vede = spirito && T.ultimo !== pid && T.cacciatore !== pid;
  const morto = Object.fromEntries(T.morti.map(m => [m.pid, m]));
  const palese = p => fine || vede || p === pid || lupo && T.ruoli[p] === 'lupo' || T.imp.svela && !!morto[p];
  return {
    imp: T.imp, fase: T.fase, passo: T.passo, k: T.k, resta: T.scade ? Math.max(0, T.scade - t) : 0, io, coda: T.coda.length, inCoda: T.coda.includes(pid), notte: T.notte,
    posti: T.posti.map(p => ({
      nome: nome(T, p.pid), via: p.via, vivo: T.fase === 'sala' || vivo(T, p.pid), ruolo: palese(p.pid) ? T.ruoli[p.pid] || '' : '', vinte: T.conti[p.pid].vinte, sorsi: T.conti[p.pid].sorsi,
      visto: r === 'veggente' ? T.visti[p.pid] || '' : '', come: morto[p.pid]?.come || '',
      // i lupi vedono la scelta del branco; che gli altri abbiano già scelto lo vedono tutti
      fatto: T.passo === 'voto' ? !!T.voti[p.pid] : T.passo === 'notte' ? !!T.scelte[p.pid] : T.pronti.includes(p.pid)
    })),
    ruolo: r, vivo: v, spirito, racconto: T.passo === 'ruolo' ? '' : T.racconto, fuga: T.fuga || '',
    puoi: T.fase === 'gioco' ? bersagli(T, pid).map(idx).filter(i => i >= 0) : [], pronto: T.pronti.includes(pid),
    scelta: T.passo === 'voto' ? T.voti[pid] ? idx(T.voti[pid]) : -1 : T.passo === 'notte' && T.scelte[pid] ? idx(T.scelte[pid]) : -1,
    branco: lupo && T.passo === 'notte' ? lupi(T).filter(x => x !== pid).map(x => ({ chi: nome(T, x), scelta: T.scelte[x] ? idx(T.scelte[x]) : -1 })) : [],
    scoperto: r === 'veggente' && T.passo === 'notte' && T.scelte[pid] ? T.visti[T.scelte[pid]] : '', protetto: r === 'guardia' && T.protetto ? idx(T.protetto) : -1,
    ballottaggio: T.passo === 'voto' && !!T.tra, spoglio: T.passo === 'condanna' ? (T.spoglio || []).map(([p, n]) => [nome(T, p), n]) : [],
    ultimo: ['alba', 'condanna'].includes(T.passo) && T.ultimo ? { chi: nome(T, T.ultimo), ruolo: T.imp.svela || fine || vede || T.ultimo === pid ? T.ruoli[T.ultimo] : '' } : null,
    cacciatore: T.passo === 'cacciatore' ? idx(T.cacciatore) : -1, esito: T.esito,
    conteggio: T.fase === 'gioco' ? { vivi: T.vivi.length, lupi: Object.values(T.ruoli).filter(x => x === 'lupo').length } : null
  };
}
