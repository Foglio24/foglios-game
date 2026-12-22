import { avviaTavolo, creaCarte, gettone, $, esc, n, colori, avatar, metti, riscrivi } from '../comune/sala.js?v=10';
import * as M from './motore.js?v=5';

const schema = [
  { k: 'fiches', t: 'Fiches per giocatore', scelte: [[500, '500'], [1000, '1.000'], [2000, '2.000'], [5000, '5.000']] },
  { k: 'puntate', t: 'Puntata minima e massima', scelte: [['10-500', 'da 10 a 500'], ['10-1000', 'da 10 a 1.000'], ['50-2000', 'da 50 a 2.000'], ['100-5000', 'da 100 a 5.000']] },
  { k: 'paga', t: 'Il blackjack paga', scelte: [['3:2', '3 a 2 (classico)'], ['6:5', '6 a 5 (più duro)']] },
  { k: 's17', t: 'Con 17 morbido (asso e 6) il banco', scelte: [[true, 'si ferma (classico)'], [false, 'pesca ancora']] },
  { k: 'tempo', t: 'Tempo per decidere', scelte: [[15, '15 secondi'], [25, '25 secondi'], [45, '45 secondi']] },
  { k: 'ricarica', t: 'Chi finisce le fiches può prenderne altre', si: true },
  { k: 'consigli', t: 'Consigli per chi impara', nota: 'Sotto i tasti compare la mossa migliore e il tasto giusto si illumina.', si: true }
];
const riassunto = i => {
  const [a, b] = i.puntate.split('-').map(Number);
  return [`${n(i.fiches)} fiches a testa`, `Puntate da ${n(a)} a ${n(b)}`, `Il blackjack paga ${i.paga.replace(':', ' a ')}`,
    `Con 17 morbido il banco ${i.s17 ? 'si ferma' : 'pesca'}`, `${i.tempo} secondi per decidere`,
    i.ricarica ? 'Chi finisce le fiches può ricaricare' : 'Chi finisce le fiches resta a guardare', ...(i.consigli ? ['Consigli attivi per chi impara'] : [])];
};
const regole = `<li>Vince chi arriva più vicino a 21 del banco, senza superarlo. Le figure valgono 10, l'asso 1 oppure 11.</li>
  <li>Asso e figura con le prime due carte fanno blackjack.</li><li>Il banco pesca fino a 16 e si ferma a 17.</li>
  <li><b>Carta</b>: ne prendi un'altra. <b>Stai</b>: ti fermi.</li><li><b>Raddoppia</b>: punti il doppio e ricevi una sola carta.</li>
  <li><b>Dividi</b>: due carte dello stesso valore diventano due mani. Con gli assi ricevi una carta per mano.</li>
  <li><b>Assicurazione</b>: se il banco mostra un asso puoi puntare la metà. Se ha blackjack ti paga 2 a 1.</li><li>Le fiches sono finte e non valgono denaro.</li>`;

const carte = creaCarte(110);
let bozza = null, cambia = false, inviato = -1, manoVista = 0, toccava = false, v = null, tinte = [];
const ctx = avviaTavolo({ gioco: 'blackjack', lettera: 'B', titolo: 'Blackjack', M, chiave: 'fg-bj-', ultimo: 'fg-ultimo-bj', minimo: 1, schema, riassunto, regole, disegna });

const totale = m => m.stato === 'bj' ? 'BJ' : m.morbido && m.stato === 'gioca' ? `${m.tot - 10}/${m.tot}` : m.tot;
const ESITI = { vince: m => `Vince ${n(m.netto)}`, bj: m => `Blackjack! +${n(m.netto)}`, pari: () => 'Pari', perde: m => `Perde ${n(-m.netto)}`, sballa: m => v.fase === 'esito' ? `Sballato, −${n(-m.netto || m.puntata)}` : 'Sballato' };
const MOSSE = { carta: 'Carta', stai: 'Stai', raddoppia: 'Raddoppia', dividi: 'Dividi', no: 'No, grazie' };

const senza = p => p.fiches + p.puntata < v.min; // non può più puntare
const finita = () => v.fase === 'puntate' && !v.imp.ricarica && v.posti.length > 0 && v.posti.every(p => !p.puntata && senza(p));
function posto(p, i) {
  const mio = i === v.io, turno = v.turno?.p === i, sceglie = v.fase === 'puntate' && !p.puntata;
  const mani = p.mani.map((m, j) => {
    const e = m.esito || (m.stato === 'sballa' ? 'sballa' : '');
    return `<div class="blocco${turno && v.turno.m === j ? ' att' : ''}"><div class="mano">${m.carte.map((c, k) => carte.carta(c, `${i}-${j}-${k}`)).join('')}<span class="tot${m.stato === 'sballa' ? ' oltre' : ''}">${totale(m)}</span></div>
      <div class="sotto">${e ? `<span class="esito${m.netto > 0 ? ' su' : m.netto < 0 || e === 'sballa' ? ' giu' : ''}">${mio || v.fase !== 'esito' ? ESITI[e](m) : m.netto > 0 ? `Vince ${n(m.netto)}` : m.netto < 0 ? `Perde ${n(-m.netto)}` : 'Pari'}</span>` : `<span class="punt">${gettone(m.puntata)}</span>`}</div></div>`;
  }).join('') || `<div class="blocco"><div class="mano"><div class="vuota"></div></div><div class="sotto">${p.puntata ? `<span class="punt">${gettone(p.puntata)}</span>` : `<span class="esito giu">${senza(p) ? 'Senza fiches' : sceglie ? mio ? 'Quanto punti?' : 'Sta puntando…' : 'Salta la mano'}</span>`}</div></div>`;
  const esito = v.fase === 'esito' && p.mani.length ? p.mani.reduce((s, m) => s + m.netto, 0) : 0;
  const scheda = `<div class="scheda"><span class="volto">${avatar(p, tinte[i])}</span><b>${esc(p.nome)}</b><span class="soldi">${n(p.fiches)}</span></div>`;
  return `<article class="posto${turno ? ' turno' : ''}${p.via ? ' assente' : ''}${esito > 0 ? ' vince' : ''}${!p.mani.length && !p.puntata && v.fase !== 'puntate' ? ' spento' : ''}${p.mani.length > 1 ? ' divisa' : ''}">${mio ? '' : scheda}<div class="mani">${mani}</div>${mio ? scheda : ''}</article>`;
}

function messaggio() {
  const io = v.posti[v.io], f = v.fase;
  if (!v.posti.length) return ['Nessuno è seduto al tavolo'];
  if (f === 'puntate') {
    if (!io) return [v.inCoda ? 'Tavolo pieno: ti siedi appena si libera un posto' : 'Si punta'];
    if (finita()) return ['Fiches finite per tutti: vince il banco'];
    if (v.puo.ricarica) return ['Hai finito le fiches', true];
    if (v.puo.finito) return ['Hai finito le fiches: guardi gli altri'];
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

function disegna(x, prima) {
  v = x; carte.giro();
  if (!prima || prima.k !== x.k) inviato = -1;
  if (v.mano !== manoVista) { manoVista = v.mano; carte.nuovaMano(); bozza = null; cambia = false }
  $('insegna').innerHTML = `Banco<small>Paga ${v.imp.paga.replace(':', ' a ')} · ${v.imp.s17 ? 'sta' : 'pesca'} su 17 morbido</small>`;
  const bc = v.banco.carte;
  metti($('bCarte'), bc.length ? bc.map((c, i) => carte.carta(c, 'b' + i)).join('') + `<span class="tot">${v.banco.bj ? 'BJ' : v.banco.tot}</span>` : '<div class="vuota"></div><div class="vuota" style="margin-left:8px"></div>');
  tinte = colori(v.posti);
  metti($('posti'), v.posti.map((p, i) => i === v.io ? '' : posto(p, i)).join(''));
  $('tavolo').dataset.altri = v.posti.length - (v.io >= 0);
  metti($('mio'), v.io >= 0 ? posto(v.posti[v.io], v.io) : '');
  const [testo, io] = messaggio();
  if ($('msg').textContent !== testo) $('msg').textContent = testo;
  $('msg').classList.toggle('io', !!io);
  const tocca = v.fase === 'gioco' && v.turno.p === v.io || !!v.puo.assicura;
  if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
  toccava = tocca; document.title = tocca ? 'Tocca a te! Blackjack' : 'Blackjack';
  ctx.tocca = tocca || v.fase === 'puntate' && !!v.posti[v.io] && !v.posti[v.io].puntata;
  $('aiuto').innerHTML = v.consiglio ? `Consiglio: <b>${MOSSE[v.consiglio]}</b>` : '';
  comandi();
}
const bott = (a, t, c = '', off) => `<button data-a="${a}" class="${c}${v.consiglio === a || v.consiglio === 'no' && a === 'no' ? ' consigliato' : ''}"${off ? ' disabled' : ''}>${t}</button>`;
function comandi() {
  const io = v.posti[v.io], p = v.puo, fermo = inviato === v.k;
  let h = '';
  if (p.ricarica) h = bott('ricarica', `Prendi altre ${n(v.imp.fiches)} fiches`, 'main');
  else if (finita()) h = ctx.banco ? bott('nuova', 'Nuova partita', 'main') : '<p>Chi ha creato il tavolo può iniziare un\'altra partita.</p>';
  else if (p.punta && !p.finito && (!io.puntata || cambia)) {
    const disp = io.fiches + io.puntata, tetto = Math.min(v.max, Math.floor(disp / 10) * 10);
    if (bozza === null) bozza = Math.min(Math.max(io.puntata || v.ultima, v.min), tetto);
    const pezzi = [10, 50, 100, 500].filter(x => x <= v.max);
    h = `<div class="chips">${pezzi.map(x => `<button data-f="${x}" aria-label="Aggiungi ${x}"${bozza + x > tetto ? ' disabled' : ''}><span class="gett f${x}">${x}</span></button>`).join('')}</div>` +
      bott('togli', 'Togli', 'lieve', !bozza) + bott('punta', bozza >= v.min ? `Punta ${n(bozza)}` : `Minimo ${n(v.min)}`, 'main', bozza < v.min);
  } else if (p.punta && !p.finito) h = `<p>Hai puntato ${n(io.puntata)}.</p>` + bott('cambia', 'Cambia', 'lieve');
  else if (p.assicura) h = bott('assicura', `Assicurati con ${n(io.puntata / 2)}`, '', fermo) + bott('no', 'No, grazie', 'main', fermo);
  else if (p.carta) h = bott('carta', 'Carta', 'main', fermo) + bott('stai', 'Stai', 'oro', fermo) + (p.raddoppia ? bott('raddoppia', 'Raddoppia', '', fermo) : '') + (p.dividi ? bott('dividi', 'Dividi', '', fermo) : '');
  else h = `<p>${io ? p.finito ? 'Guardi la mano: fiches finite.' : { gioco: 'Aspetta il tuo turno.', assicurazione: 'Aspetto chi sta decidendo.', banco: 'Il banco scopre le carte.', esito: 'La prossima mano sta per cominciare.', puntate: '' }[v.fase] : v.inCoda ? 'Giochi dalla prossima mano libera.' : ctx.banco ? 'Questo schermo fa solo da banco.' : ''}</p>`;
  metti($('azioni'), h);
}
$('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !v) return;
  const a = b.dataset.a;
  if (b.dataset.f) bozza += +b.dataset.f;
  else if (a === 'togli') bozza = 0;
  else if (a === 'cambia') { cambia = true; bozza = v.posti[v.io].puntata }
  else if (a === 'punta') {
    const prima = cambia; cambia = false; ctx.fai({ a, n: bozza });
    if (!ctx.banco && !prima) { b.disabled = true; setTimeout(() => { if (v.puo.punta) { riscrivi($('azioni')); comandi() } }, 3000); return }
  }
  else if (a === 'ricarica') return ctx.fai({ a });
  else if (a === 'nuova') return ctx.comando(T => M.ricomincia(T));
  else { inviato = v.k; const k = v.k; comandi(); ctx.fai(a === 'no' ? { a: 'assicura', si: false } : a === 'assicura' ? { a, si: true } : { a, k }); setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; comandi() } }, 3000); return }
  comandi();
};
