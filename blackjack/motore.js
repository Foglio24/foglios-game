// Regole e banco del blackjack. Nessun accesso a pagina, rete o orologio: l'ora arriva da fuori (t).
// Il tavolo T vive solo sul dispositivo che fa da banco; agli altri va vista(T, pid, t), che non
// contiene né il mazzo né la carta coperta.
export const POSTI = 7, MAZZI = 6;
export const TEMPI = { assente: 4000, banco: 900, esito: 3000 };
// Impostazioni: chi crea il tavolo le sceglie nella sala d'attesa. Ogni voce ha solo i valori elencati.
export const SCELTE = {
  fiches: [500, 1000, 2000, 5000],
  puntate: ['10-500', '10-1000', '50-2000', '100-5000'],
  paga: ['3:2', '6:5'],
  s17: [true, false],          // il banco si ferma su 17 morbido (true) o pesca (false)
  tempo: [15, 25, 45],         // secondi per decidere
  ricarica: [true, false],
  consigli: [true, false]
};
export const IMP = { fiches: 1000, puntate: '10-1000', paga: '3:2', s17: true, tempo: 25, ricarica: true, consigli: true };
export const pulisciImp = (x = {}) => Object.fromEntries(Object.entries(IMP).map(([k, d]) => [k, SCELTE[k].includes(x[k]) ? x[k] : d]));
const lim = T => { const [min, max] = T.imp.puntate.split('-').map(Number); return { min, max } };
const tempo = (T, k) => T.imp.tempo * 1000 + (k === 'punta' ? 5000 : 0);
const VALORI = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SEMI = ['s', 'h', 'd', 'c'];

const aCaso = n => { // senza preferenze per i numeri bassi
  const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % n;
  do crypto.getRandomValues(a); while (a[0] >= lim);
  return a[0] % n;
};
export function nuovoMazzo(caso = aCaso) {
  const m = [];
  for (let k = 0; k < MAZZI; k++) for (const s of SEMI) for (const v of VALORI) m.push(v + s);
  for (let i = m.length - 1; i > 0; i--) { const j = caso(i + 1); [m[i], m[j]] = [m[j], m[i]] }
  return m;
}
const punti = c => { const v = c.slice(0, -1); return v === 'A' ? 1 : Math.min(10, +v || 10) };
export function valore(carte) {
  const tot = carte.reduce((n, c) => n + punti(c), 0), morbido = carte.some(c => punti(c) === 1) && tot <= 11;
  return { tot: tot + (morbido ? 10 : 0), morbido };
}
const bj = carte => carte.length === 2 && valore(carte).tot === 21;

export const creaTavolo = (imp) => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', scade: 0, giro: 0, mano: 1, mazzo: nuovoMazzo(), mescolato: true, banco: { carte: [], coperta: true }, posti: [], coda: [], turno: null, conti: {} });

const conto = (T, pid) => T.conti[pid];
const seduto = (T, pid) => T.posti.find(p => p.pid === pid);
const nuovoPosto = pid => ({ pid, via: false, puntata: 0, mani: [], assic: null, assicNetto: 0 });

export function siede(T, pid, nome, t = 0) {
  const c = T.conti[pid] ||= { nome, fiches: T.imp.fiches, ricariche: 0, ultima: Math.max(lim(T).min, 100) };
  c.nome = nome;
  const p = seduto(T, pid);
  if (p) { if (p.via && t && T.fase === 'gioco' && T.posti[T.turno?.p] === p) T.scade = t + tempo(T); p.via = false; return }
  if (!T.coda.includes(pid)) T.coda.push(pid);
  if (T.fase === 'puntate' || T.fase === 'sala') riempi(T);
}
const riempi = T => { while (T.coda.length && T.posti.length < POSTI) T.posti.push(nuovoPosto(T.coda.shift())) };
export function esce(T, pid, t) {
  T.coda = T.coda.filter(x => x !== pid);
  const p = seduto(T, pid); if (!p) return;
  if (T.fase === 'puntate' || T.fase === 'sala') { conto(T, pid).fiches += p.puntata; T.posti = T.posti.filter(x => x !== p); riempi(T); return }
  p.via = true; // la mano in corso si finisce: il banco sta per lui
  if (T.turno && T.posti[T.turno.p] === p) T.scade = Math.min(T.scade, t + TEMPI.assente);
}

const pesca = T => T.mazzo.pop();
function distribuisci(T, t) {
  T.mescolato = T.mazzo.length < 52 * MAZZI / 4;
  if (T.mescolato) T.mazzo = nuovoMazzo();
  const g = T.posti.filter(p => p.puntata);
  for (const p of g) { conto(T, p.pid).ultima = p.puntata; p.mani = [{ carte: [], puntata: p.puntata, stato: 'gioca' }] }
  T.banco = { carte: [], coperta: true };
  for (let k = 0; k < 2; k++) { for (const p of g) p.mani[0].carte.push(pesca(T)); T.banco.carte.push(pesca(T)) }
  for (const p of g) if (bj(p.mani[0].carte)) p.mani[0].stato = 'bj';
  T.giro++;
  if (punti(T.banco.carte[0]) === 1) { T.fase = 'assicurazione'; T.scade = t + tempo(T); if (tuttiRisposto(T)) sbircia(T, t) } else sbircia(T, t);
}
const puoAssicurare = (T, p) => p.mani.length > 0 && !p.via && p.assic === null && conto(T, p.pid).fiches >= p.puntata / 2;
const tuttiRisposto = T => !T.posti.some(p => puoAssicurare(T, p));
// Con asso o dieci il banco guarda subito la carta coperta: se ha blackjack la mano finisce qui.
function sbircia(T, t) {
  if (bj(T.banco.carte)) {
    for (const p of T.posti) for (const m of p.mani) if (m.stato === 'gioca') m.stato = 'sta';
    T.fase = 'banco'; T.turno = null; T.scade = t + TEMPI.banco; T.giro++; return;
  }
  T.fase = 'gioco'; avanza(T, t);
}
function avanza(T, t) {
  T.giro++;
  for (let p = 0; p < T.posti.length; p++) for (let m = 0; m < T.posti[p].mani.length; m++)
    if (T.posti[p].mani[m].stato === 'gioca') { T.turno = { p, m }; T.scade = t + (T.posti[p].via ? TEMPI.assente : tempo(T)); return }
  T.turno = null; T.fase = 'banco'; T.scade = t + TEMPI.banco;
}
function dopoCarta(m) { const { tot } = valore(m.carte); if (tot > 21) m.stato = 'sballa'; else if (tot === 21) m.stato = 'sta' }

function mosse(T, p, m) {
  const f = conto(T, p.pid).fiches, due = m.carte.length === 2, paga = f >= m.puntata;
  return { carta: true, stai: true, raddoppia: due && paga, dividi: due && paga && p.mani.length < 4 && punti(m.carte[0]) === punti(m.carte[1]) };
}

// Chi è senza fiches ne riprende appena la sua mano è finita, anche mentre gli altri giocano: se si aspettassero
// solo le puntate, gli altri potrebbero puntare più in fretta e lasciarlo fuori ogni volta.
const puoRicaricare = (T, p) => T.imp.ricarica && T.fase !== 'sala' && conto(T, p.pid).fiches + (T.fase === 'puntate' ? p.puntata : 0) < lim(T).min && (T.fase === 'esito' || !p.mani.length);

// Ogni azione torna true solo se il banco l'ha accettata.
export function azione(T, pid, d, t) {
  const p = seduto(T, pid), c = conto(T, pid); if (!p || !c) return false;
  const { min, max } = lim(T);
  if (d.a === 'ricarica') { if (!puoRicaricare(T, p)) return false; c.fiches += T.imp.fiches; c.ricariche++; return true }
  if (d.a === 'punta') {
    if (T.fase !== 'puntate') return false;
    const n = Number(d.n), disp = c.fiches + p.puntata;
    if (!Number.isInteger(n) || n % 10 || n < 0 || n && n < min || n > Math.min(max, disp)) return false;
    c.fiches = disp - n; p.puntata = n; return true;
  }
  if (d.a === 'assicura') {
    if (T.fase !== 'assicurazione' || !puoAssicurare(T, p)) return false;
    p.assic = d.si ? p.puntata / 2 : 0; c.fiches -= p.assic;
    if (tuttiRisposto(T)) sbircia(T, t);
    return true;
  }
  // k è il numero del giro: un doppio tocco non può valere anche per la carta dopo
  if (T.fase !== 'gioco' || !T.turno || T.posti[T.turno.p] !== p || d.k !== T.giro) return false;
  const m = p.mani[T.turno.m]; if (!['carta', 'stai', 'raddoppia', 'dividi'].includes(d.a) || !mosse(T, p, m)[d.a]) return false;
  if (d.a === 'stai') m.stato = 'sta';
  if (d.a === 'carta') { m.carte.push(pesca(T)); dopoCarta(m) }
  if (d.a === 'raddoppia') { c.fiches -= m.puntata; m.puntata *= 2; m.doppia = true; m.carte.push(pesca(T)); dopoCarta(m); if (m.stato === 'gioca') m.stato = 'sta' }
  if (d.a === 'dividi') {
    c.fiches -= m.puntata;
    const assi = punti(m.carte[0]) === 1, altra = { carte: [m.carte.pop()], puntata: m.puntata, stato: 'gioca', divisa: true };
    m.divisa = true; p.mani.splice(T.turno.m + 1, 0, altra);
    for (const x of [m, altra]) { x.carte.push(pesca(T)); dopoCarta(x); if (assi) x.stato = 'sta' } // sugli assi divisi una carta sola
  }
  avanza(T, t); return true;
}

function paga(T, t) {
  const b = valore(T.banco.carte).tot, bbj = bj(T.banco.carte);
  for (const p of T.posti) {
    const c = conto(T, p.pid);
    for (const m of p.mani) {
      const h = valore(m.carte).tot;
      let e = 'perde', torna = 0;
      if (m.stato === 'sballa') e = 'sballa';
      else if (m.stato === 'bj') { e = bbj ? 'pari' : 'bj'; torna = bbj ? m.puntata : m.puntata * (T.imp.paga === '6:5' ? 2.2 : 2.5) }
      else if (bbj) e = 'perde';
      else if (b > 21 || h > b) { e = 'vince'; torna = m.puntata * 2 }
      else if (h === b) { e = 'pari'; torna = m.puntata }
      torna = Math.round(torna); m.esito = e; m.netto = torna - m.puntata; c.fiches += torna;
    }
    if (p.assic) { p.assicNetto = bbj ? p.assic * 2 : -p.assic; if (bbj) c.fiches += p.assic * 3 }
  }
  T.fase = 'esito'; T.scade = t + TEMPI.esito; T.giro++;
}
function nuovaMano(T) {
  T.posti = T.posti.filter(p => !p.via).map(p => nuovoPosto(p.pid));
  riempi(T);
  T.fase = 'puntate'; T.scade = 0; T.turno = null; T.banco = { carte: [], coperta: true }; T.mano++; T.giro++;
}

// Fa scorrere il gioco. Va chiamata spesso; torna true quando qualcosa è cambiato.
export function passo(T, t) {
  const scaduto = t >= T.scade;
  if (T.fase === 'puntate') {
    if (!T.posti.some(p => p.puntata)) { if (!T.scade) return false; T.scade = 0; return true }
    if (T.posti.every(p => p.puntata || conto(T, p.pid).fiches < lim(T).min)) { distribuisci(T, t); return true }
    if (!T.scade) { T.scade = t + tempo(T, 'punta'); return true }
    if (scaduto) { distribuisci(T, t); return true }
    return false;
  }
  // tavolo appena ripreso: si aspetta che gli altri rientrino
  if (T.fermo) { if (t < T.fermo && T.fase === 'assicurazione' && T.posti.some(p => p.via)) return false; T.fermo = 0 }
  if (T.fase === 'assicurazione') { if (!scaduto && !tuttiRisposto(T)) return false; sbircia(T, t); return true }
  if (!scaduto) return false;
  if (T.fase === 'gioco') { const x = T.turno; T.posti[x.p].mani[x.m].stato = 'sta'; avanza(T, t); return true }
  if (T.fase === 'banco') {
    T.giro++;
    if (T.banco.coperta) { T.banco.coperta = false; T.scade = t + TEMPI.banco; return true }
    const serve = T.posti.some(p => p.mani.some(m => m.stato === 'sta'));
    const b = valore(T.banco.carte), pesca17 = b.tot === 17 && b.morbido && !T.imp.s17;
    if (serve && (b.tot < 17 || pesca17)) { T.banco.carte.push(pesca(T)); T.scade = t + TEMPI.banco; return true }
    paga(T, t); return true;
  }
  if (T.fase === 'esito') { nuovaMano(T); return true }
  return false;
}

// Comandi di chi ha creato il tavolo.
export function imposta(T, imp) { if (T.fase !== 'sala') return false; T.imp = pulisciImp({ ...T.imp, ...imp }); T.giro++; return true }
export function inizia(T) {
  if (T.fase !== 'sala' || !T.posti.length) return false;
  const dentro = new Set([...T.posti.map(p => p.pid), ...T.coda]);
  for (const pid of Object.keys(T.conti)) if (!dentro.has(pid)) delete T.conti[pid];
  for (const c of Object.values(T.conti)) Object.assign(c, { fiches: T.imp.fiches, ricariche: 0, ultima: Math.max(lim(T).min, 100) });
  T.fase = 'puntate'; T.scade = 0; T.mano = 1; T.giro++; return true;
}
// Torna alla sala d'attesa con gli stessi giocatori: le puntate non ancora giocate tornano indietro.
export function ricomincia(T) {
  for (const p of T.posti) conto(T, p.pid).fiches += p.puntata;
  T.posti = T.posti.filter(p => !p.via).map(p => nuovoPosto(p.pid)); riempi(T);
  Object.assign(T, { fase: 'sala', scade: 0, turno: null, banco: { carte: [], coperta: true } }); T.giro++; return true;
}

// Dopo una ricarica della pagina del banco: nessuno è ancora tornato, si aspetta un po'.
export function riprendi(T, t) {
  T.coda = [];
  if (T.fase === 'sala') { T.posti = []; return T }
  if (T.fase === 'puntate') { for (const p of T.posti) conto(T, p.pid).fiches += p.puntata; T.posti = []; T.scade = 0 }
  else { for (const p of T.posti) p.via = true; T.scade = T.fermo = t + 15000 }
  return T;
}
export function azzera(T) {
  if (T.fase !== 'puntate') return false;
  for (const p of T.posti) p.puntata = 0;
  for (const c of Object.values(T.conti)) Object.assign(c, { fiches: T.imp.fiches, ricariche: 0, ultima: Math.max(lim(T).min, 100) });
  T.scade = 0; T.giro++; return true;
}

// La mossa giusta secondo la strategia di base (più mazzi, raddoppio dopo la divisione).
export function consiglio(m, scoperta, puo) {
  const d = punti(scoperta) === 1 ? 11 : punti(scoperta), { tot, morbido } = valore(m.carte);
  const R = x => puo.raddoppia ? 'raddoppia' : x;
  if (puo.dividi) {
    const v = punti(m.carte[0]);
    if (v === 1 || v === 8 || v === 9 && d !== 7 && d < 10 || (v === 2 || v === 3 || v === 7) && d <= 7 || v === 6 && d <= 6 || v === 4 && (d === 5 || d === 6)) return 'dividi';
  }
  if (morbido) {
    if (tot >= 19) return 'stai';
    if (tot === 18) return d >= 3 && d <= 6 ? R('stai') : d <= 8 ? 'stai' : 'carta';
    if (tot === 17) return d >= 3 && d <= 6 ? R('carta') : 'carta';
    if (tot >= 15) return d >= 4 && d <= 6 ? R('carta') : 'carta';
    return d >= 5 && d <= 6 ? R('carta') : 'carta';
  }
  if (tot >= 17) return 'stai';
  if (tot >= 13) return d <= 6 ? 'stai' : 'carta';
  if (tot === 12) return d >= 4 && d <= 6 ? 'stai' : 'carta';
  if (tot === 11) return d === 11 ? 'carta' : R('carta');
  if (tot === 10) return d <= 9 ? R('carta') : 'carta';
  if (tot === 9) return d >= 3 && d <= 6 ? R('carta') : 'carta';
  return 'carta';
}

export function vista(T, pid, t) {
  const io = T.posti.findIndex(p => p.pid === pid), p = T.posti[io], c = conto(T, pid);
  const mio = T.turno && T.turno.p === io, aperte = T.banco.coperta ? T.banco.carte.slice(0, 1) : T.banco.carte;
  return {
    imp: T.imp, ...lim(T), fase: T.fase, mano: T.mano, k: T.giro, resta: T.scade ? Math.max(0, T.scade - t) : 0, mescolato: T.mescolato,
    banco: { carte: T.banco.carte.map((x, i) => T.banco.coperta && i ? null : x), tot: aperte.length ? valore(aperte).tot : 0, bj: !T.banco.coperta && bj(T.banco.carte) },
    posti: T.posti.map(x => {
      const k = conto(T, x.pid);
      return { nome: k.nome, fiches: k.fiches, ricariche: k.ricariche, via: x.via, puntata: x.puntata, assic: x.assic, assicNetto: x.assicNetto,
        mani: x.mani.map(m => ({ carte: m.carte, ...valore(m.carte), puntata: m.puntata, stato: m.stato, doppia: !!m.doppia, esito: m.esito || '', netto: m.netto || 0 })) };
    }),
    turno: T.turno, io, coda: T.coda.length, inCoda: T.coda.includes(pid), ultima: c ? c.ultima : 0,
    puo: p ? { punta: T.fase === 'puntate', ricarica: puoRicaricare(T, p), finito: !T.imp.ricarica && T.fase === 'puntate' && !p.puntata && c.fiches < lim(T).min,
      assicura: T.fase === 'assicurazione' && puoAssicurare(T, p), ...(mio ? mosse(T, p, p.mani[T.turno.m]) : {}) } : {},
    consiglio: !T.imp.consigli || !p ? '' : mio ? consiglio(p.mani[T.turno.m], T.banco.carte[0], mosse(T, p, p.mani[T.turno.m])) : T.fase === 'assicurazione' && puoAssicurare(T, p) ? 'no' : ''
  };
}
