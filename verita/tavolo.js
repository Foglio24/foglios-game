import { avviaTavolo, $, esc, colori, avatar, metti } from '../comune/sala.js?v=12';
import * as M from './motore.js?v=6';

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

let v = null, inviato = -1, vista = '', segnati = new Set(), toccava = false, tinte = [];
const ctx = avviaTavolo({
  gioco: 'verita', lettera: 'V', titolo: 'Obbligo o verità', M, chiave: 'fg-vr-', ultimo: 'fg-ultimo-vr', minimo: 2, schema, riassunto, regole, disegna,
  suono: (v, p) => v.carta && v.carta.testo !== p.carta?.testo ? 'carta' : v.passo === 'esito' && p.passo !== 'esito' ? 'passo' : '',
  telefono: true, testi: { nuova: 'Tornare alla sala d\'attesa? La partita riparte da capo con i punti azzerati.', termina: 'Terminare la partita adesso e vedere la classifica?' }
});

const nome = i => v.posti[i]?.nome || '';
const pen = n => v.imp.sorsi ? `${n} sors${n === 1 ? 'o' : 'i'}` : 'una penitenza';
const a_ = x => /^[aeiou]/i.test(x) ? 'ad' : 'a';

const plur = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;
const volto = i => v.posti[i] ? `<span class="volto">${avatar(v.posti[i], tinte[i])}</span>` : '';
const SEGNI = { verita: '?', obbligo: '!', nonhomai: 'mai' };
const spiega = t => ({ verita: `Rispondi sincero: +${M.PUNTI.verita} punto`, obbligo: `Fai la prova: +${M.PUNTI.obbligo} punti`, nonhomai: `Vale per tutti: chi l'ha fatto ${v.imp.sorsi ? 'beve' : 'paga pegno'}` })[t];

// La carta al centro: tre mazzi tra cui scegliere, il dorso mentre sceglie un altro, la carta pescata o la classifica.
function carta() {
  const tel = v.telefono, chi = nome(v.turno), mio = tel || v.turno === v.io;
  if (v.fase === 'fine') {
    const c = v.classifica, lista = (l, f) => `<ol>${l.map(p => `<li>${avatar(p, tinte[v.posti.findIndex(x => x.nome === p.nome)] || '#56657a')}<b>${esc(p.nome)}</b><span>${f(p)}</span></li>`).join('')}</ol>`;
    return `<div class="podi"><div class="podio"><h2>I più coraggiosi</h2>${lista(c.coraggio, p => plur(p.punti, 'punto', 'punti'))}</div>
      <div class="podio"><h2>${v.imp.sorsi ? 'Hanno bevuto di più' : 'Più penitenze'}</h2>${lista(c.sorsi, p => v.imp.sorsi ? plur(p.sorsi, 'sorso', 'sorsi') : `${p.sorsi} punti penitenza`)}</div></div>`;
  }
  if (v.passo === 'scegli') {
    if (v.puo.scegli) return `<div class="scelta">${v.puo.scegli.map(t => `<button data-a="scegli" data-tipo="${t}" class="mazzetto ${t}"${inviato === v.k ? ' disabled' : ''}><i aria-hidden="true">${SEGNI[t]}</i><b>${NOMI[t]}</b><span>${spiega(t)}</span></button>`).join('')}</div>`;
    return `<div class="grande-carta coperta"><div class="testo turno">${volto(v.turno)}${esc(chi)} sta scegliendo…</div></div>`;
  }
  if (!v.carta) return '';
  const c = v.carta, e = v.esito, lungo = c.testo.length > 120 ? ' lungo' : '';
  let sotto = c.tipo === 'nonhomai' ? '<p class="chi">Per tutti: chi l\'ha fatto lo dice</p>' : `<p class="chi turno">${volto(v.turno)}<span>${mio && !tel ? 'Tocca a <b>te</b>' : `Tocca ${a_(chi)} <b>${esc(chi)}</b>`}</span></p>`;
  if (e && e.tipo === 'nonhomai') sotto = e.si.length ? `<div class="chi beve"><span><b>${e.si.map(i => esc(nome(i))).join(', ')}</b><br>${v.imp.sorsi ? (e.si.length > 1 ? 'bevono' : 'beve') : 'per'} ${pen(e.sorsi)}${e.si.length > 1 ? ' a testa' : ''}</span></div>` : '<p class="chi bene"><b>Nessuno l\'ha fatto!</b></p>';
  else if (e) sotto = e.fatto ? `<div class="chi bene">${volto(e.chi)}<span><b>${esc(nome(e.chi))}</b> ce l'ha fatta: <b>+${plur(e.punti, 'punto', 'punti')}</b></span></div>`
    : `<div class="chi beve">${volto(e.chi)}<span><b>${esc(nome(e.chi))}</b> ${e.scaduto ? 'ha finito il tempo' : 'passa'}: <b>${pen(e.sorsi)}</b></span></div>`;
  return `<div class="grande-carta ${c.tipo}${lungo}" data-segno="${SEGNI[c.tipo]}"><header>${NOMI[c.tipo]}<small>${c.tono}</small></header>
    <div class="testo"><p>${esc(c.testo)}</p>${e?.risposta ? `<p class="risposta">«${esc(e.risposta)}»</p>` : ''}</div>${sotto}</div>`;
}

function disegna(x, prima) {
  v = x; tinte = colori(v.posti);
  if (!prima || prima.k !== v.k) inviato = -1;
  if (!prima || prima.mano !== v.mano || prima.passo !== v.passo) segnati = new Set();
  const tel = v.telefono, chi = nome(v.turno), mio = tel || v.turno === v.io;
  $('giro').innerHTML = v.fase === 'gioco' ? `Giro <b>${v.cicli + 1}</b>${v.imp.giri ? ` di ${v.imp.giri}` : ''}` : '';
  $('tavolo').classList.toggle('nomi-sotto', tel && v.passo === 'nhm'); // i nomi sono già tra i tasti: la fila in alto lascia il posto alla carta
  metti($('carta'), carta());
  const chiave = v.fase + v.mano + (v.passo === 'esito' ? 'carta' : v.passo) + (v.carta?.testo || '');
  if (chiave !== vista) $('carta').firstElementChild?.classList.add('nuova'); // l'esito arriva sulla stessa carta: non si rigira
  vista = chiave;
  // messaggio sopra la carta
  let msg = '';
  if (v.fase === 'fine') msg = 'Partita finita!';
  else if (v.passo === 'scegli' && mio) msg = tel ? `Passa il telefono ${a_(chi)} ${chi}` : 'Tocca a te: scegli!';
  else if (v.passo === 'nhm') msg = tel ? 'Chi l\'ha fatto? Toccate i nomi' : v.puo.nhm && v.mia === null ? 'Tu l\'hai mai fatto?' : `Aspettiamo gli altri (${v.posti.filter(p => p.risposto).length} di ${v.posti.filter(p => !p.via).length})`;
  else if (v.passo === 'attesa') msg = 'Non c\'è nessuno al tavolo';
  if ($('msg').textContent !== msg) $('msg').textContent = msg;
  $('msg').classList.toggle('io', v.passo === 'scegli' && mio || !tel && v.passo === 'nhm' && v.puo.nhm && v.mia === null);
  // i giocatori: colore, nome, punti e sorsi
  const si = new Set(v.esito?.si || []), bere = v.imp.sorsi ? 'sorsi' : 'pen';
  metti($('punti'), v.fase === 'fine' ? '' : v.posti.map((p, i) => `<li class="${i === v.turno && v.carta?.tipo !== 'nonhomai' ? 'turno' : ''}${p.risposto ? ' fatto' : ''}${si.has(i) ? ' beve' : ''}${p.via ? ' assente' : ''}">${volto(i)}<b>${esc(p.nome)}</b>
    <span class="conti"><span class="pt" role="img" aria-label="${plur(p.punti, 'punto', 'punti')}">${p.punti}</span><span class="${bere}" role="img" aria-label="${v.imp.sorsi ? plur(p.sorsi, 'sorso', 'sorsi') : `${p.sorsi} punti penitenza`}">${p.sorsi}</span></span></li>`).join(''));
  if (!prima || prima.turno !== v.turno || prima.fase !== v.fase) { // chi ha il turno resta in vista anche se la fila scorre
    const f = $('punti'), li = f.children[v.turno]; if (li) f.scrollTo({ left: li.offsetLeft - (f.clientWidth - li.offsetWidth) / 2, top: li.offsetTop - (f.clientHeight - li.offsetHeight) / 2 });
  }
  const tocca = !tel && v.fase === 'gioco' && ((v.passo === 'scegli' || v.passo === 'carta') && mio || v.passo === 'nhm' && v.puo.nhm && v.mia === null);
  if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
  toccava = tocca; ctx.tocca = tocca;
  document.title = tocca ? 'Tocca a te! Obbligo o verità' : 'Obbligo o verità';
  comandi();
}

const bott = (a, t, c = '', off) => `<button data-a="${a}" class="${c}"${off ? ' disabled' : ''}>${t}</button>`;
function comandi() {
  const p = v.puo, fermo = inviato === v.k, tel = v.telefono;
  let h = '';
  if (v.fase === 'fine') h = ctx.banco ? bott('nuova', 'Nuova partita', 'main') : '<p>Chi ha creato il tavolo può farne iniziare un\'altra.</p>';
  else if (p.scegli) h = '<p>Tocca una carta per scegliere.</p>';
  else if (v.passo === 'scegli') h = '<p>Fra poco si scopre la carta.</p>';
  else if (p.carta) {
    const tipo = v.carta.tipo, scrivi = tipo === 'verita' && !v.imp.insieme && !tel;
    h = (scrivi ? '<textarea id="risposta" maxlength="200" placeholder="Scrivi qui la tua risposta (la vedono tutti)" aria-label="La tua risposta"></textarea>' : '') +
      bott('passo', `Passo: ${pen(M.SORSI[tipo])}`, '', fermo) + bott('fatto', tipo === 'verita' ? 'Ho risposto' : 'Fatto!', 'main', fermo);
  } else if (p.nhm && tel) {
    h = `<div class="nomi">${v.posti.map((x, i) => x.via ? '' : `<button data-segna="${esc(x.pid)}" aria-pressed="${segnati.has(x.pid)}">${avatar(x, tinte[i])}<span>${esc(x.nome)}</span></button>`).join('')}</div>` +
      bott('conferma', segnati.size ? `Conferma (${segnati.size})` : 'Nessuno l\'ha fatto', 'main', fermo);
  } else if (p.nhm && v.mia === null) h = bott('mai', 'Mai fatto', 'oro', fermo) + bott('si', 'Io sì, l\'ho fatto', 'main', fermo);
  else if (p.nhm) h = `<p>Hai risposto «${v.mia ? 'io sì, l\'ho fatto' : 'mai fatto'}».</p>`;
  else if (p.avanti) h = bott('avanti', 'Avanti', 'main', fermo);
  else if (v.passo === 'carta') h = `<p>${esc(nome(v.turno))} sta facendo la carta.</p>`;
  else if (v.passo === 'esito') h = '<p>Si passa al prossimo…</p>';
  else if (v.inCoda) h = '<p>Tavolo pieno: entri appena si libera un posto.</p>';
  const testo = $('risposta')?.value; // quello che hai scritto resta anche se i tasti cambiano
  metti($('azioni'), h);
  if (testo && $('risposta')) $('risposta').value = testo;
}
$('carta').onclick = $('azioni').onclick = e => {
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
  const ferma = x => { inviato = x; metti($('carta'), carta()); comandi() };
  ferma(k); ctx.fai(d);
  setTimeout(() => { if (inviato === k && v.k === k) ferma(-1) }, 3000);
};
