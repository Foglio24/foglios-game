import { avviaTavolo, $, esc, iniziale } from '../comune/sala.js?v=6';
import * as M from './motore.js?v=2';

const schema = [
  { k: 'tipi', t: 'Carte in gioco', scelte: [['tutti', 'Verità, obbligo e non ho mai'], ['vo', 'Solo verità e obbligo'], ['nhm', 'Solo non ho mai']] },
  { k: 'tono', t: 'Tono delle carte', nota: 'Le carte hot sono piccanti e scomode: solo tra adulti che si conoscono bene.',
    scelte: [['soft', 'Soft: per tutti'], ['festa', 'Da festa'], ['hot', 'Hot (solo adulti)'], ['soft+festa', 'Soft e da festa'], ['festa+hot', 'Da festa e hot'], ['tutti', 'Tutto mescolato']] },
  { k: 'sorsi', t: 'Chi passa beve', nota: 'Se lo togli, chi passa fa una penitenza scelta dal gruppo.', si: true },
  { k: 'giri', t: 'Durata', scelte: [[3, '3 giri del tavolo'], [5, '5 giri del tavolo'], [10, '10 giri del tavolo'], [0, 'Senza fine: si chiude dal menu']] },
  { k: 'tempo', t: 'Tempo per fare la carta', scelte: [[60, '1 minuto'], [90, '1 minuto e mezzo'], [120, '2 minuti']] },
  { k: 'insieme', t: 'Siamo tutti nella stessa stanza', nota: 'Toglilo se giocate da case diverse: niente obblighi che servono vicini, e chi dice la verità può scriverla.', si: true }
];
const TONI = { soft: 'soft', festa: 'da festa', hot: 'hot', 'soft+festa': 'soft e da festa', 'festa+hot': 'da festa e hot', tutti: 'tutto mescolato' };
const riassunto = i => [
  { tutti: 'Verità, obbligo e non ho mai', vo: 'Solo verità e obbligo', nhm: 'Solo non ho mai' }[i.tipi],
  `Carte ${TONI[i.tono]}`,
  i.sorsi ? `Chi passa beve: ${M.SORSI.verita} sorsi la verità, ${M.SORSI.obbligo} l'obbligo` : 'Chi passa fa una penitenza',
  i.giri ? `${i.giri} giri del tavolo` : 'Senza fine', `${i.tempo} secondi per fare la carta`,
  i.insieme ? 'Tutti nella stessa stanza' : 'Da case diverse'
];
const regole = `<li>A turno scegli <b>verità</b> (rispondi sinceramente) oppure <b>obbligo</b> (fai quello che dice la carta).</li>
  <li>Verità fatta: 1 punto. Obbligo fatto: 2 punti. Chi passa beve (o fa una penitenza).</li>
  <li>Puoi anche scegliere <b>non ho mai</b>: vale per tutti. Chi l'ha fatto lo dice e beve un sorso.</li>
  <li>Alla fine ci sono due classifiche: i più coraggiosi e chi ha bevuto di più.</li>
  <li>Nessuno è obbligato a fare niente che lo metta a disagio: si passa e basta. Bevete responsabilmente, e chi guida non beve.</li>`;
const NOMI = { verita: 'Verità', obbligo: 'Obbligo', nonhomai: 'Non ho mai' };

let v = null, inviato = -1, vista = '', segnati = new Set(), toccava = false;
const ctx = avviaTavolo({
  gioco: 'verita', lettera: 'V', titolo: 'Obbligo o verità', M, chiave: 'fg-vr-', ultimo: 'fg-ultimo-vr', minimo: 2, schema, riassunto, regole, disegna,
  telefono: true, testi: { nuova: 'Tornare alla sala d\'attesa? La partita riparte da capo con i punti azzerati.', termina: 'Terminare la partita adesso e vedere la classifica?' }
});

const nome = i => v.posti[i]?.nome || '';
const pen = n => v.imp.sorsi ? `${n} sors${n === 1 ? 'o' : 'i'}` : 'una penitenza';
const a_ = x => /^[aeiou]/i.test(x) ? 'ad' : 'a';

function disegna(x, prima) {
  v = x;
  if (!prima || prima.k !== v.k) inviato = -1;
  if (!prima || prima.mano !== v.mano || prima.passo !== v.passo) segnati = new Set();
  const tel = v.telefono, chi = nome(v.turno), mio = tel || v.turno === v.io;
  $('giro').innerHTML = v.fase === 'gioco' ? `Giro <b>${v.cicli + 1}</b>${v.imp.giri ? ` di ${v.imp.giri}` : ''}` : '';
  // la carta
  let carta = '';
  if (v.fase === 'fine') {
    const c = v.classifica, lista = (l, f) => `<ol>${l.map(p => `<li>${esc(p.nome)}<span>${f(p)}</span></li>`).join('')}</ol>`;
    carta = `<div class="podi"><div class="podio"><h2>I più coraggiosi</h2>${lista(c.coraggio, p => `${p.punti} punt${p.punti === 1 ? 'o' : 'i'}`)}</div>
      <div class="podio"><h2>${v.imp.sorsi ? 'Hanno bevuto di più' : 'Più penitenze'}</h2>${lista(c.sorsi, p => v.imp.sorsi ? `${p.sorsi} sors${p.sorsi === 1 ? 'o' : 'i'}` : `${p.sorsi} punti penitenza`)}</div></div>`;
  } else if (v.passo === 'scegli') {
    carta = `<div class="grande-carta coperta"><div class="testo">${tel ? `Passa il telefono ${a_(chi)} ${esc(chi)}` : mio ? 'Tocca a te: scegli!' : `${esc(chi)} sta scegliendo…`}</div></div>`;
  } else if (v.carta) {
    const c = v.carta, e = v.esito;
    let sotto = c.tipo === 'nonhomai' ? 'Per tutti: chi l\'ha fatto lo dice' : `Tocca ${a_(chi)} ${esc(chi)}`;
    if (e && e.tipo === 'nonhomai') sotto = e.si.length ? `L'hanno fatto: <b>${e.si.map(i => esc(nome(i))).join(', ')}</b> · ${pen(e.sorsi)} a testa` : 'Nessuno l\'ha fatto!';
    else if (e) sotto = e.fatto ? `${esc(nome(e.chi))} ce l'ha fatta: +${e.punti} punt${e.punti === 1 ? 'o' : 'i'}${e.risposta ? `<p class="risposta">«${esc(e.risposta)}»</p>` : ''}`
      : `${esc(nome(e.chi))} ${e.scaduto ? 'ha finito il tempo' : 'passa'}: ${pen(e.sorsi)}`;
    carta = `<div class="grande-carta ${c.tipo}"><header>${NOMI[c.tipo]}<small>${c.tono}</small></header><div class="testo">${esc(c.testo)}</div><p class="chi">${sotto}</p></div>`;
  }
  const chiave = v.fase + v.mano + v.passo + (v.carta?.testo || '');
  $('carta').innerHTML = carta;
  if (chiave !== vista && carta) $('carta').firstElementChild.classList.add('nuova');
  vista = chiave;
  // messaggio sopra i comandi
  let msg = '';
  if (v.fase === 'fine') msg = 'Partita finita!';
  else if (v.passo === 'nhm') msg = tel ? 'Chi l\'ha fatto? Toccate i nomi' : v.mia === null ? 'Tu l\'hai mai fatto?' : `Aspettiamo gli altri (${v.posti.filter(p => p.risposto).length} di ${v.posti.filter(p => !p.via).length})`;
  else if (v.passo === 'attesa') msg = 'Non c\'è nessuno al tavolo';
  $('msg').textContent = msg;
  $('msg').classList.toggle('io', !tel && (v.passo === 'nhm' && v.mia === null || (v.passo === 'scegli' || v.passo === 'carta') && mio));
  // punti di tutti
  const fatti = new Set(v.esito?.si || []);
  $('punti').innerHTML = v.fase === 'fine' ? '' : v.posti.map((p, i) => `<li class="${i === v.turno ? 'turno' : ''}${p.risposto ? ' fatto' : ''}${p.via ? ' assente' : ''}"><i class="ini" aria-hidden="true">${iniziale(p.nome)}</i><b>${esc(p.nome)}</b><span>${p.punti} pt · ${p.sorsi} ${v.imp.sorsi ? (p.sorsi === 1 ? 'sorso' : 'sorsi') : 'pen.'}</span></li>`).join('');
  const tocca = !tel && v.fase === 'gioco' && ((v.passo === 'scegli' || v.passo === 'carta') && mio || v.passo === 'nhm' && v.mia === null);
  if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
  toccava = tocca; ctx.tocca = tocca;
  document.title = tocca ? 'Tocca a te! Obbligo o verità' : 'Obbligo o verità';
  $('aiuto').textContent = '';
  comandi();
}

const bott = (a, t, c = '', off, extra = '') => `<button data-a="${a}" class="${c}"${off ? ' disabled' : ''}${extra}>${t}</button>`;
function comandi() {
  const p = v.puo, fermo = inviato === v.k, tel = v.telefono;
  let h = '';
  if (v.fase === 'fine') h = ctx.banco ? bott('nuova', 'Nuova partita', 'main') : '<p>Chi ha creato il tavolo può farne iniziare un\'altra.</p>';
  else if (p.scegli) h = p.scegli.map(t => bott('scegli', NOMI[t], { verita: 'oro', obbligo: 'main', nonhomai: 'carta2' }[t], fermo, ` data-tipo="${t}"`)).join('');
  else if (p.carta) {
    const tipo = v.carta.tipo, scrivi = tipo === 'verita' && !v.imp.insieme && !tel;
    h = (scrivi ? '<textarea id="risposta" maxlength="200" placeholder="Scrivi qui la tua risposta (la vedono tutti)" aria-label="La tua risposta"></textarea>' : '') +
      bott('passo', `Passo: ${pen(M.SORSI[tipo])}`, '', fermo) + bott('fatto', tipo === 'verita' ? 'Ho risposto' : 'Fatto!', 'main', fermo);
  } else if (p.nhm && tel) {
    h = `<div class="nomi">${v.posti.map((x, i) => x.via ? '' : `<button data-segna="${esc(x.pid)}" aria-pressed="${segnati.has(x.pid)}">${esc(x.nome)}</button>`).join('')}</div>` +
      bott('conferma', segnati.size ? `Conferma (${segnati.size})` : 'Nessuno l\'ha fatto', 'main', fermo);
  } else if (p.nhm && v.mia === null) h = bott('mai', 'Mai fatto', 'oro', fermo) + bott('si', 'Io sì, l\'ho fatto', 'main', fermo);
  else if (p.nhm) h = `<p>Hai risposto «${v.mia ? 'io sì, l\'ho fatto' : 'mai fatto'}».</p>`;
  else if (p.avanti) h = bott('avanti', 'Avanti', 'main', fermo);
  else if (v.passo === 'carta') h = `<p>${esc(nome(v.turno))} sta facendo la carta.</p>`;
  else if (v.passo === 'esito') h = '<p>Si passa al prossimo…</p>';
  else if (v.inCoda) h = '<p>Tavolo pieno: entri appena si libera un posto.</p>';
  $('azioni').innerHTML = h;
}
$('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !v) return;
  if (b.dataset.segna) { const id = b.dataset.segna; segnati.has(id) ? segnati.delete(id) : segnati.add(id); return comandi() }
  const a = b.dataset.a, k = v.k;
  if (a === 'nuova') return ctx.comando(T => M.ricomincia(T));
  let d;
  if (a === 'scegli') d = { a, tipo: b.dataset.tipo, k };
  else if (a === 'fatto') d = { a, k, risposta: $('risposta')?.value || '' };
  else if (a === 'passo' || a === 'avanti') d = { a, k };
  else if (a === 'conferma') d = { a: 'nhm-tutti', si: [...segnati] };
  else if (a === 'si' || a === 'mai') d = { a: 'nhm', si: a === 'si' }; // senza k: rispondono tutti insieme
  if (!d) return;
  inviato = k; comandi(); ctx.fai(d);
  setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; comandi() } }, 3000);
};
