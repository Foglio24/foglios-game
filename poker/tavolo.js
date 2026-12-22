import { avviaTavolo, creaCarte, gettone, $, esc, n, colori, avatar, metti, riscrivi } from '../comune/sala.js?v=11';
import * as M from './motore.js?v=6';

const schema = [
  { k: 'fiches', t: 'Fiches per giocatore', scelte: [[500, '500'], [1000, '1.000'], [2000, '2.000'], [5000, '5.000']] },
  { k: 'bui', t: 'Bui di partenza (piccolo e grande)', scelte: [['5-10', '5 e 10'], ['10-20', '10 e 20'], ['25-50', '25 e 50'], ['50-100', '50 e 100']] },
  { k: 'durata', t: 'Durata della partita', nota: 'I bui salgono 10 volte in questo tempo: così la partita si chiude più o meno quando avete scelto.',
    scelte: [[30, '30 minuti'], [45, '45 minuti'], [60, '1 ora'], [90, '1 ora e mezza'], [120, '2 ore'], [0, 'Senza limite: i bui non salgono']] },
  { k: 'ricarica', t: 'Chi finisce le fiches', nota: 'Ricaricare vuol dire prendere altre fiches come quelle di partenza.', scelte: [['inizio', 'ricarica solo nella prima metà'], ['mai', 'è eliminato (torneo)'], ['sempre', 'ricarica quando vuole']] },
  { k: 'tempo', t: 'Tempo per decidere', scelte: [[15, '15 secondi'], [30, '30 secondi'], [60, '1 minuto']] },
  { k: 'aiuto', t: 'Mostra il punto che hai in mano', nota: 'Per esempio «Hai doppia coppia»: utile a chi impara.', si: true }
];
const durataTesto = m => m === 90 ? '1 ora e mezza' : m >= 60 ? `${m / 60} or${m === 60 ? 'a' : 'e'}` : `${m} minuti`;
const riassunto = i => {
  const [p, g] = i.bui.split('-').map(Number);
  return [`${n(i.fiches)} fiches a testa`, i.durata ? `Bui ${p} e ${g}, salgono ogni ${i.durata / M.LIVELLI} minuti` : `Bui fissi a ${p} e ${g}`,
    i.durata ? `Partita di circa ${durataTesto(i.durata)}` : 'Partita senza limite di tempo',
    { inizio: 'Ricariche solo nella prima metà, poi è torneo', mai: 'Torneo: chi finisce le fiches è eliminato', sempre: 'Chi finisce le fiches può ricaricare' }[i.ricarica],
    `${i.tempo} secondi per decidere`, ...(i.aiuto ? ['Si vede il punto che hai in mano'] : [])];
};
const regole = `<li>Ognuno riceve due carte coperte. In tavola escono tre carte (flop), poi una (turn), poi l'ultima (river). Prima di ogni uscita si punta.</li>
  <li>Vince la mano migliore di cinque carte, scelte tra le tue due e le cinque in tavola.</li>
  <li>Dalla più forte: scala reale, scala colore, poker, full, colore, scala, tris, doppia coppia, coppia, carta alta.</li>
  <li><b>Check</b>: passi senza puntare. <b>Vedi</b>: metti quanto l'ultima puntata. <b>Rilancia</b>: punti di più. <b>Lascia</b>: abbandoni la mano.</li>
  <li>I due giocatori dopo il mazziere (D) mettono i bui: piccolo (SB) e grande (BB). Con la durata scelta i bui salgono col tempo.</li>
  <li>Chi va all-in con meno fiches può vincere solo la parte di piatto che ha coperto.</li><li>Le fiches sono finte e non valgono denaro.</li>`;

const carte = creaCarte(90);
let rilancio = null, inviato = -1, manoVista = -1, toccava = false, v = null, ricevuto = 0, tinte = [];
const ctx = avviaTavolo({ gioco: 'poker', lettera: 'P', titolo: "Texas Hold'em", M, chiave: 'fg-pk-', ultimo: 'fg-ultimo-pk', minimo: 2, schema, riassunto, regole, disegna });

const nomeDi = i => v.posti[i]?.nome || '';
const tintaDi = nome => tinte[v.posti.findIndex(p => p.nome === nome)] || '#56657a'; // chi è andato via resta grigio
const a_ = x => /^a/i.test(x) ? 'ad' : 'a';
const orologio = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };

// Un posto al tavolo. Finché le carte sono coperte si vede il giocatore; quando si scoprono, le carte prendono il suo posto.
function posto(p, i, lato) {
  const mio = i === v.io, turno = v.fase === 'gioco' && !v.corsa && v.turno === i, viste = p.carte.length && p.carte[0];
  const coperto = !mio && viste; // sopra le carte scoperte resta solo il mazziere
  const segni = (p.bottone ? '<span class="segno d" title="Mazziere">D</span>' : '') + (p.sb && !coperto ? '<span class="segno" title="Piccolo buio">SB</span>' : '') + (p.bb && !coperto ? '<span class="segno" title="Grande buio">BB</span>' : '');
  const mano = p.carte.map((c, k) => carte.carta(c, `${v.mano}-${i}-${k}`)).join('');
  const [testo, tipo] = p.vinto ? [`Vince ${n(p.vinto)}`, 'su'] : p.mano ? [p.mano, ''] : p.eliminato ? ['Eliminato', 'giu'] : p.via ? ['Uscito', 'giu']
    : p.detto ? [p.puntata ? p.detto.replace(/( a)? \d+$/, '') : p.detto, p.stato === 'allin' ? 'allin' : p.stato === 'passa' ? 'giu' : '']
    : turno && !mio ? ['Pensa…', 'ora'] : p.stato === 'fuori' && v.fase === 'gioco' ? ['Alla prossima', 'giu'] : ['', ''];
  const faccia = `<span class="volto">${avatar(p, tinte[i])}</span>`;
  return `<article class="posto ${lato}${turno ? ' turno' : ''}${p.stato === 'passa' || p.stato === 'fuori' ? ' spento' : ''}${p.via ? ' assente' : ''}${p.vinto ? ' vince' : ''}">
    ${mio ? `<div class="mano">${mano || '<div class="vuota"></div><div class="vuota"></div>'}</div>` : ''}
    <div class="scheda">${mio ? faccia : `<div class="testa">${viste ? `<div class="mano">${mano}</div>` : `${faccia}${mano ? `<div class="mano coperte">${mano}</div>` : ''}`}</div>`}
      <b>${esc(p.nome)}</b><span class="soldi">${n(p.fiches)}</span>${segni ? `<span class="segni">${segni}</span>` : ''}</div>
    <div class="sotto">${testo ? `<span class="esito ${tipo}">${esc(testo)}</span>` : ''}${p.puntata ? `<span class="punt">${gettone(p.puntata)}</span>` : ''}</div></article>`;
}

function messaggio() {
  const io = v.posti[v.io];
  if (v.fase === 'fine') return [v.classifica?.[0] ? `${v.classifica[0].nome} vince la partita!` : 'Partita finita', v.classifica?.[0] && io && v.classifica[0].nome === io.nome];
  if (v.fase === 'attesa') return v.posti.filter(p => !p.via && p.fiches > 0).length < 2 ? ['Serve almeno un altro giocatore con delle fiches'] : ['La mano sta per cominciare'];
  if (v.fase === 'esito') return [v.esito.piatti.map(p => `${p.vince.map(nomeDi).join(' e ')} ${p.vince.length > 1 ? 'dividono' : 'vince'} ${n(p.tot)}${p.mano ? ' con ' + p.mano.toLowerCase() : ''}`).join(' · '), !!io?.vinto];
  if (v.corsa) return ['Carte scoperte: esce la tavola'];
  if (v.turno === v.io) return ['Tocca a te', true];
  return [`Tocca ${a_(nomeDi(v.turno))} ${nomeDi(v.turno)}`];
}
function scriviBui() {
  if (!v || v.fase === 'sala') return;
  const b = v.bui, tra = b.poi ? b.tra - (Date.now() - ricevuto) : 0;
  $('bui').textContent = v.fase === 'fine' ? '' : `Bui ${n(b.piccolo)}/${n(b.grande)}` + (b.poi ? (tra > 0 ? ` · salgono a ${n(b.poi / 2)}/${n(b.poi)} tra ${orologio(tra)}` : ` · dalla prossima mano ${n(b.poi / 2)}/${n(b.poi)}`) : '');
  if (v.puo.ricarica && v.fineRicariche) $('aiuto').textContent = `Puoi ricaricare ancora per ${orologio(v.fineRicariche - (Date.now() - ricevuto))}`;
}
setInterval(scriviBui, 1000);

function disegna(x, prima) {
  v = x; ricevuto = Date.now(); carte.giro();
  if (v.mano !== manoVista) { manoVista = v.mano; carte.nuovaMano() }
  if (!prima || prima.k !== v.k) { inviato = -1; rilancio = null }
  const io = v.posti[v.io], ordine = v.posti.map((p, i) => i), da = v.io >= 0 ? v.io + 1 : 0;
  // come a un tavolo vero: il primo dopo di me è alla mia sinistra, l'ultimo alla mia destra, gli altri di fronte
  const giro = ordine.slice(da).concat(ordine.slice(0, da)).filter(i => i !== v.io), lati = giro.length > 1;
  tinte = colori(v.posti);
  const fila = lati ? giro.slice(1, -1) : giro;
  metti($('altri'), (lati ? posto(v.posti[giro[0]], giro[0], 'sx') : '') + `<div class="fila">${fila.map(i => posto(v.posti[i], i, 'su')).join('')}</div>` + (lati ? posto(v.posti[giro.at(-1)], giro.at(-1), 'dx') : ''));
  $('tavolo').dataset.altri = giro.length; $('tavolo').classList.toggle('finita', v.fase === 'fine');
  if (v.fase === 'fine') {
    metti($('carte'), `<div class="podio"><h2>Classifica</h2><ol>${v.classifica.map(c => `<li>${avatar(c, tintaDi(c.nome))}<b>${esc(c.nome)}</b><span>${n(c.fiches)}</span></li>`).join('')}</ol></div>`);
    $('piatto').textContent = '';
  } else {
    metti($('carte'), Array.from({ length: 5 }, (_, k) => v.tavola[k] ? carte.carta(v.tavola[k], `${v.mano}-t${k}`) : '<div class="vuota"></div>').join(''));
    $('piatto').innerHTML = v.piatto ? `Piatto <b>${n(v.piatto)}</b>` : '';
  }
  metti($('mio'), io ? posto(io, v.io, 'io') : '');
  const [testo, mio] = messaggio();
  if ($('msg').textContent !== testo) $('msg').textContent = testo;
  $('msg').classList.toggle('io', !!mio);
  const tocca = v.fase === 'gioco' && !v.corsa && v.turno === v.io && v.io >= 0;
  if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
  toccava = tocca; document.title = tocca ? "Tocca a te! Texas Hold'em" : "Texas Hold'em";
  ctx.tocca = tocca;
  $('aiuto').innerHTML = v.imp.aiuto && v.miaMano && v.fase === 'gioco' && io?.stato !== 'passa' ? `Il tuo punto: <b>${esc(v.miaMano)}</b>` : '';
  scriviBui(); comandi();
}
const bott = (a, t, c = '', off) => `<button data-a="${a}" class="${c}"${off ? ' disabled' : ''}>${t}</button>`;
const tondo = x => Math.round(x / 10) * 10;
function misure() { // quanto valgono i tasti rapidi del rilancio
  const r = v.puo.rilancia, vedi = v.alto - r.gia, dopo = v.piatto + vedi, lim = x => Math.max(r.min, Math.min(r.max, tondo(x)));
  return [['Minimo', r.min], ['½ piatto', lim(v.alto + dopo / 2)], ['Piatto', lim(v.alto + dopo)], ['All-in', r.max]];
}
const testoRilancio = () => rilancio === v.puo.rilancia.max ? `All-in ${n(rilancio)}` : `${v.alto ? 'Rilancia a' : 'Punta'} ${n(rilancio)}`;
function comandi() {
  const io = v.posti[v.io], p = v.puo, fermo = inviato === v.k;
  document.body.classList.toggle('rilancia', !!p.lascia && rilancio !== null);
  let h = '';
  if (v.fase === 'fine') h = ctx.banco ? bott('nuova', 'Nuova partita', 'main') : '<p>Partita finita: chi ha creato il tavolo può farne iniziare un\'altra.</p>';
  else if (p.ricarica) h = bott('ricarica', `Prendi altre ${n(v.imp.fiches)} fiches`, 'main');
  else if (p.lascia && rilancio !== null) {
    const r = p.rilancia;
    h = `<div class="rapidi">${misure().map(([t, x]) => `<button data-r="${x}" class="${x === rilancio ? 'su' : ''}">${t}</button>`).join('')}</div>
      <input type="range" id="quanto" min="${r.min}" max="${r.max}" step="10" value="${rilancio}" aria-label="Quanto puntare">` +
      bott('annulla', 'Annulla', 'lieve') + bott('rilancia', testoRilancio(), 'main', fermo);
  } else if (p.lascia) {
    const tutto = p.vedi && p.vedi >= io.fiches;
    h = bott('lascia', 'Lascia', '', fermo) + (p.check ? bott('check', 'Check', 'oro', fermo) : bott('vedi', tutto ? `All-in ${n(p.vedi)}` : `Vedi ${n(p.vedi)}`, 'oro', fermo)) +
      (p.rilancia ? bott('apri', v.alto ? 'Rilancia' : 'Punta', 'main', fermo) : '');
  } else {
    let t = '';
    if (!io) t = v.inCoda ? 'Tavolo pieno: ti siedi appena si libera un posto.' : ctx.banco ? 'Questo schermo fa solo da banco.' : '';
    else if (p.eliminato) t = 'Sei stato eliminato: guarda come finisce.';
    else if (v.fase === 'gioco' && io.stato === 'fuori') t = 'Giochi dalla prossima mano.';
    else if (v.fase === 'gioco' && io.stato === 'passa') t = 'Hai lasciato: aspetta la prossima mano.';
    else if (v.fase === 'gioco' && io.stato === 'allin') t = 'Sei all-in: aspetta le carte.';
    else if (v.fase === 'gioco') t = 'Aspetta il tuo turno.';
    else if (v.fase === 'esito') t = 'La prossima mano sta per cominciare.';
    else t = 'Si gioca appena ci sono almeno due giocatori con delle fiches.';
    h = `<p>${t}</p>`;
  }
  metti($('azioni'), h);
}
$('azioni').oninput = e => {
  if (e.target.id !== 'quanto') return;
  const { value, max, step } = e.target; // il cursore va a passi: vicino al fondo vale tutto
  rilancio = +value + +step > +max ? +max : +value; riscrivi($('azioni')); $('azioni').querySelector('[data-a=rilancia]').textContent = testoRilancio();
  $('azioni').querySelectorAll('[data-r]').forEach(x => x.classList.toggle('su', +x.dataset.r === rilancio));
};
$('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !v) return;
  const a = b.dataset.a;
  if (b.dataset.r) { rilancio = +b.dataset.r; return comandi() }
  if (a === 'apri') { rilancio = v.puo.rilancia.min; return comandi() }
  if (a === 'annulla') { rilancio = null; return comandi() }
  if (a === 'nuova') return ctx.comando(T => M.ricomincia(T));
  if (a === 'ricarica') return ctx.fai({ a });
  const k = v.k; inviato = k;
  ctx.fai(a === 'rilancia' ? { a, n: rilancio, k } : { a, k });
  rilancio = null; comandi();
  setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; comandi() } }, 3000);
};
