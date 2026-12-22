// Suoni e voce. Niente file da scaricare: i suoni si fanno al momento, la voce è quella del dispositivo.
// Browser e telefoni permettono l'audio solo dopo un tocco: finché non arriva, si resta in silenzio.
const leggi = k => { try { return localStorage.getItem(k) } catch { return null } };
const scrivi = (k, v) => { try { localStorage.setItem(k, v) } catch { /* memoria bloccata */ } };
// ogni nota: [frequenza, quando parte, quanto dura, forma, volume]
const SUONI = {
  tocca: [[659, 0, .12], [880, .11, .22]],
  carta: [[190, 0, .05, 'triangle', .16], [120, .03, .05, 'triangle', .12]],
  dadi: [0, .07, .13, .2, .26, .35].map((q, i) => [150 + i % 3 * 55, q, .04, 'square', .05]),
  passo: [[392, 0, .1, 'sine', .12], [523, .08, .16, 'sine', .12]],
  poco: [[880, 0, .05, 'sine', .1]],
  fine: [[523, 0, .16], [659, .13, .16], [784, .26, .18], [1047, .4, .5]]
};
let ac = null, ultima = {};
const audio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume()?.catch?.(() => {}) } catch { /* niente audio qui */ } return ac };

export const acceso = k => leggi('fg-' + k) !== '0'; // k: 'suoni' o 'voce'
export function accendi(k, si) { scrivi('fg-' + k, si ? '1' : '0'); if (!si && k === 'voce') zitto(); if (si && k === 'suoni') suona('passo') }

export function suona(nome, dopo = 0) {
  // senza un tocco l'audio è fermo: le note resterebbero in fila e partirebbero tutte insieme dopo
  if (!acceso('suoni') || !ac || ac.state !== 'running' || document.hidden) return;
  const ora = ac.currentTime + dopo / 1000; if (ora - (ultima[nome] ?? -1) < .05) return; ultima[nome] = ora;
  try {
    for (const [f, q, d, forma = 'triangle', vol = .2] of SUONI[nome]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ora + q + .01;
      o.type = forma; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02);
    }
  } catch { /* un suono in meno non ferma il gioco */ }
}

const parla = () => 'speechSynthesis' in window;
export function zitto() { try { if (parla()) speechSynthesis.cancel() } catch { /* niente voce */ } }
export function leggiForte(testo) {
  if (!testo || !acceso('voce') || !parla() || document.hidden) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(testo); u.lang = 'it-IT'; u.rate = .95; speechSynthesis.speak(u) } catch { /* niente voce */ }
}

// Il primo tocco sblocca audio e voce; su iPhone l'audio si ferma ogni volta che si esce dalla pagina, quindi si riprova sempre.
let sbloccata = false;
export function prepara() {
  const sblocca = () => {
    if (acceso('suoni')) audio();
    if (!sbloccata && parla()) { sbloccata = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u) } catch { /* niente voce */ } }
  };
  for (const e of ['pointerup', 'keydown']) addEventListener(e, sblocca, { passive: true, capture: true });
  addEventListener('pagehide', zitto);
}
