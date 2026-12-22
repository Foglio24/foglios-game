// Regole e banco del Texas Hold'em senza limite. Come il blackjack: niente pagina, rete o orologio,
// l'ora arriva da fuori (t). Il tavolo T vive solo sul dispositivo di chi l'ha creato; agli altri va
// vista(T, pid, t), che contiene le carte coperte del solo giocatore a cui è destinata.
export const POSTI = 8;
export const TEMPI = { assente: 3000, attesa: 5000, strada: 1300, esito: 5000, lasciano: 3000 }; // esito: si guardano le carte; lasciano: hanno lasciato tutti, non c'è niente da guardare
// Impostazioni: chi crea il tavolo le sceglie nella sala d'attesa. Ogni voce ha solo i valori elencati.
export const SCELTE = {
  fiches: [500, 1000, 2000, 5000],
  bui: ['5-10', '10-20', '25-50', '50-100'],
  durata: [0, 30, 45, 60, 90, 120], // minuti; 0 = bui fissi
  ricarica: ['sempre', 'inizio', 'mai'],
  tempo: [15, 30, 60],
  aiuto: [true, false]
};
export const IMP = { fiches: 1000, bui: '10-20', durata: 60, ricarica: 'inizio', tempo: 30, aiuto: true };
export const pulisciImp = (x = {}) => Object.fromEntries(Object.entries(IMP).map(([k, d]) => [k, SCELTE[k].includes(x[k]) ? x[k] : d]));

/* ---------- bui che salgono ---------- */
// I bui salgono 10 volte nella durata scelta: all'ultimo livello il grande buio vale circa metà delle
// fiches di partenza, così la partita tende a chiudersi intorno al tempo scelto. Poi continuano a salire.
export const LIVELLI = 10;
const BELLI = []; for (let e = 1; e < 8; e++) for (const m of [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8]) BELLI.push(Math.round(m * 10 ** e)); // tutti pari: il piccolo è la metà
export const durataLivello = imp => imp.durata * 60000 / LIVELLI;
export function grandeBuio(imp, livello) {
  const g0 = +imp.bui.split('-')[1], g = Math.max(1.25, (imp.fiches / 2 / g0) ** (1 / LIVELLI));
  let b = g0;
  for (let i = 1; i <= livello; i++) b = BELLI.find(x => x >= g0 * g ** i && x > b) || b * 2;
  return b;
}
const giocando = T => T.fase !== 'sala' && T.fase !== 'fine';
const livelloA = (T, t) => T.imp.durata && giocando(T) ? Math.floor(Math.max(0, t - T.inizio) / durataLivello(T.imp)) : 0;
// si può riprendere fiches? 'inizio' vale per la prima metà della partita (mezz'ora se i bui sono fissi)
const puoRicaricare = (T, t) => T.imp.ricarica === 'sempre' || T.imp.ricarica === 'inizio' && t - T.inizio < (T.imp.durata || 60) * 30000;
const tempo = T => T.imp.tempo * 1000;
const VALORI = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SEMI = ['s', 'h', 'd', 'c'];
export const NOMI = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Colore', 'Full', 'Poker', 'Scala colore', 'Scala reale'];

const aCaso = n => { // senza preferenze per i numeri bassi
  const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % n;
  do crypto.getRandomValues(a); while (a[0] >= lim);
  return a[0] % n;
};
export function nuovoMazzo(caso = aCaso) {
  const m = [];
  for (const s of SEMI) for (const v of VALORI) m.push(v + s);
  for (let i = m.length - 1; i > 0; i--) { const j = caso(i + 1); [m[i], m[j]] = [m[j], m[i]] }
  return m;
}

/* ---------- valore delle mani ---------- */
const val = c => VALORI.indexOf(c.slice(0, -1)) + 2;
// Cinque carte diventano una lista di numeri: la prima è la categoria, le altre spareggiano.
function cinque(cs) {
  const v = cs.map(val).sort((a, b) => b - a), colore = cs.every(c => c.slice(-1) === cs[0].slice(-1));
  const diversi = [...new Set(v)];
  let alta = 0;
  if (diversi.length === 5) { if (v[0] - v[4] === 4) alta = v[0]; else if (v[0] === 14 && v[1] === 5) alta = 5 } // A-2-3-4-5
  if (alta && colore) return [8, alta];
  const n = new Map(); for (const x of v) n.set(x, (n.get(x) || 0) + 1);
  const g = [...n].sort((a, b) => b[1] - a[1] || b[0] - a[0]), forma = g.map(x => x[1]).join('');
  const resto = g.map(x => x[0]);
  if (forma === '41') return [7, ...resto];
  if (forma === '32') return [6, ...resto];
  if (colore) return [5, ...v];
  if (alta) return [4, alta];
  if (forma === '311') return [3, ...resto];
  if (forma === '221') return [2, ...resto];
  if (forma === '2111') return [1, ...resto];
  return [0, ...v];
}
export const confronta = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); return 0 };
// La migliore mano di cinque tra le carte date (da 5 a 7).
export function migliore(cs) {
  let top = null;
  const k = cs.length;
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) for (let c = b + 1; c < k; c++) for (let d = c + 1; d < k; d++) for (let e = d + 1; e < k; e++) {
    const r = cinque([cs[a], cs[b], cs[c], cs[d], cs[e]]); if (!top || confronta(r, top) > 0) top = r;
  }
  return top;
}
export const nome = r => r[0] === 8 && r[1] === 14 ? NOMI[9] : NOMI[r[0]];

/* ---------- posti ---------- */
export const creaTavolo = (imp) => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', inizio: 0, livello: 0, piccolo: 0, grande: 0, vincitore: null, scade: 0, giro: 0, mano: 0, mazzo: [], tavola: [], posti: [], coda: [], conti: {},
  bottone: -1, sb: -1, bb: -1, turno: -1, alto: 0, rilancio: 20, nRil: 0, strada: 0, corsa: false, esito: null });
const conto = (T, pid) => T.conti[pid];
const indice = (T, pid) => T.posti.findIndex(p => p.pid === pid);
const nuovoPosto = pid => ({ pid, via: false, stato: 'fuori', carte: [], puntata: 0, inv: 0, agito: false, vistoRil: -1, mostra: false, detto: '' });
const inMano = p => p.stato === 'attivo' || p.stato === 'allin';
const riempi = T => { while (T.coda.length && T.posti.length < POSTI) T.posti.push(nuovoPosto(T.coda.shift())) };

export function siede(T, pid, nome, t = 0) {
  // quando non si può più ricaricare chi arriva guarda e basta: se no un eliminato rientrerebbe da un'altra scheda
  const tardi = T.fase === 'fine' || T.fase !== 'sala' && T.mano > 0 && !puoRicaricare(T, t);
  const c = T.conti[pid] ||= { nome, fiches: tardi ? 0 : T.imp.fiches, ricariche: 0, zero: 0 };
  c.nome = nome;
  const i = indice(T, pid);
  if (i >= 0) { if (T.posti[i].via && t && T.fase === 'gioco' && T.turno === i && !T.corsa) T.scade = t + tempo(T); T.posti[i].via = false; return }
  if (!T.coda.includes(pid)) T.coda.push(pid);
  riempi(T); // chi arriva a mano iniziata si siede e gioca dalla prossima
}
export function esce(T, pid, t) {
  T.coda = T.coda.filter(x => x !== pid);
  const i = indice(T, pid); if (i < 0) return;
  if (T.fase === 'attesa' || T.fase === 'sala' || T.fase === 'fine') { T.posti.splice(i, 1); sistemaIndici(T, i); riempi(T); return }
  T.posti[i].via = true; // se è in mano, lascia quando tocca a lui; il posto si libera alla mano dopo
  if (T.fase === 'gioco' && T.turno === i) T.scade = Math.min(T.scade, t + TEMPI.assente);
}
// togliendo un posto fuori dalla mano gli indici dopo di lui scalano
function sistemaIndici(T, i) { for (const k of ['bottone', 'sb', 'bb', 'turno']) if (T[k] > i) T[k]--; else if (T[k] === i) T[k] = k === 'bottone' ? i - 1 : -1 }

/* ---------- la mano ---------- */
const dopo = (T, i, ok) => { for (let k = 1; k <= T.posti.length; k++) { const j = (i + k) % T.posti.length; if (ok(T.posti[j])) return j } return -1 };
function metti(T, p, x) {
  const c = conto(T, p.pid); x = Math.max(0, Math.min(x, c.fiches));
  c.fiches -= x; p.puntata += x; p.inv += x;
  if (!c.fiches && p.stato === 'attivo') p.stato = 'allin';
  return x;
}
const pronti = T => T.posti.filter(p => !p.via && conto(T, p.pid).fiches > 0);
// Tavolo pieno e in coda c'è chi ha fiches: chi le ha finite e non può ricaricare gli lascia il posto, e guarda dalla coda.
function libera(T, t) {
  if (puoRicaricare(T, t)) return;
  for (let k = T.coda.filter(x => conto(T, x)?.fiches > 0).length; k > 0 && T.posti.length >= POSTI; k--) {
    const i = T.posti.findIndex(p => !conto(T, p.pid).fiches); if (i < 0) return;
    const [p] = T.posti.splice(i, 1); sistemaIndici(T, i); T.coda.push(p.pid);
    const w = T.coda.findIndex(x => conto(T, x)?.fiches > 0); T.posti.push(nuovoPosto(T.coda.splice(w, 1)[0]));
  }
}

function nuovaMano(T, t) {
  // il bottone passa al prossimo che resta al tavolo con delle fiches
  const n = T.posti.length; let prossimo = null;
  for (let k = 1; k <= n && !prossimo; k++) { const p = T.posti[((T.bottone < 0 ? n - 1 : T.bottone) + k) % n]; if (!p.via && conto(T, p.pid).fiches > 0) prossimo = p.pid }
  T.posti = T.posti.filter(p => !p.via).map(p => nuovoPosto(p.pid));
  riempi(T); libera(T, t);
  for (const p of T.posti) p.stato = conto(T, p.pid).fiches > 0 ? 'attivo' : 'fuori';
  T.giro++; T.esito = null; T.tavola = []; T.corsa = false; T.turno = -1; T.sb = T.bb = -1;
  if (T.posti.filter(p => p.stato === 'attivo').length < 2) { for (const p of T.posti) p.stato = 'fuori'; T.fase = 'attesa'; T.scade = 0; T.bottone = indice(T, prossimo); return }
  T.mano++; T.fase = 'gioco'; T.mazzo = nuovoMazzo(); T.strada = 0;
  // i bui nuovi valgono dalla mano che comincia
  T.livello = livelloA(T, t); T.grande = grandeBuio(T.imp, T.livello); T.piccolo = T.grande / 2;
  const attivo = p => p.stato === 'attivo';
  T.bottone = prossimo ? indice(T, prossimo) : T.posti.findIndex(attivo);
  const due = T.posti.filter(attivo).length === 2;
  // a due il bottone mette il piccolo buio e parla per primo prima del flop
  T.sb = due ? T.bottone : dopo(T, T.bottone, attivo); T.bb = dopo(T, T.sb, attivo);
  metti(T, T.posti[T.sb], T.piccolo); metti(T, T.posti[T.bb], T.grande);
  T.alto = T.grande; T.rilancio = T.grande; T.nRil++;
  for (let k = 0; k < 2; k++) for (let j = 0, i = T.sb; j < T.posti.length; j++, i = (i + 1) % T.posti.length) if (inMano(T.posti[i])) T.posti[i].carte.push(T.mazzo.pop());
  avanza(T, t, T.bb);
}
const deveParlare = (T, p) => p.stato === 'attivo' && (!p.agito || p.puntata < T.alto);
function avanza(T, t, da) {
  T.giro++;
  if (T.posti.filter(inMano).length === 1) return chiudi(T, t);
  const altri = T.posti.filter(p => p.stato === 'attivo');
  const i = dopo(T, da, p => deveParlare(T, p));
  // nessuno deve più parlare, oppure è rimasto uno solo con fiches e ha già coperto quello che gli altri hanno messo davvero
  // (un grande buio all-in può valere meno del buio intero)
  const messo = Math.max(0, ...T.posti.filter(p => inMano(p) && p !== altri[0]).map(p => p.puntata));
  if (i < 0 || altri.length === 1 && altri[0].puntata >= messo) return fineGiro(T, t);
  T.turno = i; T.scade = t + (T.posti[i].via ? TEMPI.assente : tempo(T));
}
function fineGiro(T, t) {
  T.turno = -1;
  for (const p of T.posti) { p.puntata = 0; p.agito = false; if (p.stato === 'attivo') p.detto = '' }
  T.alto = 0; T.rilancio = T.grande; T.nRil++;
  if (T.strada === 3) return chiudi(T, t);
  // se al massimo uno può ancora puntare le carte si scoprono e la tavola esce da sola
  if (T.posti.filter(p => p.stato === 'attivo').length < 2) { T.corsa = true; for (const p of T.posti) if (inMano(p)) p.mostra = true; T.scade = t + TEMPI.strada; return }
  strada(T); avanza(T, t, T.bottone);
}
function strada(T) { T.mazzo.pop(); T.strada++; for (let k = T.strada === 1 ? 3 : 1; k; k--) T.tavola.push(T.mazzo.pop()) } // la prima carta si brucia

// Fine mano: piatti separati per chi è all-in con meno fiches, poi si paga.
function chiudi(T, t) {
  T.turno = -1; T.corsa = false;
  const vivi = T.posti.map((p, i) => i).filter(i => inMano(T.posti[i])), senzaShow = vivi.length === 1;
  const forza = {}; if (!senzaShow) for (const i of vivi) { forza[i] = migliore([...T.posti[i].carte, ...T.tavola]); T.posti[i].mostra = true }
  const livelli = [...new Set(T.posti.map(p => p.inv).filter(x => x > 0))].sort((a, b) => a - b);
  const piatti = [], vinto = {}; let resto = null;
  let prima = 0;
  for (const l of livelli) {
    const tot = T.posti.reduce((s, p) => s + Math.min(p.inv, l) - Math.min(p.inv, prima), 0);
    let chi = vivi.filter(i => T.posti[i].inv >= l); if (!chi.length) chi = vivi;
    prima = l;
    // la parte che nessun altro ha pareggiato torna a chi l'ha puntata: non è una vincita
    if (chi.length === 1 && T.posti[chi[0]].inv >= l && T.posti.filter(p => p.inv >= l).length === 1) { conto(T, T.posti[chi[0]].pid).fiches += tot; resto = { p: T.posti[chi[0]], tot }; continue }
    let top = chi;
    if (!senzaShow) { const r = chi.reduce((m, i) => confronta(forza[i], m) > 0 ? forza[i] : m, forza[chi[0]]); top = chi.filter(i => !confronta(forza[i], r)) }
    // le fiches che non si dividono vanno al primo vincitore dopo il bottone
    top.sort((a, b) => (a - T.bottone - 1 + 99 * T.posti.length) % T.posti.length - (b - T.bottone - 1 + 99 * T.posti.length) % T.posti.length);
    const parte = Math.floor(tot / top.length);
    top.forEach((i, k) => { const x = parte + (k < tot - parte * top.length ? 1 : 0); vinto[i] = (vinto[i] || 0) + x; conto(T, T.posti[i].pid).fiches += x });
    // un piatto con gli stessi vincitori del precedente si unisce a lui
    const ultimo = piatti[piatti.length - 1];
    if (ultimo && ultimo.vince.join() === top.join()) ultimo.tot += tot; else piatti.push({ tot, vince: top, mano: senzaShow ? '' : nome(forza[top[0]]) });
  }
  if (resto) { resto.p.inv -= resto.tot; resto.p.puntata = Math.min(resto.p.puntata, resto.p.inv) } // il piatto mostrato è quello vinto davvero
  T.esito = { piatti, vinto, forza: Object.fromEntries(Object.entries(forza).map(([i, r]) => [i, nome(r)])) };
  for (const p of T.posti) { const c = conto(T, p.pid); if (p.inv && !c.fiches) c.zero = T.mano } // per la classifica
  T.fase = 'esito'; T.scade = t + (senzaShow ? TEMPI.lasciano : TEMPI.esito); T.giro++;
}

/* ---------- azioni ---------- */
const puoRilanciare = (T, p) => p.vistoRil !== T.nRil && conto(T, p.pid).fiches + p.puntata > T.alto && T.posti.some(x => x !== p && x.stato === 'attivo');
const minimo = T => T.alto ? T.alto + T.rilancio : T.grande;

// Ogni azione torna true solo se il banco l'ha accettata.
export function azione(T, pid, d, t) {
  const i = indice(T, pid), p = T.posti[i], c = conto(T, pid); if (!p || !c) return false;
  if (d.a === 'ricarica') { if (c.fiches > 0 || T.fase === 'sala' || T.fase === 'fine' || T.fase === 'gioco' && inMano(p) || !puoRicaricare(T, t)) return false; c.fiches += T.imp.fiches; c.ricariche++; c.zero = 0; return true }
  // k è il numero del giro: un doppio tocco non vale per la mossa dopo
  if (T.fase !== 'gioco' || T.corsa || T.turno !== i || d.k !== T.giro || p.stato !== 'attivo') return false;
  if (d.a === 'lascia') { p.stato = 'passa'; p.detto = 'Lascia' }
  else if (d.a === 'check') { if (p.puntata !== T.alto) return false; p.detto = 'Check' }
  else if (d.a === 'vedi') { if (p.puntata >= T.alto) return false; metti(T, p, T.alto - p.puntata); p.detto = p.stato === 'allin' ? 'All-in' : 'Vede' }
  else if (d.a === 'rilancia') {
    const n = Number(d.n), max = p.puntata + c.fiches;
    if (!Number.isInteger(n) || !puoRilanciare(T, p) || n > max || n <= T.alto || n < minimo(T) && n !== max) return false;
    const prima = T.alto;
    if (n - prima >= T.rilancio || !prima && n >= T.grande) { T.rilancio = n - prima; T.nRil++ } // un all-in più corto non riapre il giro
    T.alto = n; metti(T, p, n - p.puntata);
    p.detto = p.stato === 'allin' ? 'All-in' : prima ? `Rilancia a ${n}` : `Punta ${n}`;
  } else return false;
  p.agito = true; p.vistoRil = T.nRil;
  avanza(T, t, i); return true;
}

// Fa scorrere il gioco. Va chiamata spesso; torna true quando qualcosa è cambiato.
export function passo(T, t) {
  const scaduto = t >= T.scade;
  if (T.fase === 'sala' || T.fase === 'fine') return false;
  // torneo: senza ricariche, quando resta uno solo con delle fiches la partita è finita
  if ((T.fase === 'attesa' || T.fase === 'esito' && scaduto) && T.mano && !puoRicaricare(T, t)) {
    const vivi = Object.entries(T.conti).filter(([, c]) => c.fiches > 0);
    if (vivi.length <= 1) { T.fase = 'fine'; T.vincitore = vivi[0]?.[0] || null; T.scade = 0; T.turno = -1; T.giro++; for (const p of T.posti) p.stato = 'fuori'; return true }
  }
  if (T.fase === 'attesa') {
    if (T.coda.length && T.posti.length >= POSTI && pronti(T).length < 2) libera(T, t);
    // torneo: se gli altri con delle fiches se ne sono andati, dopo un minuto vince chi è rimasto
    if (pronti(T).length === 1 && T.mano && !puoRicaricare(T, t)) {
      T.solo ||= t; if (t - T.solo > 60000) { T.solo = 0; T.fase = 'fine'; T.vincitore = pronti(T)[0].pid; T.scade = 0; T.turno = -1; T.giro++; return true }
    } else T.solo = 0;
    if (pronti(T).length < 2) { if (!T.scade) return false; T.scade = 0; return true }
    if (!T.scade) { T.scade = t + TEMPI.attesa; return true }
    if (scaduto) { nuovaMano(T, t); return true }
    return false;
  }
  if (!scaduto) return false;
  if (T.fase === 'gioco') {
    if (T.corsa) { T.giro++; if (T.strada === 3) chiudi(T, t); else { strada(T); T.scade = t + TEMPI.strada } return true }
    const p = T.posti[T.turno];
    if (p.via || p.puntata < T.alto) { p.stato = 'passa'; p.detto = 'Lascia' } else p.detto = 'Check';
    p.agito = true; p.vistoRil = T.nRil; avanza(T, t, T.turno); return true;
  }
  if (T.fase === 'esito') { nuovaMano(T, t); return true }
  return false;
}

// Comandi di chi ha creato il tavolo.
export function imposta(T, imp) { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.giro++; return true }
export function inizia(T, t) {
  if (T.fase !== 'sala' || T.posti.length < 2) return false;
  const dentro = new Set([...T.posti.map(p => p.pid), ...T.coda]);
  for (const pid of Object.keys(T.conti)) if (!dentro.has(pid)) delete T.conti[pid];
  for (const c of Object.values(T.conti)) Object.assign(c, { fiches: T.imp.fiches, ricariche: 0, zero: 0 });
  Object.assign(T, { fase: 'attesa', inizio: t, livello: 0, grande: grandeBuio(T.imp, 0), mano: 0, bottone: -1, scade: 0, vincitore: null, esito: null });
  T.piccolo = T.grande / 2; T.giro++; return true;
}
// Torna alla sala d'attesa con gli stessi giocatori; una mano a metà si annulla.
export function ricomincia(T) {
  if (T.fase === 'gioco') for (const p of T.posti) conto(T, p.pid).fiches += p.inv;
  T.posti = T.posti.filter(p => !p.via).map(p => nuovoPosto(p.pid)); riempi(T);
  Object.assign(T, { fase: 'sala', scade: 0, turno: -1, tavola: [], esito: null, corsa: false, sb: -1, bb: -1, vincitore: null }); T.giro++; return true;
}
// Chiude la partita adesso: vince chi ha più fiches.
export function termina(T) {
  if (T.fase === 'sala' || T.fase === 'fine') return false;
  if (T.fase === 'gioco') for (const p of T.posti) conto(T, p.pid).fiches += p.inv;
  const primo = Object.entries(T.conti).sort((a, b) => b[1].fiches - a[1].fiches)[0];
  Object.assign(T, { fase: 'fine', vincitore: primo?.[0] || null, scade: 0, turno: -1, tavola: [], esito: null, corsa: false, sb: -1, bb: -1 });
  T.posti = T.posti.map(p => ({ ...nuovoPosto(p.pid), via: p.via })); T.giro++; return true;
}

// Dopo una ricarica della pagina del banco: la mano a metà si annulla e ognuno riprende le sue fiches.
export function riprendi(T, t) {
  T.coda = [];
  if (T.fase === 'sala' || T.fase === 'fine') { T.posti = []; return T }
  if (T.fase === 'gioco') for (const p of T.posti) conto(T, p.pid).fiches += p.inv;
  T.posti = T.posti.map(p => ({ ...nuovoPosto(p.pid), via: true }));
  T.fase = 'attesa'; T.scade = 0; T.turno = -1; T.tavola = []; T.esito = null; T.corsa = false; T.sb = T.bb = -1; T.giro++;
  return T;
}
export function azzera(T) {
  if (T.fase === 'gioco') return false;
  for (const c of Object.values(T.conti)) Object.assign(c, { fiches: T.imp.fiches, ricariche: 0, zero: 0 });
  T.giro++; return true;
}

export function vista(T, pid, t) {
  const io = indice(T, pid), p = T.posti[io], c = conto(T, pid);
  const mio = T.fase === 'gioco' && !T.corsa && T.turno === io && p?.stato === 'attivo';
  const piatto = T.posti.reduce((s, x) => s + x.inv, 0);
  let miaMano = '';
  if (p && p.carte.length) miaMano = T.tavola.length ? nome(migliore([...p.carte, ...T.tavola])) : p.carte[0].slice(0, -1) === p.carte[1].slice(0, -1) ? 'Coppia' : '';
  // bui: quelli della mano in corso e quando arrivano i prossimi
  const ora = livelloA(T, t), giaG = T.fase === 'gioco' || T.fase === 'esito' ? T.grande : grandeBuio(T.imp, ora);
  const bui = { piccolo: giaG / 2, grande: giaG, ...(T.imp.durata && giocando(T) ? { poi: grandeBuio(T.imp, ora + 1), tra: T.inizio + (ora + 1) * durataLivello(T.imp) - t, livello: ora + 1 } : {}) };
  const classifica = T.fase !== 'fine' ? null : Object.entries(T.conti).sort((a, b) => (a[0] === T.vincitore ? -1 : b[0] === T.vincitore ? 1 : 0) || b[1].fiches - a[1].fiches || b[1].zero - a[1].zero).map(([, c]) => ({ nome: c.nome, fiches: c.fiches, ricariche: c.ricariche }));
  return {
    imp: T.imp, bui, classifica, ricarica: T.fase !== 'sala' && T.fase !== 'fine' && puoRicaricare(T, t), fineRicariche: T.imp.ricarica === 'inizio' && giocando(T) ? Math.max(0, T.inizio + (T.imp.durata || 60) * 30000 - t) : 0,
    fase: T.fase, mano: T.mano, k: T.giro, resta: T.scade ? Math.max(0, T.scade - t) : 0, corsa: T.corsa,
    tavola: T.tavola, piatto, nelPiatto: piatto - T.posti.reduce((s, x) => s + x.puntata, 0), alto: T.alto, piccolo: bui.piccolo, grande: bui.grande,
    posti: T.posti.map((x, i) => {
      const k = conto(T, x.pid);
      return { nome: k.nome, fiches: k.fiches, ricariche: k.ricariche, via: x.via, stato: x.stato, eliminato: !k.fiches && T.fase !== 'sala' && !puoRicaricare(T, t), puntata: x.puntata, detto: x.detto,
        carte: i === io || x.mostra ? x.carte : x.carte.map(() => null), bottone: i === T.bottone, sb: i === T.sb, bb: i === T.bb,
        mano: x.mostra && T.esito ? T.esito.forza[i] || '' : '', vinto: T.esito?.vinto[i] || 0 };
    }),
    turno: T.turno, io, inCoda: T.coda.includes(pid), miaMano,
    esito: T.esito && { piatti: T.esito.piatti },
    puo: p ? {
      ricarica: c.fiches === 0 && T.fase !== 'sala' && T.fase !== 'fine' && !(T.fase === 'gioco' && inMano(p)) && puoRicaricare(T, t),
      eliminato: c.fiches === 0 && T.fase !== 'sala' && !puoRicaricare(T, t),
      ...(mio ? { lascia: true, check: p.puntata === T.alto, vedi: p.puntata < T.alto ? Math.min(T.alto - p.puntata, c.fiches) : 0,
        rilancia: puoRilanciare(T, p) ? { min: Math.min(minimo(T), p.puntata + c.fiches), max: p.puntata + c.fiches, gia: p.puntata } : null } : {})
    } : {}
  };
}
