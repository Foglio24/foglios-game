import { avviaTavolo, gettone, $, esc, n, colori, avatar, metti, riscrivi } from '../comune/sala.js?v=12';
import { creaItaliane } from '../comune/italiane.js?v=2';
import * as M from './motore.js?v=2';

const schema = [
  { k: 'fiches', t: 'Fiches per giocatore', scelte: [[500, '500'], [1000, '1.000'], [2000, '2.000'], [5000, '5.000']] },
  { k: 'puntate', t: 'Puntata minima e massima', scelte: [['10-500', 'da 10 a 500'], ['10-1000', 'da 10 a 1.000'], ['50-2000', 'da 50 a 2.000'], ['100-5000', 'da 100 a 5.000']] },
  { k: 'pari', t: 'Se il banco fa gli stessi punti', scelte: [['banco', 'vince il banco (classico)'], ['pari', 'è pari e la puntata torna indietro']] },
  { k: 'matta', t: 'Il re di denari è la matta', nota: 'La matta vale quello che ti serve, da mezzo punto a 7.', si: true },
  { k: 'tempo', t: 'Tempo per decidere', scelte: [[15, '15 secondi'], [25, '25 secondi'], [45, '45 secondi']] },
  { k: 'ricarica', t: 'Chi finisce le fiches può prenderne altre', si: true }
];
const riassunto = i => {
  const [a, b] = i.puntate.split('-').map(Number);
  return [`${n(i.fiches)} fiches a testa`, `Puntate da ${n(a)} a ${n(b)}`, i.pari === 'pari' ? 'A parità la puntata torna indietro' : 'A parità vince il banco',
    i.matta ? 'Il re di denari è la matta' : 'Senza matta', `${i.tempo} secondi per decidere`, i.ricarica ? 'Chi finisce le fiches può ricaricare' : 'Chi finisce le fiches resta a guardare'];
};
const regole = `<li>Vince chi arriva più vicino a 7 e mezzo del banco, senza superarlo.</li>
  <li>Le carte da 1 a 7 valgono il loro numero. Fante, cavallo e re valgono mezzo punto.</li>
  <li>Ricevi una carta coperta: la vedi solo tu. Guardala, punta, poi chiedi <b>carta</b> oppure <b>stai</b>.</li>
  <li>Il re di denari è la matta: vale quello che ti serve.</li><li>Sette e mezzo con due carte paga il doppio.</li>
  <li>Il banco pesca finché non ha almeno 5.</li><li>Le fiches sono finte e non valgono denaro.</li>`;

const carte = creaItaliane(110);
let bozza = null, cambia = false, inviato = -1, manoVista = 0, toccava = false, v = null, tinte = [];
const ctx = avviaTavolo({ gioco: 'sette', lettera: 'M', titolo: 'Sette e mezzo', M, chiave: 'fg-sm-', ultimo: 'fg-ultimo-sm', minimo: 1, schema, riassunto, regole, disegna });

const mezzi = x => x % 1 ? `${Math.floor(x) || ''}½` : String(x);
const ESITI = { vince: p => `Vince ${n(p.netto)}`, doppio: p => `Sette e mezzo! +${n(p.netto)}`, pari: () => 'Pari', perde: p => `Perde ${n(-p.netto)}`, sballa: p => p.netto ? `Sballato, −${n(-p.netto)}` : 'Sballato' };
const senza = p => p.fiches + p.puntata < v.min;
const finita = () => v.fase === 'puntate' && !v.imp.ricarica && v.posti.length > 0 && v.posti.every(p => !p.puntata && senza(p));

function posto(p, i) {
  const mio = i === v.io, turno = v.turno === i, gioca = !!p.stato, e = p.esito || (p.stato === 'sballa' ? 'sballa' : '');
  const tot = p.tot ? `<span class="tot${p.stato === 'sballa' ? ' oltre' : p.tot === 7.5 && !p.parziale ? ' sette' : ''}">${mezzi(p.tot)}${p.parziale ? '+' : ''}</span>` : '';
  const sotto = e ? `<span class="esito${p.netto > 0 ? ' su' : p.netto < 0 || e === 'sballa' ? ' giu' : ''}">${mio || v.fase !== 'esito' ? ESITI[e](p) : p.netto > 0 ? `Vince ${n(p.netto)}` : p.netto < 0 ? `Perde ${n(-p.netto)}` : 'Pari'}</span>`
    : p.puntata ? `<span class="punt">${gettone(p.puntata)}</span>` : `<span class="esito giu">${senza(p) ? 'Senza fiches' : v.fase === 'puntate' ? mio ? 'Quanto punti?' : 'Decide…' : 'Salta la mano'}</span>`;
  const mani = `<div class="blocco${turno ? ' att' : ''}"><div class="mano">${p.carte.map((c, k) => carte.carta(c, `${i}-${k}`, { mezzo: true })).join('')}${tot}</div><div class="sotto">${sotto}</div></div>`;
  const scheda = `<div class="scheda"><span class="volto">${avatar(p, tinte[i])}</span><b>${esc(p.nome)}</b><span class="soldi">${n(p.fiches)}</span></div>`;
  return `<article class="posto${turno ? ' turno' : ''}${p.via ? ' assente' : ''}${p.netto > 0 ? ' vince' : ''}${!gioca && !p.puntata && v.fase !== 'puntate' ? ' spento' : ''}">${mio ? '' : scheda}<div class="mani">${mani}</div>${mio ? scheda : ''}</article>`;
}

function messaggio() {
  const io = v.posti[v.io], f = v.fase;
  if (!v.posti.length) return ['Nessuno è seduto al tavolo'];
  if (f === 'puntate') {
    if (!io) return [v.inCoda ? 'Tavolo pieno: ti siedi appena si libera un posto' : 'Si guarda la carta e si punta'];
    if (finita()) return ['Fiches finite per tutti: vince il banco'];
    if (v.puo.ricarica) return ['Hai finito le fiches', true];
    if (v.puo.finito) return ['Hai finito le fiches: guardi gli altri'];
    return io.puntata && !cambia ? ['Aspetto le altre puntate'] : ['Guarda la tua carta e punta', true];
  }
  if (f === 'gioco') { if (v.turno === v.io) return ['Tocca a te', true]; const x = v.posti[v.turno].nome; return [`Tocca ${/^a/i.test(x) ? 'ad' : 'a'} ${x}`] }
  if (f === 'banco') return ['Gioca il banco'];
  if (io?.esito) return [io.netto > 0 ? `Hai vinto ${n(io.netto)}` : io.netto < 0 ? `Hai perso ${n(-io.netto)}` : 'Finisce pari', io.netto > 0];
  return [v.banco.tot > 7.5 ? 'Il banco ha sballato' : `Il banco fa ${mezzi(v.banco.tot)}`];
}

function disegna(x, prima) {
  v = x; carte.giro();
  if (!prima || prima.k !== x.k) inviato = -1;
  if (v.mano !== manoVista) { manoVista = v.mano; carte.nuovaMano(); bozza = null; cambia = false }
  $('insegna').innerHTML = `Banco<small>Pesca finché non ha 5${v.imp.matta ? ' · re di denari matta' : ''}</small>`;
  const bc = v.banco.carte;
  metti($('bCarte'), bc.length ? bc.map((c, i) => carte.carta(c, 'b' + i, { mezzo: true })).join('') + (v.banco.tot ? `<span class="tot${v.banco.tot > 7.5 ? ' oltre' : ''}">${mezzi(v.banco.tot)}</span>` : '') : '<div class="vuota"></div>');
  tinte = colori(v.posti);
  metti($('posti'), v.posti.map((p, i) => i === v.io ? '' : posto(p, i)).join(''));
  $('tavolo').dataset.altri = v.posti.length - (v.io >= 0);
  metti($('mio'), v.io >= 0 ? posto(v.posti[v.io], v.io) : '');
  const [testo, io] = messaggio();
  if ($('msg').textContent !== testo) $('msg').textContent = testo;
  $('msg').classList.toggle('io', !!io);
  const tocca = v.fase === 'gioco' && v.turno === v.io;
  if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
  toccava = tocca; document.title = tocca ? 'Tocca a te! Sette e mezzo' : 'Sette e mezzo';
  ctx.tocca = tocca || v.fase === 'puntate' && !!v.posti[v.io] && !v.posti[v.io].puntata;
  comandi();
}
const bott = (a, t, c = '', off) => `<button data-a="${a}" class="${c}"${off ? ' disabled' : ''}>${t}</button>`;
function comandi() {
  const io = v.posti[v.io], p = v.puo, fermo = inviato === v.k;
  let h = '';
  if (p.ricarica) h = bott('ricarica', `Prendi altre ${n(v.imp.fiches)} fiches`, 'main');
  else if (finita()) h = ctx.banco ? bott('nuova', 'Nuova partita', 'main') : '<p>Chi ha creato il tavolo può iniziare un\'altra partita.</p>';
  else if (p.punta && !p.finito && (!io.puntata || cambia)) {
    const disp = io.fiches + io.puntata, tetto = Math.min(v.max, Math.floor(disp / 10) * 10);
    if (bozza === null) bozza = Math.min(Math.max(io.puntata || v.ultima, v.min), tetto);
    h = `<div class="chips">${[10, 50, 100, 500].filter(x => x <= v.max).map(x => `<button data-f="${x}" aria-label="Aggiungi ${x}"${bozza + x > tetto ? ' disabled' : ''}><span class="gett f${x}">${x}</span></button>`).join('')}</div>` +
      bott('togli', 'Togli', 'lieve', !bozza) + bott('punta', bozza >= v.min ? `Punta ${n(bozza)}` : `Minimo ${n(v.min)}`, 'main', bozza < v.min);
  } else if (p.punta && !p.finito) h = `<p>Hai puntato ${n(io.puntata)}.</p>` + bott('cambia', 'Cambia', 'lieve');
  else if (p.carta) h = bott('carta', 'Carta', 'main', fermo) + bott('stai', 'Stai', 'oro', fermo);
  else h = `<p>${io ? p.finito ? 'Guardi la mano: fiches finite.' : { gioco: 'Aspetta il tuo turno.', banco: 'Il banco scopre le carte.', esito: 'La prossima mano sta per cominciare.', puntate: '' }[v.fase] : v.inCoda ? 'Giochi dalla prossima mano libera.' : ctx.banco ? 'Questo schermo fa solo da banco.' : ''}</p>`;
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
  else { inviato = v.k; const k = v.k; comandi(); ctx.fai({ a, k }); setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; comandi() } }, 3000); return }
  comandi();
};
