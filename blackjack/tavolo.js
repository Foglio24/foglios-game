import { apriTavolo, entraTavolo, battito, pulisci, scaduta, dimentica } from '../comune/rete.js?v=2';
import { avviso, partitaChiusa } from '../comune/ui.js?v=2';
import * as M from './motore.js?v=2';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n = x => Math.round(x).toLocaleString('it-IT', { useGrouping: 'always' });
const leggi = k => { try { return localStorage.getItem(k) } catch { return null } };
const scrivi = (k, v) => { try { localStorage.setItem(k, v) } catch { /* memoria bloccata */ } };
const IO = 'locale'; // il posto di chi tiene il banco

const via = /^#(tavolo|gioca)-(B[A-Z]{6})(-nuovo)?$/.exec(location.hash);
if (!via) location.replace('../');
const [, ruolo, codice, nuovo] = via || [], banco = ruolo === 'tavolo';
// «nuovo» vale una volta sola: ricaricando, il tavolo si riprende
if (nuovo) history.replaceState(null, '', '#tavolo-' + codice);
addEventListener('hashchange', () => location.reload());

let nome = pulisci(leggi('fg-nome') || ''), T = null, rete = null, v = null, fine = 0, durata = 1, siedo = leggi('fg-siedo-' + codice) !== '0';
let bozza = null, cambia = false, inviato = -1, visto = '', carteViste = new Set(), manoVista = 0, toccava = false;

/* ---------- collegamento ---------- */
const suStato = (k, testo) => {
  $('live').dataset.k = k; $('live').textContent = { wait: 'Collegamento…', on: banco ? 'Tavolo aperto' : 'Collegato', off: 'Non collegato' }[k];
  $('live').title = $('live').textContent; $('conn').hidden = !testo; if ($('conn').textContent !== testo) $('conn').textContent = testo;
};
function cambiato() {
  scrivi('fg-bj-' + codice, JSON.stringify(T)); rete.diffondi(); mostra(M.vista(T, IO, Date.now()));
}
function fai(d) {
  if (banco) { if (M.azione(T, IO, d, Date.now())) cambiato() } else rete.invia({ ...d, t: 'az' });
}
function iniziaBanco() {
  let salvato = null; if (!nuovo) try { salvato = JSON.parse(leggi('fg-bj-' + codice)) } catch { /* tavolo illeggibile: se ne apre uno nuovo */ }
  if (!nuovo && (!salvato || scaduta(codice))) { dimentica(codice); return partitaChiusa(codice) }
  T = salvato?.v === 1 ? M.riprendi(salvato, Date.now()) : M.creaTavolo();
  rete = apriTavolo({
    gioco: 'blackjack', codice, nuovo: !!nuovo, suStato, suAvviso: avviso,
    suPronto: () => {
      scrivi('fg-ultimo-bj', codice);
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
function inizia() { if (banco) iniziaBanco(); else rete = entraTavolo({ gioco: 'blackjack', codice, nome: () => nome, suStato, suAvviso: avviso, suMessaggio: d => mostra(d.v) }) }

/* ---------- tavolo ---------- */
const SEME = { s: '♠', h: '♥', d: '♦', c: '♣' };
let ritardo = 0;
function carta(c, id) {
  const nuova = !carteViste.has(id); carteViste.add(id);
  const a = nuova ? ` nuova" style="animation-delay:${ritardo++ * 110}ms` : '';
  if (!c) return `<div class="carta dorso${a}" role="img" aria-label="carta coperta"></div>`;
  const s = c.slice(-1);
  return `<div class="carta${'hd'.includes(s) ? ' r' : ''}${a}"><b>${c.slice(0, -1)}</b><i>${SEME[s]}</i></div>`;
}
const totale = m => m.stato === 'bj' ? 'BJ' : m.morbido && m.stato === 'gioca' ? `${m.tot - 10}/${m.tot}` : m.tot;
const gettone = x => `<span class="gett f${x >= 500 ? 500 : x >= 100 ? 100 : x >= 50 ? 50 : 10}"></span>${n(x)}`;
const ESITI = { vince: m => `Vince ${n(m.netto)}`, bj: m => `Blackjack, vince ${n(m.netto)}`, pari: () => 'Pari', perde: m => `Perde ${n(-m.netto)}`, sballa: m => v.fase === 'esito' ? `Sballato, perde ${n(-m.netto || m.puntata)}` : 'Sballato' };

function posto(p, i) {
  const turno = v.turno?.p === i, mani = p.mani.length ? p.mani.map((m, j) => {
    const e = m.esito || (m.stato === 'sballa' ? 'sballa' : '');
    return `<div class="blocco${turno && v.turno.m === j ? ' att' : ''}"><div class="mano">${m.carte.map((c, k) => carta(c, `${i}-${j}-${k}-${c}`)).join('')}<span class="tot">${totale(m)}</span></div>
      <div class="sotto">${e ? `<span class="esito${m.netto > 0 ? ' su' : ''}">${ESITI[e](m)}</span>` : gettone(m.puntata)}</div></div>`;
  }).join('') : `<div class="blocco"><div class="mano"><div class="vuota"></div></div><div class="sotto">${p.puntata ? gettone(p.puntata) : v.fase === 'puntate' ? '' : 'Salta la mano'}</div></div>`;
  return `<article class="posto${turno ? ' turno' : ''}${p.via ? ' assente' : ''}"><div class="mani">${mani}</div>
    <div class="targa"><i class="ini" aria-hidden="true">${esc([...p.nome][0].toUpperCase())}</i><b>${esc(p.nome)}</b><span>${n(p.fiches)}${p.ricariche ? ` (${p.ricariche} ${p.ricariche > 1 ? 'ricariche' : 'ricarica'})` : ''}</span></div></article>`;
}

function messaggio() {
  const io = v.posti[v.io], f = v.fase;
  if (!v.posti.length) return ['Nessuno è ancora seduto'];
  if (f === 'puntate') {
    if (!io) return [v.inCoda ? 'Tavolo pieno: ti siedi appena si libera un posto' : 'Si punta'];
    if (v.puo.ricarica) return ['Hai finito le fiches', true];
    return io.puntata && !cambia ? ['Aspetto le altre puntate'] : ['Fai la tua puntata', true];
  }
  if (f === 'assicurazione') return v.puo.assicura ? ['Il banco ha un asso: ti assicuri?', true] : ['Il banco ha un asso'];
  if (f === 'gioco') {
    if (v.turno.p === v.io) return [`Tocca a te${io.mani.length > 1 ? `, mano ${v.turno.m + 1}` : ''}`, true];
    const x = v.posti[v.turno.p].nome; return [`Tocca ${/^a/i.test(x) ? 'ad' : 'a'} ${x}`];
  }
  if (f === 'banco') return [v.banco.tot && v.banco.bj ? 'Blackjack del banco' : 'Gioca il banco'];
  if (io?.mani.length) {
    const g = io.mani.reduce((s, m) => s + m.netto, 0) + io.assicNetto;
    return [g > 0 ? `Hai vinto ${n(g)}` : g < 0 ? `Hai perso ${n(-g)}` : 'Finisce pari', g > 0];
  }
  return [v.banco.tot > 21 ? 'Il banco ha sballato' : `Il banco fa ${v.banco.tot}`];
}

function mostra(x) {
  const termine = Date.now() + x.resta;
  if (x.resta && (!v?.resta || v.k !== x.k || termine > fine + 400)) durata = x.resta;
  fine = termine;
  const firma = x.fase + x.k + '|' + JSON.stringify({ ...x, resta: !!x.resta }); if (firma === visto) return;
  if (x.mano !== manoVista) { manoVista = x.mano; carteViste = new Set(); bozza = null; cambia = false }
  if (!v || x.k !== v.k) inviato = -1;
  visto = firma; v = x; disegna();
}
function disegna() {
  ritardo = 0;
  const bc = v.banco.carte;
  $('bCarte').innerHTML = bc.length ? bc.map((c, i) => carta(c, 'b' + i + c)).join('') + `<span class="tot">${v.banco.bj ? 'BJ' : v.banco.tot}</span>` : '<div class="vuota"></div><div class="vuota" style="margin-left:8px"></div>';
  $('posti').innerHTML = v.posti.map((p, i) => i === v.io ? '' : posto(p, i)).join('');
  $('mio').innerHTML = v.io >= 0 ? posto(v.posti[v.io], v.io) : '';
  const [testo, io] = messaggio();
  if ($('msg').textContent !== testo) $('msg').textContent = testo;
  $('msg').classList.toggle('io', !!io);
  const tocca = v.fase === 'gioco' && v.turno.p === v.io || !!v.puo.assicura;
  if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
  toccava = tocca; document.title = tocca ? 'Tocca a te! Blackjack' : 'Blackjack';
  $('tempo').classList.toggle('io', tocca || v.fase === 'puntate' && !v.posti[v.io]?.puntata);
  comandi();
}
const bott = (a, t, c = '', off) => `<button data-a="${a}" class="${c}"${off ? ' disabled' : ''}>${t}</button>`;
function comandi() {
  const io = v.posti[v.io], p = v.puo, fermo = inviato === v.k;
  let h = '';
  if (p.ricarica) h = bott('ricarica', 'Prendi altre 1.000 fiches', 'forte');
  else if (p.punta && (!io.puntata || cambia)) {
    const disp = io.fiches + io.puntata, tetto = Math.min(M.MAX, Math.floor(disp / M.MIN) * M.MIN);
    if (bozza === null) bozza = Math.min(io.puntata || v.ultima, tetto);
    h = `<div class="chips">${[10, 50, 100, 500].map(x => `<button data-f="${x}" aria-label="Aggiungi ${x}"${bozza + x > tetto ? ' disabled' : ''}><span class="gett f${x}">${x}</span></button>`).join('')}</div>` +
      bott('togli', 'Togli', 'lieve', !bozza) + bott('punta', bozza ? `Punta ${n(bozza)}` : 'Scegli le fiches', 'forte', !bozza);
  } else if (p.punta) h = `<p>Hai puntato ${n(io.puntata)}.</p>` + bott('cambia', 'Cambia', 'lieve');
  else if (p.assicura) h = bott('assicura', `Assicurati con ${n(io.puntata / 2)}`, '', fermo) + bott('no', 'No, grazie', 'forte', fermo);
  else if (p.carta) h = bott('carta', 'Carta', 'forte', fermo) + bott('stai', 'Stai', '', fermo) + (p.raddoppia ? bott('raddoppia', 'Raddoppia', '', fermo) : '') + (p.dividi ? bott('dividi', 'Dividi', '', fermo) : '');
  else h = `<p>${io ? { gioco: 'Aspetta il tuo turno.', assicurazione: 'Aspetto chi sta decidendo.', banco: 'Il banco scopre le carte.', esito: 'La prossima mano sta per cominciare.' }[v.fase] : v.inCoda ? 'Giochi dalla prossima mano libera.' : banco ? 'Questo schermo fa solo da banco.' : ''}</p>`;
  $('azioni').innerHTML = h;
}
$('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !v) return;
  const a = b.dataset.a;
  if (b.dataset.f) bozza += +b.dataset.f;
  else if (a === 'togli') bozza = 0;
  else if (a === 'cambia') { cambia = true; bozza = v.posti[v.io].puntata }
  else if (a === 'punta') {
    const prima = cambia; cambia = false; fai({ a, n: bozza });
    if (!banco && !prima) { b.disabled = true; setTimeout(() => { if (v.puo.punta) comandi() }, 3000); return }
  }
  else if (a === 'ricarica') return fai({ a });
  else { inviato = v.k; const k = v.k; comandi(); fai(a === 'no' ? { a: 'assicura', si: false } : a === 'assicura' ? { a, si: true } : { a, k }); setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; comandi() } }, 3000); return }
  disegna();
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
  $('bAzzera').disabled = T?.fase !== 'puntate';
  $('notaBanco').textContent = 'Le fiches si azzerano tra una mano e l\'altra, prima che si diano le carte.';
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
