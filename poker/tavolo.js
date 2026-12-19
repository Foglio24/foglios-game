import { apriTavolo, entraTavolo, battito, pulisci, scaduta, dimentica } from '../comune/rete.js?v=2';
import { avviso, partitaChiusa } from '../comune/ui.js?v=2';
import * as M from './motore.js?v=2';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n = x => Math.round(x).toLocaleString('it-IT', { useGrouping: 'always' });
const leggi = k => { try { return localStorage.getItem(k) } catch { return null } };
const scrivi = (k, v) => { try { localStorage.setItem(k, v) } catch { /* memoria bloccata */ } };
const IO = 'locale'; // il posto di chi tiene il banco

const via = /^#(tavolo|gioca)-(P[A-Z]{6})(-nuovo)?$/.exec(location.hash);
if (!via) location.replace('../');
const [, ruolo, codice, nuovo] = via || [], banco = ruolo === 'tavolo';
// «nuovo» vale una volta sola: ricaricando, il tavolo si riprende
if (nuovo) history.replaceState(null, '', '#tavolo-' + codice);
addEventListener('hashchange', () => location.reload());

let nome = pulisci(leggi('fg-nome') || ''), T = null, rete = null, v = null, fine = 0, durata = 1, siedo = leggi('fg-siedo-' + codice) !== '0';
let rilancio = null, inviato = -1, visto = '', carteViste = new Set(), manoVista = -1, toccava = false;

/* ---------- collegamento ---------- */
const suStato = (k, testo) => {
  $('live').dataset.k = k; $('live').textContent = { wait: 'Collegamento…', on: banco ? 'Tavolo aperto' : 'Collegato', off: 'Non collegato' }[k];
  $('live').title = $('live').textContent; $('conn').hidden = !testo; if ($('conn').textContent !== testo) $('conn').textContent = testo;
};
function cambiato() {
  scrivi('fg-pk-' + codice, JSON.stringify(T)); rete.diffondi(); mostra(M.vista(T, IO, Date.now()));
}
function fai(d) {
  if (banco) { if (M.azione(T, IO, d, Date.now())) cambiato() } else rete.invia({ ...d, t: 'az' });
}
function iniziaBanco() {
  let salvato = null; if (!nuovo) try { salvato = JSON.parse(leggi('fg-pk-' + codice)) } catch { /* tavolo illeggibile */ }
  if (!nuovo && (!salvato || scaduta(codice))) { dimentica(codice); return partitaChiusa(codice) }
  T = salvato?.v === 1 ? M.riprendi(salvato, Date.now()) : M.creaTavolo();
  rete = apriTavolo({
    gioco: 'poker', codice, nuovo: !!nuovo, suStato, suAvviso: avviso,
    suPronto: () => {
      scrivi('fg-ultimo-pk', codice);
      if (siedo) M.siede(T, IO, nome);
      cambiato(); battito(250, () => { if (M.passo(T, Date.now())) cambiato() });
      if (nuovo) invita();
    },
    suMessaggio: (pid, d) => {
      if (d.t === 'entra') { M.siede(T, pid, d.nome); cambiato() }
      else if (d.t === 'az' && M.azione(T, pid, d, Date.now())) cambiato();
    },
    suVia: pid => { M.esce(T, pid, Date.now()); cambiato() },
    statoPer: pid => ({ v: M.vista(T, pid, Date.now()) })
  });
}
function inizia() { if (banco) iniziaBanco(); else rete = entraTavolo({ gioco: 'poker', codice, nome: () => nome, suStato, suAvviso: avviso, suMessaggio: d => mostra(d.v) }) }

/* ---------- tavolo ---------- */
const SEME = { s: '♠', h: '♥', d: '♦', c: '♣' };
let ritardo = 0;
function carta(c, id) {
  const nuova = !carteViste.has(id + (c || '')); carteViste.add(id + (c || ''));
  const a = nuova ? ` nuova" style="animation-delay:${ritardo++ * 90}ms` : '';
  if (!c) return `<div class="carta dorso${a}" role="img" aria-label="carta coperta"></div>`;
  const s = c.slice(-1);
  return `<div class="carta${'hd'.includes(s) ? ' r' : ''}${a}"><b>${c.slice(0, -1)}</b><i>${SEME[s]}</i></div>`;
}
const gettone = x => `<span class="gett f${x >= 500 ? 500 : x >= 100 ? 100 : x >= 50 ? 50 : 10}"></span>${n(x)}`;
const iniziale = s => esc([...s][0].toUpperCase());

function posto(p, i) {
  const turno = v.fase === 'gioco' && !v.corsa && v.turno === i;
  const segni = (p.bottone ? '<span class="segno d" title="Mazziere">D</span>' : '') + (p.sb ? '<span class="segno">SB</span>' : '') + (p.bb ? '<span class="segno">BB</span>' : '');
  const carte = p.carte.length ? p.carte.map((c, k) => carta(c, `${v.mano}-${i}-${k}`)).join('') : '<div class="vuota"></div><div class="vuota"></div>';
  const sotto = p.vinto ? `<span class="esito su">Vince ${n(p.vinto)}</span>` : p.mano ? `<span class="esito">${esc(p.mano)}</span>`
    : p.detto ? `<span class="esito${p.stato === 'allin' ? ' allin' : ''}">${esc(p.detto)}</span>` : p.stato === 'fuori' && v.fase === 'gioco' ? '<span class="esito">Alla prossima</span>' : '';
  return `<article class="posto${turno ? ' turno' : ''}${p.stato === 'passa' || p.stato === 'fuori' ? ' spento' : ''}${p.via ? ' assente' : ''}${p.vinto ? ' vince' : ''}">
    <div class="mano">${carte}</div>
    <div class="targa"><i class="ini" aria-hidden="true">${iniziale(p.nome)}</i><b>${esc(p.nome)}</b><span>${n(p.fiches)}</span>${segni}</div>
    <div class="sotto">${p.puntata ? `<span class="punt">${gettone(p.puntata)}</span>` : ''}${sotto}</div></article>`;
}

const nomeDi = i => v.posti[i]?.nome || '';
const a_ = x => /^a/i.test(x) ? 'ad' : 'a';
function messaggio() {
  const io = v.posti[v.io];
  if (v.fase === 'attesa') {
    const pronti = v.posti.filter(p => !p.via && p.fiches > 0).length;
    return pronti < 2 ? ['Serve almeno un altro giocatore: invita qualcuno'] : ['La mano sta per cominciare'];
  }
  if (v.fase === 'esito') {
    const testo = v.esito.piatti.map(p => `${p.vince.map(nomeDi).join(' e ')} ${p.vince.length > 1 ? 'dividono' : 'vince'} ${n(p.tot)}${p.mano ? ' con ' + p.mano.toLowerCase() : ''}`).join(' · ');
    return [testo, !!io?.vinto];
  }
  if (v.corsa) return ['Carte scoperte: esce la tavola'];
  if (v.turno === v.io) return ['Tocca a te', true];
  return [`Tocca ${a_(nomeDi(v.turno))} ${nomeDi(v.turno)}`];
}

function mostra(x) {
  const termine = Date.now() + x.resta;
  if (x.resta && (!v?.resta || v.k !== x.k || termine > fine + 400)) durata = x.resta;
  fine = termine;
  const firma = JSON.stringify({ ...x, resta: !!x.resta }); if (firma === visto) return;
  if (x.mano !== manoVista) { manoVista = x.mano; carteViste = new Set() }
  if (!v || x.k !== v.k) { inviato = -1; rilancio = null }
  visto = firma; v = x; disegna();
}
function disegna() {
  ritardo = 0;
  // gli altri in ordine di giro, a partire da chi siede dopo di me
  const ordine = v.posti.map((p, i) => i), da = v.io >= 0 ? v.io + 1 : 0;
  $('altri').innerHTML = ordine.slice(da).concat(ordine.slice(0, da)).filter(i => i !== v.io).map(i => posto(v.posti[i], i)).join('');
  $('carte').innerHTML = Array.from({ length: 5 }, (_, k) => v.tavola[k] ? carta(v.tavola[k], `${v.mano}-t${k}`) : '<div class="vuota"></div>').join('');
  $('piatto').innerHTML = v.piatto ? `Piatto <b>${n(v.piatto)}</b>` : v.fase === 'attesa' ? `Bui ${v.piccolo} e ${v.grande}` : '';
  const io = v.posti[v.io];
  $('mio').innerHTML = io ? posto(io, v.io) + (v.miaMano && v.fase === 'gioco' ? `<p class="punto">Hai ${esc(v.miaMano.toLowerCase())}</p>` : '') : '';
  const [testo, mio] = messaggio();
  if ($('msg').textContent !== testo) $('msg').textContent = testo;
  $('msg').classList.toggle('io', !!mio);
  const tocca = v.fase === 'gioco' && !v.corsa && v.turno === v.io && v.io >= 0;
  if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
  toccava = tocca; document.title = tocca ? 'Tocca a te! Texas Hold\'em' : 'Texas Hold\'em';
  $('tempo').classList.toggle('io', tocca);
  comandi();
}
const bott = (a, t, c = '', off) => `<button data-a="${a}" class="${c}"${off ? ' disabled' : ''}>${t}</button>`;
const tondo = x => Math.round(x / 10) * 10;
function misure() { // quanto valgono i tasti rapidi del rilancio
  const r = v.puo.rilancia, vedi = v.alto - r.gia, dopo = v.piatto + vedi, lim = x => Math.max(r.min, Math.min(r.max, tondo(x)));
  return [['Minimo', r.min], ['Metà piatto', lim(v.alto + dopo / 2)], ['Piatto', lim(v.alto + dopo)], ['All-in', r.max]];
}
function comandi() {
  const io = v.posti[v.io], p = v.puo, fermo = inviato === v.k;
  let h = '';
  if (p.ricarica) h = bott('ricarica', 'Prendi altre 1.000 fiches', 'forte');
  else if (p.lascia && rilancio !== null) {
    const r = p.rilancia, verbo = v.alto ? 'Rilancia a' : 'Punta';
    h = `<div class="rapidi">${misure().map(([t, x]) => `<button data-r="${x}" class="${x === rilancio ? 'su' : ''}">${t}</button>`).join('')}</div>
      <input type="range" id="quanto" min="${r.min}" max="${r.max}" step="10" value="${rilancio}" aria-label="Quanto puntare">` +
      bott('annulla', 'Annulla', 'lieve') + bott('rilancia', rilancio === r.max ? `All-in ${n(rilancio)}` : `${verbo} ${n(rilancio)}`, 'forte', fermo);
  } else if (p.lascia) {
    const tutto = p.vedi && p.vedi >= io.fiches;
    h = bott('lascia', 'Lascia', '', fermo) + (p.check ? bott('check', 'Check', 'forte', fermo) : bott('vedi', tutto ? `All-in ${n(p.vedi)}` : `Vedi ${n(p.vedi)}`, 'forte', fermo)) +
      (p.rilancia ? bott('apri', v.alto ? 'Rilancia' : 'Punta', '', fermo) : '');
  } else {
    let t = '';
    if (!io) t = v.inCoda ? 'Tavolo pieno: ti siedi appena si libera un posto.' : banco ? 'Questo schermo fa solo da banco.' : '';
    else if (v.fase === 'gioco' && io.stato === 'fuori') t = 'Giochi dalla prossima mano.';
    else if (v.fase === 'gioco' && io.stato === 'passa') t = 'Hai lasciato: aspetta la prossima mano.';
    else if (v.fase === 'gioco' && io.stato === 'allin') t = 'Sei all-in: aspetta le carte.';
    else if (v.fase === 'gioco') t = 'Aspetta il tuo turno.';
    else if (v.fase === 'esito') t = 'La prossima mano sta per cominciare.';
    else t = 'Si gioca appena ci sono almeno due giocatori.';
    h = `<p>${t}</p>` + (v.fase === 'attesa' && v.posti.length < 2 ? bott('invita', 'Invita gli amici', 'lieve') : '');
  }
  $('azioni').innerHTML = h;
  $('azioni').classList.toggle('apri', rilancio !== null && !!p.lascia);
}
$('azioni').oninput = e => { if (e.target.id === 'quanto') { rilancio = +e.target.value; const b = $('azioni').querySelector('[data-a=rilancia]'); const r = v.puo.rilancia; b.textContent = rilancio === r.max ? `All-in ${n(rilancio)}` : `${v.alto ? 'Rilancia a' : 'Punta'} ${n(rilancio)}`; $('azioni').querySelectorAll('[data-r]').forEach(x => x.classList.toggle('su', +x.dataset.r === rilancio)) } };
$('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !v) return;
  const a = b.dataset.a;
  if (b.dataset.r) { rilancio = +b.dataset.r; return comandi() }
  if (a === 'apri') { rilancio = v.puo.rilancia.min; return comandi() }
  if (a === 'annulla') { rilancio = null; return comandi() }
  if (a === 'invita') return invita();
  if (a === 'ricarica') return fai({ a });
  const k = v.k; inviato = k;
  fai(a === 'rilancia' ? { a, n: rilancio, k } : { a, k });
  rilancio = null; comandi();
  setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; comandi() } }, 3000);
};
(function barra() {
  const r = v && v.resta ? Math.max(0, fine - Date.now()) : 0;
  $('tempo').firstChild.style.width = Math.min(100, r / durata * 100) + '%';
  requestAnimationFrame(barra);
})();

/* ---------- finestre ---------- */
const link = location.href.split('#')[0] + '#gioca-' + codice;
function invita() { if (!$('dInvita').open) $('dInvita').showModal() }
$('cod').textContent = $('cod2').textContent = codice;
$('bInvita').onclick = invita;
try { new QRCode($('qr'), { text: link, width: 460, height: 460, colorDark: '#172046', colorLight: '#ffffff' }) } catch { $('qr').hidden = true }
$('copia').onclick = async () => {
  try { await navigator.clipboard.writeText(link); $('copia').textContent = 'Link copiato' } catch { prompt('Copia il link:', link) }
  setTimeout(() => { $('copia').textContent = 'Copia il link' }, 2500);
};
const opzioni = () => {
  $('bSiedo').textContent = siedo ? 'Usa questo schermo solo come banco' : 'Gioca anche da questo schermo';
  $('bAzzera').disabled = !T || T.fase === 'gioco';
  $('notaBanco').textContent = 'Le fiches si azzerano tra una mano e l\'altra.';
};
$('bMenu').onclick = () => { $('soloBanco').hidden = !banco; opzioni(); $('dMenu').showModal() };
$('bSiedo').onclick = () => { siedo = !siedo; scrivi('fg-siedo-' + codice, siedo ? '1' : '0'); if (T && rete) { siedo ? M.siede(T, IO, nome) : M.esce(T, IO, Date.now()); cambiato() } opzioni() };
$('bAzzera').onclick = () => { if (confirm('Riportare tutti a 1.000 fiches? Le fiches di adesso si perdono.') && M.azzera(T)) { cambiato(); $('dMenu').close() } };
for (const b of document.querySelectorAll('[data-chiudi]')) b.onclick = () => b.closest('dialog').close();
const chiediNome = () => { $('nome').value = leggi('fg-nome') ? nome : ''; $('dNome').showModal() };
$('bNome').onclick = () => { $('dMenu').close(); chiediNome() };
$('dNome').oncancel = e => { if (!rete) e.preventDefault() };
$('fNome').onsubmit = e => {
  if (!$('nome').value.trim()) { e.preventDefault(); $('nome').focus(); return }
  nome = pulisci($('nome').value); scrivi('fg-nome', nome);
  if (!rete) inizia(); else if (!banco) rete.entra(); else if (siedo) { M.siede(T, IO, nome); cambiato() }
};
if (banco) {
  // chiudere questa pagina ferma il tavolo per tutti
  let ok = false;
  addEventListener('beforeunload', e => { if (!ok && v && v.posti.some((p, i) => i !== v.io)) { e.preventDefault(); e.returnValue = '' } });
  $('esci').onclick = e => { if (v?.posti.some((p, i) => i !== v.io) && !confirm('Se esci il tavolo si ferma per tutti. Potrai riprenderlo dalla home entro 5 minuti. Uscire?')) e.preventDefault(); else ok = true };
}
if (via) leggi('fg-nome') ? inizia() : chiediNome();
