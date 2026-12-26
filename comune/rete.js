// Collegamento comune a tutti i giochi. Stessa idea della tombola: niente account e niente server
// nostro, i messaggi passano da tre relè MQTT pubblici insieme e basta che ne risponda uno.
// Un dispositivo fa da banco (apriTavolo), gli altri si siedono (entraTavolo).
//
// In più rispetto alla tombola ogni giocatore ha una sua coppia di chiavi: ciò che il banco gli
// manda lo apre solo lui. Il codice partita fa trovare il tavolo, non fa leggere le carte altrui.
const PFX = 'foglios-game';
// public/public sono le credenziali che shiftr.io pubblica per il suo relè di prova
const RELE = [['broker.hivemq.com', 8884, '/mqtt'], ['broker.emqx.io', 8084, '/mqtt'], ['public.cloud.shiftr.io', 443, '/mqtt', 'public', 'public']];
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const te = new TextEncoder(), td = new TextDecoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unisci = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length } return o };
const sha = async (...p) => new Uint8Array(await crypto.subtle.digest('SHA-256', unisci(...p)));
// dove: 'localStorage' o 'sessionStorage', per nome: se la memoria è bloccata dà errore già solo nominarla
const leggi = (dove, k) => { try { return JSON.parse(globalThis[dove].getItem(k)) } catch { return null } };
const scrivi = (dove, k, v) => { try { globalThis[dove].setItem(k, JSON.stringify(v)) } catch { /* memoria piena o bloccata */ } };
const P256 = { name: 'ECDH', namedCurve: 'P-256' };

// La prima lettera dice il gioco: così la home sa dove portare chi ha solo il codice.
// La tombola ha codici di 6 lettere, gli altri giochi di 7.
export const LETTERE = { B: 'blackjack', P: 'poker', V: 'verita', M: 'sette', R: 'briscola', S: 'scopa', T: 'impostore', L: 'lupus', D: 'dadi', F: 'mercante' };
export function nuovoCodice(lettera) {
  let c = lettera || '';
  while (c.length < (lettera ? 7 : 6)) { const x = crypto.getRandomValues(new Uint8Array(1))[0]; if (x < 240) c += ABC[x % 24] }
  return c;
}

// I timer normali rallentano quando la scheda è in secondo piano, quelli di un worker no:
// il banco deve continuare a dare le carte anche se chi lo tiene guarda un'altra finestra.
export function battito(ms, f) {
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })));
    w.onmessage = () => f(); return () => w.terminate();
  } catch { const t = setInterval(f, ms); return () => clearInterval(t) }
}

let sveglio = null;
export async function tieniSveglio() {
  try { if (navigator.wakeLock && !sveglio) { sveglio = await navigator.wakeLock.request('screen'); sveglio.addEventListener('release', () => { sveglio = null }) } } catch { /* non permesso */ }
}

/* ---------- partite abbandonate ---------- */
// Nessun server conserva le partite: vivono solo nella memoria del dispositivo che le ha create.
// Finché la sua pagina è aperta, ogni 30 secondi annota «c'è qualcuno». Se quell'annotazione ha più
// di 5 minuti, la partita è rimasta vuota e si cancella appena si apre la home o il gioco.
export const SCADE = 5 * 60000;
const VIVO = 'fg-vivo-';
export const segnaVivo = codice => scrivi('localStorage', VIVO + codice, Date.now());
// senza annotazione la partita è di prima di questa regola: è comunque vecchia
export const scaduta = codice => !(Date.now() - (leggi('localStorage', VIVO + codice) || 0) < SCADE);
export function dimentica(codice) {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('fg-') && (k.endsWith('-' + codice) || localStorage.getItem(k) === codice)) localStorage.removeItem(k);
  } catch { /* memoria bloccata */ }
}
// Cancella tutte le partite di questo dispositivo vuote da più di 5 minuti; torna i codici cancellati.
export function pulisciVecchie() {
  const via = [];
  try {
    for (const k of Object.keys(localStorage)) {
      const m = /^fg-(?:bj|pk|vr|sm|br|sc|im|lu|da|mf)-([A-Z]{7})$/.exec(k);
      if (m && scaduta(m[1])) { dimentica(m[1]); via.push(m[1]) }
    }
    for (const k of Object.keys(localStorage)) if (k.startsWith(VIVO) && scaduta(k.slice(VIVO.length))) localStorage.removeItem(k);
  } catch { /* memoria bloccata */ }
  return via;
}

/* ---------- chiavi ---------- */
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export async function creaIdentita() {
  const k = await crypto.subtle.generateKey(P256, true, ['deriveBits']);
  return crypto.subtle.exportKey('jwk', k.privateKey);
}
export async function apriIdentita(jwk) {
  const pub = unisci(new Uint8Array([4]), b64(jwk.x), b64(jwk.y));
  return { jwk, pub, pid: await idDi(pub), priv: await crypto.subtle.importKey('jwk', jwk, P256, false, ['deriveBits']) };
}
// L'id di un giocatore è l'impronta della sua chiave: nessuno può presentarsi con l'id di un altro.
export const idDi = async pub => hex((await sha(pub)).slice(0, 12));
export async function chiaviTavolo(gioco, codice) {
  const base = await crypto.subtle.importKey('raw', te.encode(codice), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(`${PFX}/${gioco}`), iterations: 300000 }, base, 384));
  return { seme: bits.slice(0, 32), radice: hex(bits.slice(32)), key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
export async function chiaveCoppia(priv, pub, seme) {
  const altra = await crypto.subtle.importKey('raw', pub, P256, false, []);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: altra }, priv, 256));
  return crypto.subtle.importKey('raw', await sha(bits, seme), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function sigilla(key, canale, testo) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return unisci(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(canale) }, key, te.encode(testo))));
}
export async function dissigilla(key, canale, b) {
  return td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: te.encode(canale) }, key, b.slice(12)));
}

// Un'identità per scheda: due schede dello stesso browser sono due giocatori, una ricarica è lo stesso.
async function miaIdentita() {
  const prendi = jwk => !navigator.locks ? Promise.resolve(true) : new Promise(ok => {
    const basta = new AbortController(); setTimeout(() => basta.abort(), 1500); // AbortSignal.timeout manca sugli iPhone fermi a iOS 15
    navigator.locks.request('fg-io-' + jwk.x, { signal: basta.signal }, () => { ok(true); return new Promise(() => {}) }).catch(() => ok(false));
  });
  let jwk = leggi('sessionStorage', 'fg-io') || leggi('localStorage', 'fg-io');
  if (!jwk || !jwk.x || !await prendi(jwk)) {
    const prima = !leggi('localStorage', 'fg-io');
    jwk = await creaIdentita(); await prendi(jwk);
    if (prima) scrivi('localStorage', 'fg-io', jwk);
  }
  scrivi('sessionStorage', 'fg-io', jwk);
  return apriIdentita(jwk);
}

/* ---------- relè ---------- */
// Buste: 0 = chiave del tavolo, solo per presentarsi; 1 = chiave della coppia banco-giocatore,
// preceduta dalla chiave pubblica di chi scrive.
function apriRete({ gioco, codice, io, chi, suCollegato, suMessaggio, suErrore }) {
  const r = { vivo: true, clienti: [], da: Date.now(), at: 0, ultimo: 0, visti: new Map(), nomi: {}, coppie: new Map(), tx: Promise.resolve(), rx: Promise.resolve() };
  r.canale = async x => r.nomi[x] ||= `${PFX}/${r.radice}/${hex((await sha(te.encode(r.radice + x))).slice(0, 12))}`;
  r.coppia = async pub => { const h = hex(pub); if (!r.coppie.has(h)) r.coppie.set(h, await chiaveCoppia(r.io.priv, pub, r.seme)); return r.coppie.get(h) };
  r.online = () => navigator.onLine !== false && r.clienti.some(c => c.isConnected());
  r.spedisci = (canale, b) => r.clienti.forEach(c => { if (c.isConnected()) try { const m = new Paho.Message(b); m.destinationName = canale; m.qos = 0; c.send(m) } catch { /* riprova al prossimo giro */ } });
  // numerati: chi riceve scarta i doppioni degli altri relè e i messaggi arrivati in ritardo
  r.busta = async (a, pub, testo) => {
    const canale = await r.canale(a);
    return [canale, pub ? unisci(new Uint8Array([1]), r.io.pub, await sigilla(await r.coppia(pub), canale, testo)) : unisci(new Uint8Array([0]), await sigilla(r.key, canale, testo))];
  };
  r.numera = m => JSON.stringify({ ...m, _n: r.ultimo = Math.max(r.ultimo + 1, Date.now()) });
  r.manda = (a, pub, msg, dopo) => {
    if (!r.key || !r.vivo) return;
    const testo = r.numera(msg);
    r.tx = r.tx.then(async () => { const [c, b] = await r.busta(a, pub, testo); if (!r.vivo) return; r.spedisci(c, b); if (dopo) await dopo() }).catch(e => console.error(e));
  };
  r.chiudi = () => { r.vivo = false; r.clienti.forEach(c => { try { c.disconnect() } catch { /* già chiuso */ } }) };
  const ricevi = async (canale, b) => {
    let d, pub = null, pid = null;
    try {
      if (b[0] === 1) { pub = b.slice(1, 66); d = JSON.parse(await dissigilla(await r.coppia(pub), canale, b.slice(66))); pid = await idDi(pub) }
      else d = JSON.parse(await dissigilla(r.key, canale, b.slice(1)));
    } catch { return } // non è per noi
    if (!r.vivo || !d || typeof d !== 'object') return;
    const da = pid || 'tavolo:' + (d.hid || d.pub);
    if (!(d._n > (r.visti.get(da) || 0))) return;
    r.visti.set(da, d._n);
    await suMessaggio(d, pid, pub);
  };
  (async () => {
    if (!window.Paho) throw new Error('la libreria di collegamento non si è caricata. Controlla internet e ricarica la pagina');
    if (!window.crypto?.subtle) throw new Error('questo browser è troppo vecchio per giocare: aggiornalo');
    const [id, k] = await Promise.all([io, chiaviTavolo(gioco, codice)]);
    r.io = id; Object.assign(r, k);
    const mio = await r.canale(chi || id.pid);
    if (!r.vivo) return;
    for (const [host, porta, percorso, utente, password] of RELE) {
      const c = new Paho.Client(host, porta, percorso, 'fg-' + Math.random().toString(36).slice(2, 12)); r.clienti.push(c);
      const riprova = ms => setTimeout(() => { if (r.vivo && !c.isConnected()) prova() }, ms);
      const prova = () => {
        try {
          c.connect({
            useSSL: true, timeout: 8, keepAliveInterval: 10, cleanSession: true, ...(utente ? { userName: utente, password } : {}),
            onSuccess: () => {
              if (!r.vivo) { try { c.disconnect() } catch { /* già chiuso */ } return }
              c.subscribe(mio, { qos: 0, onSuccess: () => { if (r.vivo) { r.at ||= Date.now(); suCollegato() } } });
            },
            onFailure: () => riprova(4000)
          });
        } catch { riprova(4000) }
      };
      c.onConnectionLost = () => { if (r.vivo) riprova(2000) };
      c.onMessageArrived = m => { const b = new Uint8Array(m.payloadBytes); r.rx = r.rx.then(() => ricevi(mio, b)).catch(e => console.error(e)) };
      prova();
    }
  })().catch(e => suErrore(e.message));
  return r;
}

/* ---------- il banco ---------- */
// suPronto() quando il tavolo è aperto; suMessaggio(pid, d) con d.t 'entra' o le azioni del gioco;
// suVia(pid) quando uno esce o sparisce; statoPer(pid) ciò che quel giocatore può vedere;
// suStato(k, testo) con k 'wait' | 'on' | 'off'; suAvviso(testo) per chi entra e chi esce.
export function apriTavolo({ gioco, codice, nuovo, suPronto, suMessaggio, suVia, statoPer, suStato, suAvviso = () => {} }) {
  const hid = crypto.randomUUID(), gente = new Map(), blocco = new AbortController();
  let r = null, pronto = false, ferma = () => {}, giro = 0;
  // Gli avvisi viaggiano dentro lo stato, che si rimanda di continuo: un messaggio a parte si
  // potrebbe perdere. Chi esce viene annunciato dopo qualche secondo, perché chi ricarica la
  // pagina esce e rientra subito; dopo una ripresa del tavolo tutti rientrano e non si annuncia.
  const avvisi = [], uscite = new Map();
  let nAvv = 0, quieto = nuovo ? 0 : Infinity;
  const avvisa = testo => {
    avvisi.push({ n: nAvv = Math.max(nAvv + 1, Date.now()), testo }); if (avvisi.length > 8) avvisi.shift();
    suAvviso(testo); diffondi();
  };
  const chiave = 'fg-chiave-' + codice;
  const identita = async () => { let k = leggi('localStorage', chiave); if (!k) { k = await creaIdentita(); scrivi('localStorage', chiave, k) } return apriIdentita(k) };
  const scrividi = (pid, m) => { const g = gente.get(pid); if (g) r.manda(pid, g.pub, m) };
  const diffondi = () => { if (pronto) for (const [pid, g] of gente) if (g.dentro) scrividi(pid, { t: 'stato', ...statoPer(pid), avvisi }) };
  const controlla = () => {
    if (r.online()) { if (pronto) suStato('on', '') }
    else if (r.at || navigator.onLine === false || Date.now() - r.da > 12000) suStato('off', 'Questo dispositivo non è collegato: gli altri non vedono il tavolo. Controlla internet, intanto riprovo da solo.');
  };
  const esce = pid => {
    const g = gente.get(pid); gente.delete(pid); if (!g?.dentro) return;
    suVia(pid); if (Date.now() > quieto) uscite.set(pid, { nome: g.nome, quando: Date.now() });
  };
  const avvia = () => {
    suStato('wait', '');
    const via = () => { pronto = true; segnaVivo(codice); if (!nuovo) quieto = Date.now() + 15000; tieniSveglio(); controlla(); suPronto() };
    r = apriRete({
      gioco, codice, io: identita(), chi: 'host', suErrore: e => suStato('off', 'Collegamento non riuscito: ' + e + '.'),
      suCollegato: () => {
        if (pronto) { controlla(); diffondi(); return }
        if (nuovo) return via();
        r.manda('host', null, { t: 'host', hid }); // tavolo ripreso: lo sta già tenendo un altro dispositivo?
        setTimeout(() => { if (r.vivo && !pronto) via() }, 2000);
      },
      suMessaggio: async (d, pid, pub) => {
        if (!pid) {
          if (d.t === 'host' && d.hid !== hid && pronto) r.manda('host', null, { t: 'occupato', a: d.hid, hid });
          if (d.t === 'occupato' && d.a === hid && !pronto) { ferma(); r.chiudi(); suStato('off', `Il tavolo ${codice} è già aperto su un altro dispositivo: continua da lì, oppure creane uno nuovo.`) }
          if (d.t === 'ciao' && pronto && typeof d.pub === 'string' && /^[0-9a-f]{130}$/.test(d.pub)) {
            const k = Uint8Array.from(d.pub.match(/../g), x => parseInt(x, 16)); r.manda(await idDi(k), k, { t: 'chi' });
          }
          return;
        }
        if (!pronto) return;
        const g = gente.get(pid);
        if (d.t === 'entra') {
          const nome = pulisci(d.nome), era = g?.dentro;
          gente.set(pid, { pub, cid: d.cid, visto: Date.now(), dentro: true, nome });
          suMessaggio(pid, { t: 'entra', nome });
          if (uscite.has(pid)) uscite.delete(pid); // era solo una ricarica della pagina
          else if (!era && Date.now() > quieto) avvisa(`Entra ${nome}`);
          return;
        }
        // chi ricarica la pagina saluta e torna subito: si aspettano 8 secondi, così non perde né turno né voto
        if (d.t === 'via') { if (g?.cid === d.cid) g.visto = Math.min(g.visto, Date.now() - 22000); return }
        if (!g || g.cid !== d.cid) { r.manda(pid, pub, { t: 'chi' }); return } // ci eravamo persi: si ripresenti
        g.visto = Date.now();
        if (d.t !== 'ping') suMessaggio(pid, d);
      }
    });
    let giroPrima = Date.now();
    ferma = battito(2000, () => {
      controlla();
      // se era questo dispositivo a dormire o a non avere rete, gli altri non se ne sono andati
      const ora = Date.now(), dormito = ora - giroPrima > 6000; giroPrima = ora;
      if (dormito || !r.online()) for (const g of gente.values()) g.visto = Math.max(g.visto, ora - 10000);
      for (const [pid, g] of gente) if (Date.now() - g.visto > 30000) esce(pid);
      for (const [pid, u] of uscite) if (Date.now() - u.quando > 4000) { uscite.delete(pid); avvisa(`Esce ${u.nome}`) }
      if (++giro % 4 === 0) diffondi();
      if (giro % 15 === 0) segnaVivo(codice);
    });
  };
  if (!navigator.locks) avvia();
  else {
    let libero = false;
    setTimeout(() => { if (!libero && !blocco.signal.aborted) suStato('off', 'Questo tavolo è già aperto in un\'altra scheda: continua di là, oppure chiudila e il tavolo passa qui.') }, 1000);
    navigator.locks.request('fg-tavolo-' + codice, { signal: blocco.signal }, () => new Promise(fine => {
      if (blocco.signal.aborted) return fine();
      libero = true; blocco.signal.addEventListener('abort', () => fine()); avvia();
    })).catch(() => {});
  }
  const chiudi = () => { ferma(); r?.chiudi(); blocco.abort() };
  addEventListener('pagehide', chiudi);
  addEventListener('pageshow', e => { if (e.persisted) location.reload() });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tieniSveglio(); diffondi() } });
  return { diffondi, chiudi };
}

export const pulisci = n => String(n || '').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 20) || 'Senza nome';

/* ---------- chi si siede ---------- */
export function entraTavolo({ gioco, codice, nome, suMessaggio, suStato, suAvviso = () => {} }) {
  const cid = crypto.randomUUID(), io = miaIdentita();
  let banco = null, sentito = 0, saluto = null, ferma = () => {}, letto = null;
  // al primo stato gli avvisi vecchi si danno per letti
  const avvisi = a => {
    if (!Array.isArray(a)) return;
    const ultimo = a.reduce((n, x) => Math.max(n, +x.n || 0), 0);
    if (letto !== null) for (const x of a) if (x.n > letto && typeof x.testo === 'string') suAvviso(x.testo.slice(0, 60));
    letto = Math.max(letto || 0, ultimo);
  };
  const ciao = () => { if (r.io) r.manda('host', null, { t: 'ciao', pub: hex(r.io.pub) }) };
  const invia = m => {
    if (!banco) return ciao();
    // il saluto è già cifrato: mentre la pagina si chiude non c'è tempo di farlo
    r.manda('host', banco, { ...m, cid }, async () => { if (banco) saluto = await r.busta('host', banco, r.numera({ t: 'via', cid })) });
  };
  const entra = () => invia({ t: 'entra', nome: nome() });
  const r = apriRete({
    gioco, codice, io, suErrore: e => suStato('off', 'Collegamento non riuscito: ' + e + '.'),
    suCollegato: () => { tieniSveglio(); banco ? entra() : ciao() },
    suMessaggio: (d, pid, pub) => {
      if (!pid) return;
      if (!banco) banco = pub; else if (hex(banco) !== hex(pub)) return; // un solo banco per volta
      if (d.t === 'chi') return entra();
      if (d.t !== 'stato') return;
      sentito = Date.now(); suStato('on', ''); avvisi(d.avvisi); suMessaggio(d);
    }
  });
  ferma = battito(4000, () => {
    const ora = Date.now();
    if (!r.online()) { if (r.at || navigator.onLine === false || ora - r.da > 12000) suStato('off', 'Problema di rete: controlla di essere collegato a internet. Intanto riprovo da solo.'); return }
    if (sentito ? ora - sentito > 20000 : r.at && ora - r.at > 6000) {
      banco = null;
      suStato('wait', sentito ? 'Il banco non risponde: chi ha creato il tavolo deve tenere la pagina aperta. Intanto riprovo.' : `Nessun tavolo aperto con il codice ${codice}. Controlla il codice con chi l'ha creato: intanto riprovo da solo.`);
      return ciao();
    }
    invia({ t: 'ping' });
  });
  const chiudi = () => { ferma(); if (saluto) r.spedisci(...saluto); r.chiudi() };
  addEventListener('pagehide', chiudi);
  addEventListener('pageshow', e => { if (e.persisted) location.reload() });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && r.vivo) { tieniSveglio(); banco ? entra() : ciao() } });
  suStato('wait', '');
  return { invia, entra, chiudi };
}
