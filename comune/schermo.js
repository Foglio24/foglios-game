// Schermo intero su qualsiasi dispositivo.
// Dove il browser lo permette (computer, Android, iPad, molte smart TV) il tasto lo attiva e lo toglie.
// Dove non lo permette (iPhone, i browser dentro WhatsApp o Instagram) spiega l'alternativa:
// aggiungere il gioco alla schermata Home, da dove si apre come un'app, senza le barre del browser.
const doc = document, radice = doc.documentElement, ua = navigator.userAgent;
const supporta = () => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled) && !!(radice.requestFullscreen || radice.webkitRequestFullscreen);
const attivo = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
// aperto dall'icona sulla Home: è già un'app a tutto schermo
export const comeApp = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;

const ICONA = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="apri" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="chiudi" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';

export async function cambia() {
  try {
    if (attivo()) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen());
    else {
      if (radice.requestFullscreen) {
        await radice.requestFullscreen({ navigationUI: 'hide' });
        // certe app (le loro finestre interne) dicono di sì ma non cambiano niente: allora si spiega
        setTimeout(() => { if (!attivo()) istruzioni() }, 1500);
      } else radice.webkitRequestFullscreen();
    }
  } catch { if (!attivo()) istruzioni() }
}

// b: il tasto (anche vuoto: ci mette dentro l'icona). Con testo: true accanto all'icona compare la scritta.
export function tastoSchermo(b, { testo = false } = {}) {
  if (!b) return;
  if (comeApp() && !supporta()) { b.hidden = true; return }
  b.classList.add('schermo');
  const scrivi = () => {
    const on = attivo(), t = on ? 'Esci dallo schermo intero' : 'Schermo intero';
    b.innerHTML = ICONA + (testo ? `<span>${t}</span>` : '');
    b.classList.toggle('on', on); b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', on);
  };
  b.onclick = () => supporta() && !dentroApp ? cambia() : istruzioni();
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(e, scrivi);
  scrivi();
}

/* ---------- spiegazione per chi non può ---------- */
const iphone = /iPhone|iPod/.test(ua) || /iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1 && !supporta();
const android = /Android/.test(ua);
const dentroApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Telegram|Snapchat|TikTok|musical_ly|GSA\/|; wv\)/.test(ua);
const mac = /Macintosh|Mac OS X/.test(ua) && navigator.maxTouchPoints < 2 && !iphone;
// L'icona sulla Home è un'app a parte, con una memoria tutta sua: chi la usa a partita iniziata
// perde il posto (e chi ha creato il tavolo non lo riprende più). Quindi va fatto prima di entrare.
const inPartita = () => /^#(gioca|tavolo|host)-/.test(location.hash);
const ICONA_HOME = () => inPartita()
  ? 'Attenzione: fallo <b>prima</b> di entrare in una partita. Dall\'icona riscriverai il codice; se lo fai adesso perdi il posto in questa partita.'
  : 'Apri il gioco dalla nuova icona sulla Home e scrivi il codice della partita: si vede senza barre, come un\'app.';
function testi() {
  if (dentroApp) return ['Apri il gioco nel browser', [
    'Questa pagina è aperta dentro un\'altra app (WhatsApp, Instagram…), che non permette lo schermo intero.',
    `Tocca il menu dell'app (i tre puntini o l'icona in alto) e scegli <b>Apri nel browser</b>${iphone ? ' o <b>Apri in Safari</b>' : ''}.`,
    'Poi tocca di nuovo il tasto dello schermo intero.']];
  if (iphone) return ['Schermo intero su iPhone', [
    'Su iPhone Safari non lascia andare a schermo intero le pagine. Subito: gira il telefono in orizzontale e le barre di Safari si rimpiccioliscono. Per giocare sempre a tutto schermo, basta farlo una volta:',
    'Tocca <b>Condividi</b>: il quadrato con la freccia in su, in basso o accanto all\'indirizzo. Se non lo vedi, apri prima la pagina in Safari (l\'icona della bussola).',
    'Scorri e tocca <b>Aggiungi alla schermata Home</b>, poi <b>Aggiungi</b>.',
    ICONA_HOME()]];
  if (android) return ['Schermo intero', [
    'Questo browser non permette lo schermo intero alla pagina.',
    'Il modo più semplice: apri la pagina con Chrome, che lo schermo intero lo permette.',
    'Oppure apri il menu del browser (i tre puntini) e tocca <b>Installa app</b> o <b>Aggiungi a schermata Home</b>.',
    ICONA_HOME()]];
  return ['Schermo intero', [
    'Questo browser non permette alla pagina di andare a schermo intero da sola.',
    mac ? 'Premi insieme <b>Ctrl ⌃ + Cmd ⌘ + F</b>, oppure il pallino verde in alto a sinistra della finestra.' : 'Premi il tasto <b>F11</b> della tastiera, oppure scegli <b>Schermo intero</b> dal menu del browser.',
    'Sulle smart TV cerca <b>Schermo intero</b> nel menu del browser del televisore.']];
}
function istruzioni() {
  const [titolo, righe] = testi();
  // browser molto vecchi, senza finestre di dialogo: basta un avviso semplice
  if (typeof HTMLDialogElement !== 'function') { alert([titolo, ...righe].join('\n\n').replace(/<[^>]+>/g, '')); return }
  let d = doc.getElementById('dSchermo');
  if (d && d.dataset.dove !== location.hash) { d.remove(); d = null } // i testi dipendono da dove sei
  if (!d) {
    if (!doc.getElementById('sSchermo')) doc.head.insertAdjacentHTML('beforeend', `<style id="sSchermo">
#dSchermo{border:0;border-radius:18px;padding:22px;color:#4a3424;background:#fbf1dc;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;box-shadow:0 8px 0 #ecdcb6,0 20px 40px #0007;font:16px/1.5 Rubik,system-ui,sans-serif}
#dSchermo::backdrop{background:#000a}#dSchermo h2{font:400 22px/1.2 "Alfa Slab One",Georgia,serif;color:#a81722;margin:0 0 10px}
#dSchermo ol{margin:0 0 16px;padding-left:22px;display:grid;gap:8px}#dSchermo li::marker{color:#cf2430;font-weight:700}
#dSchermo button{width:100%;min-height:52px;border:0;border-radius:12px;background:#cf2430;color:#fff;font:700 18px Rubik,system-ui,sans-serif;box-shadow:0 5px 0 #7d0f18;cursor:pointer}</style>`);
    doc.body.insertAdjacentHTML('beforeend', `<dialog id="dSchermo" aria-labelledby="tSchermo"><h2 id="tSchermo">${titolo}</h2><p>${righe[0]}</p><ol>${righe.slice(1).map(r => `<li>${r}</li>`).join('')}</ol><button type="button">Ho capito</button></dialog>`);
    d = doc.getElementById('dSchermo'); d.dataset.dove = location.hash;
    d.querySelector('button').onclick = () => d.close();
    d.onclick = e => { if (e.target === d) d.close() };
  }
  if (!d.open) d.showModal();
}
