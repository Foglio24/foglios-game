// Sette e mezzo contro il banco, che gioca da solo. Motore puro: niente pagina, rete o orologio.
// Ognuno riceve una carta coperta, la guarda e punta; poi a turno chiede carta o sta.
// Da 1 a 7 le carte valgono il loro numero, le figure mezzo. Il re di denari, se è la matta, vale quello che serve.
import { mazzoItaliano, pulitore, val } from '../comune/base.js?v=2';

export const POSTI = 7, BANCO_STA = 5;
export const TEMPI = { assente: 3000, banco: 1100, esito: 4500 };
export const SCELTE = {
  fiches: [500, 1000, 2000, 5000],
  puntate: ['10-500', '10-1000', '50-2000', '100-5000'],
  pari: ['banco', 'pari'],
  matta: [true, false],
  tempo: [15, 25, 45],
  ricarica: [true, false]
};
export const IMP = { fiches: 1000, puntate: '10-500', pari: 'banco', matta: true, tempo: 25, ricarica: true };
export const pulisciImp = pulitore(IMP, SCELTE);
const lim = T => { const [min, max] = T.imp.puntate.split('-').map(Number); return { min, max } };
const conto = (T, pid) => T.conti[pid], seduto = (T, pid) => T.posti.find(p => p.pid === pid);

// si conta a mezzi, così non ci sono virgole di mezzo
export function valore(carte, matta) {
  const jolly = matta && carte.includes('10d');
  let h = carte.reduce((s, c) => s + (jolly && c === '10d' ? 0 : val(c) > 7 ? 1 : val(c) * 2), 0);
  if (jolly) h += [14, 12, 10, 8, 6, 4, 2, 1].find(x => h + x <= 15) || 1;
  return h / 2;
}
const vale = (T, carte) => valore(carte, T.imp.matta);

export const creaTavolo = imp => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', scade: 0, k: 0, mano: 1, mazzo: [], banco: { carte: [], coperta: true }, posti: [], coda: [], turno: -1, conti: {} });
const pesca = T => { if (!T.mazzo.length) T.mazzo = mazzoItaliano(); return T.mazzo.pop() };
const nuovoPosto = (T, pid) => ({ pid, via: false, puntata: 0, carte: T.fase === 'puntate' ? [pesca(T)] : [], stato: '', esito: '', netto: 0 });
const riempi = T => { while (T.coda.length && T.posti.length < POSTI) T.posti.push(nuovoPosto(T, T.coda.shift())) };
const inizio = T => ({ fiches: T.imp.fiches, ultima: Math.max(lim(T).min, 50) });

export function siede(T, pid, nome, t = 0) {
  (T.conti[pid] ||= inizio(T)).nome = nome;
  const p = seduto(T, pid); if (p) { if (p.via && t && T.fase === 'gioco' && T.posti[T.turno] === p) T.scade = t + T.imp.tempo * 1000; p.via = false; return }
  if (!T.coda.includes(pid)) T.coda.push(pid);
  if (T.fase === 'puntate' && T.posti.length >= POSTI) T.posti = T.posti.filter(x => !x.via || x.puntata);
  if (T.fase === 'puntate' || T.fase === 'sala') riempi(T);
}
export function esce(T, pid, t) {
  T.coda = T.coda.filter(x => x !== pid);
  const p = seduto(T, pid); if (!p) return;
  if (T.fase === 'sala') { T.posti = T.posti.filter(x => x !== p); riempi(T); return }
  // anche mentre si punta il posto resta, con la sua carta: uscire e rientrare non ne fa pescare un'altra
  p.via = true;
  if (T.posti[T.turno] === p) T.scade = Math.min(T.scade, t + TEMPI.assente);
}

function gioca(T, t) {
  for (const p of T.posti) if (p.puntata) { p.stato = 'gioca'; conto(T, p.pid).ultima = p.puntata }
  T.banco = { carte: [pesca(T)], coperta: true }; T.fase = 'gioco'; avanza(T, t);
}
function avanza(T, t) {
  T.k++; T.turno = T.posti.findIndex(p => p.stato === 'gioca');
  if (T.turno >= 0) { T.scade = t + (T.posti[T.turno].via ? TEMPI.assente : T.imp.tempo * 1000); return }
  T.fase = 'banco'; T.scade = t + TEMPI.banco;
}
const puoRicaricare = (T, p) => T.imp.ricarica && T.fase !== 'sala' && conto(T, p.pid).fiches + (T.fase === 'puntate' ? p.puntata : 0) < lim(T).min && (T.fase === 'esito' || !p.stato);

export function azione(T, pid, d, t) {
  const p = seduto(T, pid), c = conto(T, pid); if (!p || !c) return false;
  if (d.a === 'ricarica') { if (!puoRicaricare(T, p)) return false; c.fiches += T.imp.fiches; return true }
  if (d.a === 'punta') {
    const { min, max } = lim(T), n = Number(d.n), disp = c.fiches + p.puntata;
    // la puntata si può alzare o abbassare, non togliere: la carta l'ha già vista
    if (T.fase !== 'puntate' || !Number.isInteger(n) || n % 10 || n < min || n > Math.min(max, disp)) return false;
    c.fiches = disp - n; p.puntata = n; return true;
  }
  if (T.fase !== 'gioco' || T.posti[T.turno] !== p || d.k !== T.k) return false;
  if (d.a === 'stai') p.stato = 'sta';
  else if (d.a === 'carta') { p.carte.push(pesca(T)); const x = vale(T, p.carte); if (x > 7.5) p.stato = 'sballa'; else if (x === 7.5) p.stato = 'sta' }
  else return false;
  avanza(T, t); return true;
}

function paga(T, t) {
  const b = vale(T, T.banco.carte);
  for (const p of T.posti) {
    if (!p.stato) continue;
    const h = vale(T, p.carte), due = h === 7.5 && p.carte.length === 2; let torna = 0;
    if (p.stato === 'sballa') p.esito = 'sballa';
    else if (b > 7.5 || h > b) { p.esito = due ? 'doppio' : 'vince'; torna = p.puntata * (due ? 3 : 2) }
    else if (h === b && T.imp.pari === 'pari') { p.esito = 'pari'; torna = p.puntata }
    else p.esito = 'perde';
    p.netto = torna - p.puntata; conto(T, p.pid).fiches += torna;
  }
  T.fase = 'esito'; T.scade = t + TEMPI.esito; T.k++;
}
function nuovaMano(T) {
  T.fase = 'puntate'; T.scade = 0; T.turno = -1; T.mazzo = mazzoItaliano(); T.banco = { carte: [], coperta: true }; T.mano++; T.k++;
  T.posti = T.posti.filter(p => !p.via).map(p => nuovoPosto(T, p.pid)); riempi(T);
}

export function passo(T, t) {
  const scaduto = t >= T.scade, { min } = lim(T);
  if (T.fase === 'puntate') {
    if (T.fermo) { if (t < T.fermo && T.posti.some(p => p.via)) return false; T.fermo = 0 }
    if (!T.posti.some(p => p.puntata)) { if (!T.scade) return false; T.scade = 0; return true }
    if (T.posti.every(p => p.puntata || p.via || conto(T, p.pid).fiches < min)) { gioca(T, t); return true }
    if (!T.scade) { T.scade = t + T.imp.tempo * 1000 + 5000; return true }
    if (!scaduto) return false;
    // chi non ha deciso punta il minimo: altrimenti con una carta brutta basterebbe non rispondere
    for (const p of T.posti) { const c = conto(T, p.pid); if (!p.puntata && !p.via && c.fiches >= min) { p.puntata = min; c.fiches -= min } }
    gioca(T, t); return true;
  }
  if (T.fase === 'sala' || !scaduto) return false;
  if (T.fase === 'gioco') { T.posti[T.turno].stato = 'sta'; avanza(T, t); return true }
  if (T.fase === 'banco') {
    T.k++; T.scade = t + TEMPI.banco;
    if (T.banco.coperta) { T.banco.coperta = false; return true }
    if (T.posti.some(p => p.stato === 'sta') && vale(T, T.banco.carte) < BANCO_STA) { T.banco.carte.push(pesca(T)); return true }
    paga(T, t); return true;
  }
  if (T.fase === 'esito') { nuovaMano(T); return true }
  return false;
}

export function imposta(T, imp) { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.k++; return true }
export function inizia(T) {
  if (T.fase !== 'sala' || !T.posti.length) return false;
  const dentro = new Set([...T.posti.map(p => p.pid), ...T.coda]);
  for (const pid of Object.keys(T.conti)) if (!dentro.has(pid)) delete T.conti[pid];
  for (const c of Object.values(T.conti)) Object.assign(c, inizio(T));
  T.mano = 0; nuovaMano(T); return true;
}
export function ricomincia(T) {
  if (T.fase === 'puntate') for (const p of T.posti) conto(T, p.pid).fiches += p.puntata;
  T.fase = 'sala'; T.scade = 0; T.turno = -1; T.banco = { carte: [], coperta: true }; T.k++;
  T.posti = T.posti.filter(p => !p.via).map(p => nuovoPosto(T, p.pid)); riempi(T); return true;
}
export function riprendi(T, t) {
  T.coda = [];
  if (T.fase === 'sala') { T.posti = []; return T }
  for (const p of T.posti) p.via = true;
  if (T.fase === 'puntate') { T.fermo = t + 15000; T.scade = 0 } else T.scade = t + 15000;
  return T;
}

export function vista(T, pid, t) {
  const io = T.posti.findIndex(p => p.pid === pid), p = T.posti[io], c = conto(T, pid), { min, max } = lim(T);
  const mio = T.fase === 'gioco' && io >= 0 && T.turno === io, scoperte = T.banco.coperta ? [] : T.banco.carte;
  return {
    imp: T.imp, min, max, fase: T.fase, mano: T.mano, k: T.k, resta: T.scade ? Math.max(0, T.scade - t) : 0,
    banco: { carte: T.banco.carte.map(x => T.banco.coperta ? null : x), tot: scoperte.length ? vale(T, scoperte) : 0 },
    posti: T.posti.map((x, i) => {
      // la prima carta degli altri resta coperta finché non sballano o non si scopre il banco
      const vedo = i === io || x.stato === 'sballa' || x.stato && T.fase === 'esito', ap = vedo ? x.carte : x.carte.slice(1), k = conto(T, x.pid);
      return { nome: k.nome, fiches: k.fiches, via: x.via, puntata: x.puntata, stato: x.stato, esito: x.esito, netto: x.netto, carte: x.carte.map((y, j) => vedo || j ? y : null), tot: ap.length ? vale(T, ap) : 0, parziale: !vedo };
    }),
    turno: T.fase === 'gioco' ? T.turno : -1, io, coda: T.coda.length, inCoda: T.coda.includes(pid), ultima: c?.ultima || 0,
    puo: p ? { punta: T.fase === 'puntate', ricarica: puoRicaricare(T, p), finito: !T.imp.ricarica && T.fase === 'puntate' && !p.puntata && c.fiches < min, carta: mio } : {}
  };
}
