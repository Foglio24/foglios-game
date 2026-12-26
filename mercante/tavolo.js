import { avviaTavolo, $, esc, n, metti } from '../comune/sala.js?v=12';
import { salotto, bott, plur, a_, volto, lista } from '../comune/gruppo.js?v=3';
import { CARTE, nome, minuscolo, figura, coperta } from './carte.js?v=1';
import * as M from './motore.js?v=1';

const schema = [
  { k: 'soldi', t: 'Soldi virtuali a testa', scelte: M.SCELTE.soldi.map(x => [x, n(x)]) },
  { k: 'round', t: 'Numero di round', scelte: M.SCELTE.round.map(x => [x, plur(x, 'round', 'round')]) },
  { k: 'quota', t: 'Quota per giocare un round', nota: 'Va nel montepremi, insieme ai soldi delle aste.', scelte: [[10, '10% dei soldi iniziali'], [20, '20% dei soldi iniziali'], [30, '30% dei soldi iniziali']] },
  { k: 'premi', t: 'Carte vincenti', scelte: M.SCELTE.premi.map(x => [x, `${x} premi`]) },
  { k: 'aste', t: 'Aste del mercante in ogni round', scelte: [[3, '3: round veloce'], [6, '6'], [9, '9: tante trattative']] },
  { k: 'ritmo', t: 'Ritmo', scelte: [['calmo', 'calmo'], ['normale', 'normale'], ['veloce', 'veloce']] },
  { k: 'mercato', t: 'I giocatori possono rivendere le loro carte', si: true }
];
const riassunto = i => [`${n(i.soldi)} soldi virtuali a testa`, plur(i.round, 'round', 'round'), `Ogni round costa ${n(M.quota(i))}`, `${i.premi} carte vincenti: al primo premio va il ${M.PARTI[i.premi][0]}% del montepremi`,
  `${i.aste} aste del mercante a round`, `Ritmo ${i.ritmo}`, i.mercato ? 'Le proprie carte si possono rivendere' : 'Le proprie carte non si rivendono'];
const regole = `<li>Ci sono due mazzi uguali di 40 carte. All'inizio del round si paga la quota e il mercante dà a tutti lo stesso numero di carte.</li>
  <li>Poi mette altre carte <b>all'asta</b>, anche a due o tre insieme e a volte al buio. Vince chi offre di più.</li>
  <li>Quote e aste riempiono il <b>montepremi</b>. Il mercante prende dal suo mazzo le carte vincenti e le tiene coperte. Le carte che nessuno ha comprato escono dal gioco.</li>
  <li>Quindi gira una alla volta tutte le altre: chi ha la carta girata la perde.</li>
  <li>Mentre il mercante gira puoi <b>rivendere</b> una tua carta agli altri, fino a due volte a round. Non sai se vince: è lì il bello.</li>
  <li>Alla fine restano solo le carte vincenti: chi le ha in mano prende i premi. Dopo l'ultimo round vince chi ha più soldi.</li>
  <li>Chi non ha abbastanza per la quota mette quello che ha e riceve metà delle carte. I soldi sono finti.</li>`;

const G = salotto('Il mercante in fiera');
const ORD = ['Primo', 'Secondo', 'Terzo', 'Quarto', 'Quinto'];
const elenco = c => lista(c.map(minuscolo)), chi = i => G.v.posti[i]?.nome || 'chi è uscito', maiuscola = s => s[0].toUpperCase() + s.slice(1);
const ctx = avviaTavolo({ gioco: 'mercante', lettera: 'F', titolo: 'Il mercante in fiera', M, chiave: 'fg-mf-', ultimo: 'fg-ultimo-mf', minimo: 2, schema, riassunto, regole, disegna,
  suono: (v, p) => v.asta && p.asta && v.k === p.k && v.asta.prezzo !== p.asta.prezzo ? 'poco' : v.k === p.k ? '' : v.passo === 'fiera' ? 'carta' : v.passo === 'premi' ? 'fine' : 'passo',
  voce(v, p) {
    if (v.fase === 'fine') return p.fase === 'fine' ? '' : `La fiera è finita. Vince ${v.classifica[0]?.nome}!`;
    if (v.k === p.k) return '';
    const a = v.asta, u = v.posti;
    if (v.passo === 'distribuisci') return `Venghino, signori, venghino! ${v.imp.round > 1 ? `Round ${v.round}. ` : ''}Il mercante dà le carte.`;
    if (v.passo === 'asta') return `${a.da >= 0 ? `${u[a.da].nome} vende` : 'All\'asta'} ${a.carte ? elenco(a.carte) : plur(a.n, 'carta', 'carte') + ' al buio'}! Si parte da ${a.base}.`;
    if (v.passo === 'venduta') return a.chi >= 0 ? `Aggiudicato a ${u[a.chi].nome}, per ${a.prezzo}!` : 'Nessuno? Peccato!';
    if (v.passo === 'copre') return `Il montepremi è ${v.piatto}. Ecco le carte vincenti: adesso il mercante gira le altre.`;
    if (v.passo === 'fiera') return nome(v.ultima.c) + '!';
    if (v.passo === 'premi') { const i = v.premi.findIndex(x => x.c !== null), x = v.premi[i]; return `${ORD[i]} premio, ${x.x}: ${minuscolo(x.c)}. Vince ${u[x.chi]?.nome}!` }
    return '';
  },
  testi: { nuova: 'Tornare alla sala d\'attesa? La partita riparte da capo, con i soldi iniziali per tutti.', termina: 'Terminare la partita adesso? Il montepremi di questo round si divide in base alle carte in mano e vince chi ha più soldi.' } });
G.collega(ctx);
let vende = false, scelta = -1, mandato = 0;

/* ---------- la bancarella ---------- */
const banco = (dentro, classe = '') => `<div class="bancarella ${classe}"><div class="tendone" aria-hidden="true"></div><div class="piano">${dentro}</div></div>`;
const premi = v => `<ol class="premi" style="--np:${v.premi.length}">${v.premi.map((p, i) => `<li class="${p.c !== null ? 'svelata' : ''}">${p.c === null ? coperta('', `<i>${i + 1}</i>`) : figura(p.c)}<b>${n(p.x)}</b><span>${p.c === null ? `${i + 1}° premio` : esc(chi(p.chi))}</span></li>`).join('')}</ol>`;
function scena() {
  const v = G.v, a = v.asta;
  if (v.fase === 'fine') return `<div class="podi">${G.podio('Classifica', v.classifica.map(p => [p.nome, n(p.soldi), p.vinti ? `premi vinti: ${n(p.vinti)}` : 'nessun premio']))}</div>`;
  if (v.passo === 'conto') {
    const vinte = v.premi.map((p, i) => `<li>${figura(p.c)}<span><b>${esc(chi(p.chi))}</b><small>${ORD[i]} premio, ${minuscolo(p.c)}</small></span><strong>+${n(p.x)}</strong></li>`).join('');
    return banco(`<h2>${v.imp.round > 1 ? `Fine del round ${v.round}` : 'Com\'è andata'}</h2><ol class="vinte">${vinte}</ol>`, 'conto');
  }
  if (v.passo === 'distribuisci') return banco(`<p class="grido">Venghino, signori!</p><div class="ventaglio">${coperta() + coperta() + coperta()}</div><p>Quota di ${n(v.quota)} pagata.${v.mie.length ? ` Hai ricevuto ${plur(v.mie.length, 'carta', 'carte')}.` : ''}</p>`);
  if (v.passo === 'asta' || v.passo === 'venduta') {
    const fatta = v.passo === 'venduta', lotto = a.carte ? a.carte.map(c => figura(c)).join('') : Array.from({ length: a.n }, () => coperta('', '<i>?</i>')).join('');
    const sotto = fatta ? `<p class="timbro${a.chi < 0 ? ' no' : ''}">${a.chi < 0 ? a.da >= 0 ? 'Invenduta' : 'Fuori dal gioco' : 'Aggiudicato!'}</p><p class="prezzo">${a.chi < 0 ? 'Nessuna offerta' : `<b>${n(a.prezzo)}</b>${esc(chi(a.chi))}`}</p>`
      : a.chi < 0 ? `<p class="prezzo"><b>${n(a.base)}</b>si parte da qui</p>` : `<p class="prezzo viva" style="--tinta:${G.tinte[a.chi]}">${volto(v.posti[a.chi], G.tinte[a.chi])}<b>${n(a.prezzo)}</b>${esc(chi(a.chi))}</p>`;
    return banco(`<h2>${a.da >= 0 ? `${esc(chi(a.da))} vende` : `Asta ${v.asteFatte} di ${v.asteTot}`}${a.buio && !fatta ? ', al buio' : ''}</h2><div class="lotto l${a.n}">${lotto}</div>${sotto}`, fatta ? 'fatta' : '');
  }
  if (v.passo === 'copre') return banco(`<h2>Le carte vincenti</h2>${premi(v)}<p>Sono tra quelle che avete in mano. Adesso il mercante gira tutte le altre.</p>`, 'coprono');
  if (v.passo === 'premi') return banco(`<h2>I premi</h2>${premi(v)}`, 'coprono');
  const u = v.ultima;
  return banco(`${premi(v)}<div class="girata${u.chi === v.io ? ' mia' : ''}">${figura(u.c, 'nuova')}<p><b>${nome(u.c)}</b>${u.chi === v.io ? 'Era tua!' : `Era di ${esc(chi(u.chi))}`}<small>${v.mancano ? v.mancano === 1 ? 'Manca una carta' : `Mancano ${v.mancano} carte` : 'Era l\'ultima!'}</small></p></div>`, 'giro-carte');
}
function mano() {
  const v = G.v; if (v.fase === 'fine' || v.io < 0) return '';
  if (!v.mie.length) return v.passo === 'fiera' ? '<p class="senza">Non hai più carte. Puoi ricomprarne se qualcuno vende.</p>' : '';
  const quante = v.mie.length;
  return `<div class="tue${quante > 8 ? ' tante' : ''}" style="--tot:${quante};--riga:${Math.ceil(quante / Math.ceil(quante / 8))}">${v.mie.map(c => vende ? figura(c, scelta === c ? 'scelta' : '', `data-c="${c}" aria-pressed="${scelta === c}"`, 'button') : figura(c, c === v.vendo ? 'scelta' : '')).join('')}</div>`;
}
function tabellone() {
  const v = G.v, u = new Set(v.uscite), f = new Set(v.invendute), m = new Set(v.mie), w = new Set(v.premi.map(p => p.c));
  return `<div class="tab">${CARTE.map((_, c) => figura(c, u.has(c) ? 'uscita' : f.has(c) ? 'via' : m.has(c) ? 'mia' : w.has(c) ? 'vince' : '')).join('')}</div><p class="legenda"><span class="mia">Tue</span><span class="uscita">Girate</span><span class="via">Fuori dal gioco</span></p>`;
}

/* ---------- messaggi e comandi ---------- */
function messaggio() {
  const v = G.v, a = v.asta;
  if (v.fase === 'fine') return [v.classifica[0]?.nome === v.posti[v.io]?.nome ? 'Hai vinto la fiera!' : `Vince ${v.classifica[0]?.nome || ''}!`, v.classifica[0]?.nome === v.posti[v.io]?.nome];
  if (v.passo === 'distribuisci') return [`Il mercante dà le carte`];
  if (v.passo === 'asta') return a.chi === v.io && v.io >= 0 ? ['La tua offerta è la più alta', true] : v.puo.offri ? [a.chi < 0 ? 'Chi offre di più?' : 'Rilanci?', true] : [a.da === v.io && v.io >= 0 ? 'La tua carta è all\'asta' : 'Chi offre di più?'];
  if (v.passo === 'venduta') return a.chi < 0 ? ['Nessuno la vuole'] : a.chi === v.io ? [a.n > 1 ? 'Sono tue!' : 'È tua!', true] : [`Va ${a_(chi(a.chi))} ${chi(a.chi)}`];
  if (v.passo === 'copre') return [`Montepremi: ${n(v.piatto)}`];
  if (v.passo === 'fiera') return v.ultima.chi === v.io && v.io >= 0 ? [`Perdi ${minuscolo(v.ultima.c)}`] : ['Il mercante gira le carte'];
  if (v.passo === 'premi') { const i = v.premi.findIndex(x => x.c !== null), p = v.premi[i]; return [`${ORD[i]} premio ${a_(chi(p.chi))} ${chi(p.chi)}`, p.chi === v.io] }
  const mio = v.premi.filter(p => p.chi === v.io).reduce((s, p) => s + p.x, 0);
  return v.io < 0 ? ['Premi pagati'] : mio ? [`Hai vinto ${n(mio)}`, true] : ['Stavolta niente premi'];
}
function comandi() {
  const v = G.v, a = v.asta, io = v.posti[v.io]; let h = '', aiuto = io && v.fase !== 'fine' ? `Hai <b>${n(io.soldi)}</b>` : '';
  const tab = bott('tab', 'Tabellone', 'lieve tasto-tab');
  if (v.fase === 'fine') h = G.fine();
  else if (v.passo === 'conto') h = v.io < 0 ? '<p>Fra poco si continua.</p>' : v.pronto ? '<p>Aspettiamo gli altri.</p>' : bott('avanti', v.round < v.imp.round ? 'Prossimo round' : 'Classifica finale', 'main', G.fermo);
  else if (v.io < 0) h = `<p>${v.inCoda ? 'Entri dal prossimo round.' : 'Questo schermo fa da tabellone.'}</p>`;
  else if (v.passo === 'asta') {
    if (v.puo.offri) {
      const r = v.passoOfferta, m = a.minimo, off = [...new Set([m, m + 2 * r, m + 5 * r].map(x => Math.min(x, io.soldi)))], fermo = Date.now() - mandato < 900;
      h = off.map((x, i) => `<button data-n="${x}" class="${i ? 'oro' : 'main'}"${fermo ? ' disabled' : ''}>${x === io.soldi ? `Tutto: ${n(x)}` : i ? n(x) : `Offri ${n(x)}`}</button>`).join('') + bott('lascia', 'Lascio', 'lieve', fermo);
    } else h = `<p>${a.chi === v.io ? 'Se nessuno rilancia è tua.' : a.da === v.io ? 'Quello che offrono va a te.' : a.passati.includes(v.io) ? 'Hai lasciato: aspetta la prossima asta.' : 'Non hai abbastanza soldi per rilanciare.'}</p>`;
  } else if (v.passo === 'fiera' || v.passo === 'venduta' && a?.da >= 0) {
    if (vende && v.puo.vendi) {
      aiuto = scelta < 0 ? 'Tocca la carta da vendere' : `Da quanto parte ${esc(minuscolo(scelta))}?`;
      h = scelta < 0 ? '' : M.BASI.map(x => `<button data-x="${x}" class="oro">${n(x * v.passoOfferta)}</button>`).join('');
      h += bott('annulla', 'Annulla', 'lieve');
    } else if (v.vendo >= 0) h = `<p>${maiuscola(minuscolo(v.vendo))} va all'asta fra un momento.</p>` + bott('ritira', 'Ritira', 'lieve');
    else h = (v.puo.vendi ? bott('vendi', 'Vendi una carta', 'oro') : `<p>${v.passo === 'fiera' && v.mie.length ? v.mancano ? '' : 'Restano solo le vincenti…' : ''}</p>`) + tab;
  } else h = `<p>${{ distribuisci: 'Fra poco cominciano le aste.', venduta: '', copre: 'Incrociate le dita.', premi: 'Il mercante paga i premi.' }[v.passo] || ''}</p>`;
  metti($('azioni'), h); if ($('aiuto').innerHTML !== aiuto) $('aiuto').innerHTML = aiuto;
}
const chiave = () => { const v = G.v; return v.fase + v.round + (v.passo === 'venduta' ? 'asta' : v.passo === 'fiera' ? 'fiera' : v.passo) + v.asteFatte + (v.asta?.da ?? '') };
function ridisegna() {
  const v = G.v; if (!v.puo.vendi) vende = false; if (!vende || !v.mie.includes(scelta)) scelta = -1;
  G.carta(scena(), chiave()); metti($('mano'), mano());
  const t = v.fase === 'fine' ? '' : tabellone(); metti($('tabellone'), t); if ($('dTab').open) metti($('tabDialogo'), t);
  comandi();
}
function disegna(x, prima) {
  G.inizio(x, prima); const v = x, a = v.asta, asta = v.passo === 'asta';
  if (prima?.asta?.prezzo !== a?.prezzo || prima?.k !== v.k) mandato = 0;
  G.fila((p, i) => ({ classi: asta && a.chi === i ? 'turno' : asta && a.passati.includes(i) ? 'passa' : '', sotto: `<span class="borsa">${n(p.soldi)}</span><span class="quante">${plur(p.n, 'carta', 'carte')}</span>` }));
  const segna = asta || v.passo === 'venduta' ? a.chi : v.passo === 'fiera' ? v.ultima.chi : -1;
  if (segna >= 0) G.centra(segna);
  $('giro').innerHTML = v.fase === 'fine' ? '' : `${v.imp.round > 1 ? `Round <b>${v.round}</b> di ${v.imp.round}, montepremi` : 'Montepremi'} <b>${n(v.piatto)}</b>`;
  G.messaggio(...messaggio()); G.tocca(!!v.puo.offri); ridisegna();
  if (v.fase === 'fine' && $('dTab').open) $('dTab').close();
}
$('mano').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { scelta = scelta === +b.dataset.c ? -1 : +b.dataset.c; ridisegna() } };
$('chiudiTab').onclick = () => $('dTab').close();
$('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !G.v) return; const d = b.dataset, k = G.v.k;
  if (d.a === 'nuova') return ctx.comando(T => M.ricomincia(T));
  if (d.a === 'avanti') return G.invia({ a: 'avanti' }, comandi);
  if (d.a === 'tab') { metti($('tabDialogo'), tabellone()); return $('dTab').showModal() }
  if (d.a === 'vendi') { vende = true; scelta = G.v.mie.length === 1 ? G.v.mie[0] : -1; return ridisegna() }
  if (d.a === 'annulla') { vende = false; return ridisegna() }
  if (d.x) { ctx.fai({ a: 'vendi', c: scelta, x: +d.x }); vende = false; return ridisegna() }
  if (d.a === 'ritira') return ctx.fai({ a: 'ritira' });
  // un'offerta non cambia il momento dell'asta: il tasto si ferma un attimo, così due tocchi veloci non rilanciano su sé stessi
  mandato = Date.now(); comandi(); setTimeout(comandi, 1000);
  ctx.fai(d.n ? { a: 'offri', n: +d.n, k } : { a: 'lascia', k });
};
