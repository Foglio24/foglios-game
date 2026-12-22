// Obbligo, verità o non ho mai: motore puro, senza rete né pagina.
// Chi ha il turno sceglie verità, obbligo oppure «non ho mai» (che vale per tutti).
// Verità fatta: 1 punto. Obbligo fatto: 2 punti. Chi passa beve (o fa una penitenza).
// A «non ho mai» chi l'ha fatto beve un sorso. Alla fine: classifica dei più coraggiosi e di chi ha bevuto di più.
import CARTE from './carte.js?v=3';

export const POSTI = 16;
export const TEMPI = { scegli: 30000, nhm: 30000, esito: 6000, assente: 3000 };
export const SORSI = { verita: 2, obbligo: 3, nonhomai: 1 };
export const PUNTI = { verita: 1, obbligo: 2 };
export const SCELTE = {
  tipi: ['tutti', 'vo', 'nhm'],
  tono: ['soft', 'festa', 'hot', 'soft+festa', 'festa+hot', 'tutti'],
  sorsi: [true, false],
  giri: [3, 5, 10, 0],
  tempo: [60, 90, 120],
  insieme: [true, false]
};
export const IMP = { tipi: 'tutti', tono: 'festa', sorsi: true, giri: 5, tempo: 90, insieme: true };
export const pulisciImp = (x = {}) => Object.fromEntries(Object.entries(IMP).map(([k, d]) => [k, SCELTE[k].includes(x[k]) ? x[k] : d]));
const TONI = { soft: ['soft'], festa: ['festa'], hot: ['hot'], 'soft+festa': ['soft', 'festa'], 'festa+hot': ['festa', 'hot'], tutti: ['soft', 'festa', 'hot'] };
export const TIPI_AMMESSI = { tutti: ['verita', 'obbligo', 'nonhomai'], vo: ['verita', 'obbligo'], nhm: ['nonhomai'] };

// telefono: una sola pagina per tutti (il telefono passa di mano), senza rete
export const creaTavolo = (imp, { telefono = false } = {}) => ({
  v: 2, imp: pulisciImp(imp), telefono, fase: 'sala', posti: [], conti: {}, coda: [],
  turno: -1, giro: 0, mano: 0, cicli: 0, passo: '', carta: null, risposte: {}, esito: null, usate: {}, scade: 0
});
const conto = (T, pid) => T.conti[pid];
const indice = (T, pid) => T.posti.findIndex(p => p.pid === pid);
const presenti = T => T.posti.filter(p => !p.via);
const tocca = T => T.posti[T.turno];
const caso = a => a[Math.floor(Math.random() * a.length)];

export function siede(T, pid, nome, t = 0) {
  nome = String(nome || 'Giocatore').trim().slice(0, 20) || 'Giocatore';
  const c = T.conti[pid] ||= { nome, punti: 0, sorsi: 0, fatti: 0, passati: 0 };
  c.nome = nome;
  const i = indice(T, pid);
  if (i >= 0) {
    const era = T.posti[i].via; T.posti[i].via = false; T.giro++;
    // chi rientra nel suo turno ha di nuovo il tempo per giocare
    if (era && t && T.fase === 'gioco' && i === T.turno && (T.passo === 'scegli' || T.passo === 'carta')) T.scade = t + (T.passo === 'carta' ? T.imp.tempo * 1000 : TEMPI.scegli);
    return true;
  }
  if (T.posti.length >= POSTI) { if (!T.coda.includes(pid)) T.coda.push(pid); T.giro++; return false }
  T.posti.push({ pid, via: false }); T.giro++; return true;
}
export function esce(T, pid, t = 0) {
  T.coda = T.coda.filter(x => x !== pid);
  const i = indice(T, pid); if (i < 0) { T.giro++; return }
  if (T.fase !== 'gioco') { T.posti.splice(i, 1); riempi(T) }
  else {
    T.posti[i].via = true;
    // tocca a lui: si passa oltre senza penalità
    if (i === T.turno && (T.passo === 'scegli' || T.passo === 'carta')) T.scade = Math.min(T.scade, t + TEMPI.assente);
    if (T.passo === 'nhm') chiudiNhm(T, t, false);
  }
  T.giro++;
}
function riempi(T) { while (T.coda.length && T.posti.length < POSTI) T.posti.push({ pid: T.coda.shift(), via: false }) }

/* ---------- carte ---------- */
function pesca(T, tipo) {
  const toni = TONI[T.imp.tono], usate = T.usate[tipo] ||= [];
  const tutte = [];
  for (const tono of toni) (CARTE[tipo]?.[tono] || []).forEach((c, i) => { if (T.imp.insieme || !c.v) tutte.push({ tono, i, c }) });
  if (!tutte.length) return { tipo, tono: toni[0], testo: tipo === 'nonhomai' ? 'Non ho mai giocato a questo gioco.' : 'Racconta una cosa che nessuno qui sa di te.' };
  let libere = tutte.filter(x => !usate.includes(x.tono + x.i));
  if (!libere.length) { usate.length = 0; libere = tutte } // finite le carte: si rimescola
  const x = caso(libere); usate.push(x.tono + x.i);
  let testo = x.c.t;
  if (testo.includes('{altro}')) {
    const altri = presenti(T).filter(p => p !== tocca(T)).map(p => conto(T, p.pid).nome);
    const altro = altri.length ? caso(altri) : 'qualcuno';
    testo = testo.replaceAll('{altro}', () => altro); // sempre la stessa persona, anche se la carta la nomina due volte
  }
  return { tipo, tono: x.tono, testo };
}

/* ---------- turni ---------- */
function apriTurno(T, t) {
  T.carta = null; T.risposte = {}; T.esito = null; T.mano++;
  const tipi = TIPI_AMMESSI[T.imp.tipi];
  if (tipi.length === 1) return scegli(T, tipi[0], t);
  T.passo = 'scegli'; T.scade = t + (tocca(T)?.via ? TEMPI.assente : TEMPI.scegli);
}
function scegli(T, tipo, t) {
  T.carta = pesca(T, tipo);
  if (tipo === 'nonhomai') { T.passo = 'nhm'; T.risposte = {}; T.scade = T.telefono ? 0 : t + TEMPI.nhm } // con un telefono solo si aspetta «Conferma»
  else { T.passo = 'carta'; T.scade = t + (tocca(T)?.via ? TEMPI.assente : T.imp.tempo * 1000) }
}
function chiudiCarta(T, t, fatto, risposta = '', scaduto = false) {
  const p = tocca(T), c = conto(T, p.pid), tipo = T.carta.tipo;
  if (fatto) { c.punti += PUNTI[tipo]; c.fatti++ }
  else { c.sorsi += SORSI[tipo]; c.passati++ }
  T.esito = { tipo, chi: p.pid, fatto, scaduto, risposta: tipo === 'verita' && fatto ? (typeof risposta === 'string' ? risposta : '').trim().slice(0, 200) : '', sorsi: fatto ? 0 : SORSI[tipo], punti: fatto ? PUNTI[tipo] : 0 };
  T.passo = 'esito'; T.scade = t + TEMPI.esito;
}
// conta: false quando il giro si chiude perché è uscito qualcuno e hanno risposto tutti gli altri
function chiudiNhm(T, t, scaduto = true) {
  const vivi = presenti(T);
  if (!scaduto && vivi.some(p => !(p.pid in T.risposte))) return;
  const si = vivi.filter(p => T.risposte[p.pid]).map(p => p.pid);
  for (const pid of si) conto(T, pid).sorsi += SORSI.nonhomai;
  T.esito = { tipo: 'nonhomai', chi: tocca(T)?.pid, si, sorsi: SORSI.nonhomai };
  T.passo = 'esito'; T.scade = t + TEMPI.esito;
}
function prossimo(T, t) {
  if (!presenti(T).length) { T.passo = 'attesa'; T.scade = 0; return }
  let i = T.turno;
  do { i = (i + 1) % T.posti.length; if (i === 0) T.cicli++ } while (T.posti[i].via && i !== T.turno);
  if (T.imp.giri && T.cicli >= T.imp.giri) return finisci(T);
  T.turno = i; apriTurno(T, t);
}
function finisci(T) { Object.assign(T, { fase: 'fine', passo: '', scade: 0, carta: null, risposte: {} }); T.giro++ }

/* ---------- comandi di chi ha creato il tavolo ---------- */
export function imposta(T, imp) { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.giro++; return true }
export function inizia(T, t) {
  if (T.fase !== 'sala' || T.posti.length < 2) return false;
  const dentro = new Set([...T.posti.map(p => p.pid), ...T.coda]);
  for (const pid of Object.keys(T.conti)) if (!dentro.has(pid)) delete T.conti[pid];
  for (const c of Object.values(T.conti)) Object.assign(c, { punti: 0, sorsi: 0, fatti: 0, passati: 0 });
  Object.assign(T, { fase: 'gioco', turno: 0, cicli: 0, mano: 0, usate: {} });
  apriTurno(T, t); T.giro++; return true;
}
export function ricomincia(T) {
  T.posti = T.posti.filter(p => !p.via); riempi(T);
  Object.assign(T, { fase: 'sala', passo: '', turno: -1, carta: null, risposte: {}, esito: null, scade: 0 }); T.giro++; return true;
}
export function termina(T) { if (T.fase !== 'gioco') return false; finisci(T); return true }
// dalla sala del telefono che gira: togliere un nome dall'elenco
export function togli(T, pid) { if (T.fase !== 'sala') return false; esce(T, pid); delete T.conti[pid]; return true }

/* ---------- azioni dei giocatori ---------- */
// pid '*' è il telefono che gira: agisce per chi ha il turno, o per chi dice d.chi
export function azione(T, pid, d, t) {
  const telefono = pid === '*';
  if (telefono) { if (!T.telefono) return false; pid = d.chi || tocca(T)?.pid }
  if (T.fase !== 'gioco' || d.k !== undefined && d.k !== T.giro) return false;
  const io = indice(T, pid); if (io < 0) return false;
  const mio = io === T.turno;
  if (d.a === 'scegli' && T.passo === 'scegli' && mio && TIPI_AMMESSI[T.imp.tipi].includes(d.tipo)) { scegli(T, d.tipo, t); T.giro++; return true }
  if (d.a === 'fatto' && T.passo === 'carta' && mio) { chiudiCarta(T, t, true, d.risposta); T.giro++; return true }
  if (d.a === 'passo' && T.passo === 'carta' && mio) { chiudiCarta(T, t, false); T.giro++; return true }
  if (d.a === 'nhm' && T.passo === 'nhm' && !T.posti[io].via) {
    T.risposte[pid] = !!d.si; chiudiNhm(T, t, false); T.giro++; return true;
  }
  // telefono che gira: si segna in un colpo chi l'ha fatto
  if (d.a === 'nhm-tutti' && T.passo === 'nhm' && telefono) {
    const si = new Set(d.si || []);
    for (const p of presenti(T)) T.risposte[p.pid] = si.has(p.pid);
    chiudiNhm(T, t, false); T.giro++; return true;
  }
  if (d.a === 'avanti' && T.passo === 'esito' && (telefono || pid === T.esito?.chi)) { prossimo(T, t); T.giro++; return true }
  return false;
}

export function passo(T, t) {
  if (T.fase !== 'gioco') return false;
  if (T.passo === 'attesa') { if (presenti(T).length) { T.turno = Math.min(T.turno, T.posti.length - 1); prossimo(T, t); T.giro++; return true } return false }
  if (!T.scade || t < T.scade) return false;
  const via = tocca(T)?.via;
  if (T.passo === 'scegli') { if (via) prossimo(T, t); else scegli(T, caso(TIPI_AMMESSI[T.imp.tipi]), t) }
  else if (T.passo === 'carta') { if (via) prossimo(T, t); else chiudiCarta(T, t, false, '', true) }
  else if (T.passo === 'nhm') chiudiNhm(T, t, true);
  else if (T.passo === 'esito') prossimo(T, t);
  else return false;
  T.giro++; return true;
}

// Dopo una ricarica della pagina di chi ha creato il tavolo: gli altri rientrano da soli.
export function riprendi(T, t) {
  T.coda = [];
  // un telefono solo: si riparte da dov'eravate, con il tempo intero, così nessuno beve per una pagina ricaricata
  if (T.telefono) { T.scade = T.scade && t + (T.passo === 'carta' ? T.imp.tempo * 1000 : TEMPI[T.passo] || TEMPI.scegli); return T }
  if (T.fase === 'sala' || T.fase === 'fine') { T.posti = []; return T }
  for (const p of T.posti) p.via = true;
  if (T.passo === 'nhm') T.risposte = {};
  T.scade = t + TEMPI.scegli; return T;
}

export function classifica(T) {
  const tutti = Object.values(T.conti).map(c => ({ nome: c.nome, punti: c.punti, sorsi: c.sorsi, fatti: c.fatti, passati: c.passati }));
  return {
    coraggio: [...tutti].sort((a, b) => b.punti - a.punti || a.passati - b.passati),
    sorsi: [...tutti].sort((a, b) => b.sorsi - a.sorsi || b.passati - a.passati)
  };
}

export function vista(T, pid, t) {
  const tutti = pid === '*', io = tutti ? -1 : indice(T, pid), turno = T.turno, mio = tutti || io === turno && io >= 0;
  const nhmAperta = T.passo === 'nhm';
  return {
    imp: T.imp, telefono: T.telefono, fase: T.fase, k: T.giro, resta: T.scade ? Math.max(0, T.scade - t) : 0,
    passo: T.passo, turno, io, mano: T.mano, cicli: T.cicli, coda: T.coda.length, inCoda: T.coda.includes(pid),
    posti: T.posti.map(p => {
      const c = conto(T, p.pid);
      return { pid: tutti ? p.pid : undefined, nome: c.nome, via: p.via, punti: c.punti, sorsi: c.sorsi, risposto: nhmAperta && p.pid in T.risposte };
    }),
    carta: T.carta, esito: T.esito && { ...T.esito, chi: indice(T, T.esito.chi), si: T.esito.si?.map(x => indice(T, x)) },
    mia: nhmAperta && !tutti && pid in T.risposte ? T.risposte[pid] : null,
    classifica: classifica(T),
    puo: T.fase !== 'gioco' ? {} : {
      scegli: T.passo === 'scegli' && mio ? TIPI_AMMESSI[T.imp.tipi] : null,
      carta: T.passo === 'carta' && mio,
      nhm: nhmAperta && (tutti || io >= 0 && !T.posti[io].via),
      avanti: T.passo === 'esito' && (tutti || io >= 0 && T.posti[io].pid === T.esito?.chi)
    }
  };
}
