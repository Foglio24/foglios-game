import { avviaTavolo, $, esc, metti, avatar } from '../comune/sala.js?v=11';
import { salotto, bott, plur, lista, a_ } from '../comune/gruppo.js?v=2';
import * as M from './motore.js?v=2';

const schema = [
  { k: 'categoria', t: 'Parole', scelte: [['tutte', 'Di tutti i tipi'], ...Object.entries(M.PAROLE).map(([k, [t]]) => [k, t])] },
  { k: 'impostori', t: 'Impostori', nota: 'Due impostori solo se siete almeno in cinque. Non sanno l\'uno dell\'altro.', scelte: [[1, 'Uno'], [2, 'Due']] },
  { k: 'aiuto', t: 'L\'impostore sa di che tipo è la parola', nota: 'Per esempio «Animali». Se lo togli deve bluffare al buio.', si: true },
  { k: 'scritti', t: 'Gli indizi si scrivono sul telefono', nota: 'Da mettere se giocate da case diverse. Altrimenti si dicono a voce.', si: true },
  { k: 'giri', t: 'Giri di indizi prima del voto', scelte: [[1, '1 giro'], [2, '2 giri'], [3, '3 giri']] },
  { k: 'manche', t: 'Durata', scelte: [[3, '3 parole'], [5, '5 parole'], [10, '10 parole'], [0, 'Senza fine: si chiude dal menu']] },
  { k: 'tempo', t: 'Tempo per un indizio', scelte: [[30, '30 secondi'], [60, '1 minuto'], [120, '2 minuti']] },
  { k: 'discuti', t: 'Tempo per discutere', scelte: [[60, '1 minuto'], [120, '2 minuti'], [240, '4 minuti']] },
  { k: 'sorsi', t: 'Chi perde beve', nota: 'Se lo togli, si contano solo i punti.', si: true }
];
const riassunto = i => [i.categoria === 'tutte' ? 'Parole di tutti i tipi' : `Parole: ${M.PAROLE[i.categoria][0].toLowerCase()}`, i.impostori > 1 ? 'Due impostori, se siete almeno in cinque' : 'Un impostore', i.aiuto ? 'L\'impostore sa il tipo di parola' : 'L\'impostore non sa niente',
  i.scritti ? 'Indizi scritti sul telefono' : 'Indizi a voce', `${plur(i.giri, 'giro', 'giri')} di indizi, ${i.manche ? plur(i.manche, 'parola', 'parole') : 'senza fine'}`, i.sorsi ? 'Chi perde beve' : 'Solo punti'];
const regole = `<li>Tutti vedono la stessa parola segreta, tranne l'impostore. Nessuno sa chi è.</li><li>A turno ognuno dà un indizio di una o due parole: abbastanza chiaro per farsi credere, non troppo, se no l'impostore capisce.</li>
  <li>Poi si discute e si vota. Se l'impostore viene scoperto può ancora salvarsi indovinando la parola.</li>
  <li><b>Punti</b>: 1 a chi ha votato giusto, 1 a tutto il gruppo se l'impostore perde. All'impostore 3 se la fa franca, 2 se indovina.</li>
  <li><b>Sorsi</b>: 3 all'impostore scoperto, 2 al gruppo se la fa franca, 1 se indovina.</li><li>Con <b>un telefono solo</b> gli indizi si dicono a voce e si accusa indicando con il dito: il punto a chi ha votato giusto non c'è.</li><li>Bevete responsabilmente, e chi guida non beve.</li>`;

const G = salotto('L\'impostore');
const ctx = avviaTavolo({ gioco: 'impostore', lettera: 'T', titolo: 'L\'impostore', M, chiave: 'fg-im-', ultimo: 'fg-ultimo-im', minimo: 3, schema, riassunto, regole, disegna, telefono: true,
  suono: (v, p) => v.passo !== p.passo || v.manche !== p.manche ? 'passo' : '',
  testi: { nuova: 'Tornare alla sala d\'attesa? La partita riparte da capo con i punti azzerati.', termina: 'Terminare la partita adesso e vedere la classifica?' } });
G.collega(ctx);
let preso = false; // telefono che gira: è arrivato in mano a chi deve guardare
let scoperta = false, letta = false, ricorda = false, parola = '';

const mia = r => r.impostore ? 'Sei l\'impostore' : esc(r.parola);
const rivedi = () => G.v.ruolo ? `<button class="rivedi" data-rivedi>${ricorda ? `<b>${mia(G.v.ruolo)}</b> (nascondi)` : 'Rivedi la tua parola'}</button>` : '';
const indizi = () => { const v = G.v, chi = [...new Set(v.indizi.map(x => x.chi))]; return chi.length ? `<ul class="indizi">${chi.map(c => { const r = v.indizi.filter(x => x.chi === c); return `<li>${avatar({ nome: c }, G.tinte[r[0].i])}<span><small>${esc(c)}</small>${r.map(x => x.testo ? esc(x.testo) : '(niente)').join(', ')}</span></li>` }).join('')}</ul>` : '' };

function carta() {
  const v = G.v, r = v.ruolo, turno = v.posti[v.turno];
  if (v.fase === 'fine') return `<div class="podi">${G.podio('I più furbi', [...v.posti].sort((a, b) => b.punti - a.punti || a.sorsi - b.sorsi).map(p => [p.nome, plur(p.punti, 'punto', 'punti') + (v.imp.sorsi ? `, ${plur(p.sorsi, 'sorso', 'sorsi')}` : '')]))}</div>`;
  if (v.passo === 'attesa') return G.grande({ testa: 'Siete rimasti in pochi', testo: 'Servono almeno 3 persone.<small>La partita riprende da sola appena entra qualcuno.</small>' });
  if (v.passo === 'parola') {
    if (v.telefono && !preso) return G.grande({ classe: 'coperta', testo: `<small>Passa il telefono a</small><strong>${esc(v.posti[v.io].nome)}</strong><small>Gli altri non guardano.</small>` });
    if (!r) return G.grande({ classe: 'coperta', testo: 'Tutti guardano la loro parola…' });
    if (!scoperta) return `<button class="grande-carta coperta" data-gira><div class="testo">Tocca per vedere la tua parola<small>Tieni lo schermo lontano dagli altri</small></div></button>`;
    return `<button class="grande-carta" data-gira><header>${r.impostore ? 'Attenzione' : 'La parola'}${r.cat ? `<small>${esc(r.cat)}</small>` : ''}</header><div class="testo"><strong>${mia(r)}</strong><small>${r.impostore ? r.cat ? `La parola è di questo tipo: ${esc(r.cat.toLowerCase())}. Ascolta gli indizi e fingi di conoscerla.` : 'Non sai niente della parola. Ascolta gli indizi e fingi di conoscerla.' : `${v.quanti > 1 ? 'Due persone non la conoscono' : 'Una persona non la conosce'}. Fai capire che tu la sai, senza dirla.`}</small></div><p class="chi">Tocca per coprirla</p></button>`;
  }
  if (v.passo === 'indizi') {
    const mio = v.turno === v.io && v.io >= 0;
    if (v.telefono) return G.grande({ testa: `Indizi, giro ${v.giro} di ${v.imp.giri}`, testo: `<small>Tocca ${a_(turno.nome)}</small><strong>${esc(turno.nome)}</strong><small>Di' ad alta voce un indizio di una o due parole. Il telefono può stare in mezzo al tavolo.</small>` });
    return G.grande({ testa: `Indizi, giro ${v.giro} di ${v.imp.giri}`, testo: `${mio ? '<strong>Tocca a te</strong>' : `<strong>${esc(turno?.nome || '')}</strong>`}<small>${mio ? v.imp.scritti ? 'Scrivi un indizio di una o due parole.' : 'Di\' ad alta voce un indizio di una o due parole.' : v.imp.scritti ? 'sta scrivendo il suo indizio' : 'dice il suo indizio: ascoltate bene'}</small>${indizi()}`, sotto: `<p class="chi">${rivedi()}</p>` });
  }
  if (v.passo === 'discuti') return G.grande({ testa: 'Si discute', lato: plur(v.quanti, 'impostore', 'impostori'), testo: `<strong>Chi non sa la parola?</strong>${indizi() || `<small>Fatevi domande, accusate, difendetevi. ${v.telefono ? 'Quando siete pronti, votate.' : 'Quando più di metà vuole votare, si vota.'}</small>`}`, sotto: `<p class="chi">${rivedi()}</p>` });
  if (v.passo === 'voto' && v.telefono) return `<div class="sopra"><p class="narra">Contate fino a tre e indicate tutti insieme chi accusate. Poi toccate <b>chi ha più dita puntate</b>.</p>${G.volti(v.posti.map((_, i) => i))}</div>`;
  if (v.passo === 'voto') return `<div class="sopra">${v.votato < 0 && r ? G.volti(v.posti.map((_, i) => i).filter(i => i !== v.io)) : `<p class="narra">${v.votato >= 0 ? `Hai votato <b>${esc(v.posti[v.votato].nome)}</b>.` : ''} Hanno votato in ${v.posti.filter(p => p.fatto).length} su ${v.posti.filter(p => !p.via).length}.</p>`}</div>`;
  if (v.passo === 'indovina') {
    if (v.opzioni.length) return `<div class="sopra"><p class="narra">${v.telefono ? `${esc(v.posti[v.preso].nome)}, ti` : 'Ti'} hanno scoperto! Hai un'ultima possibilità: <b>qual era la parola?</b></p><div class="volti parole">${v.opzioni.map(p => `<button data-parola="${esc(p)}" aria-pressed="${parola === p}"><span>${esc(p)}</span></button>`).join('')}</div></div>`;
    const x = v.posti[v.preso]; return G.grande({ testa: 'Scoperto!', testo: `<strong>${esc(x?.nome || '')}</strong><small>era l'impostore. Adesso prova a indovinare la parola: se ci riesce si salva.</small>` });
  }
  const e = v.esito; if (!e) return '';
  if (e.annullata) return G.grande({ testa: 'Parola annullata', testo: `<strong>${esc(e.parola)}</strong><small>È uscito qualcuno che serviva per finire. Se ne gioca un'altra, i punti restano.</small>` });
  const imp = esc(lista(e.impostori)), molti = e.impostori.length > 1;
  // chi prende o beve lo stesso numero sta nello stesso cartellino
  const gruppi = (x, f) => [...new Set(x.map(y => y[1]))].sort((a, b) => b - a).map(q => { const chi = x.filter(y => y[1] === q).map(y => y[0]); return `<span class="${f(q, 2)}">${esc(chi.length > 5 && chi.length === v.posti.length - e.impostori.length ? 'Tutti gli altri' : lista(chi))} ${f(q, 0, chi.length)}</span>` }).join('');
  const vinto = !e.presi ? `${imp} ${molti ? 'la fanno franca' : 'la fa franca'}${e.preso ? `: avete accusato ${esc(e.preso)}` : ': voti pari, nessuno accusato'}` : e.giusta ? `${esc(e.preso)} ha indovinato la parola e si salva` : `${esc(e.preso)} scoperto${e.scelta ? `: ha detto «${esc(e.scelta)}»` : ', e non ha indovinato'}`;
  return G.grande({ testa: `${molti ? 'Gli impostori erano' : 'L\'impostore era'} ${imp}`, testo: `<small>La parola era</small><strong>${esc(e.parola)}</strong><div class="bilancio">${gruppi(e.punti, (q, m) => m ? 'su' : `+${q}`)}</div>${v.imp.sorsi && e.beve.length ? `<div class="bilancio">${gruppi(e.beve, (q, m, k) => m ? 'giu' : `${k > 1 ? 'bevono' : 'beve'} ${plur(q, 'sorso', 'sorsi')}`)}</div>` : ''}`,
    sotto: `<p class="chi ${e.presi && !e.giusta ? 'bene' : 'male'}"><b>${vinto}</b></p>` });
}

function disegna(x, prima) {
  const cambia = G.inizio(x, prima), v = x;
  if (cambia) { ricorda = false; parola = ''; if (v.passo === 'parola') scoperta = letta = preso = false }
  const grigia = v.passo === 'voto' && (v.telefono || v.votato < 0 && !!v.ruolo) || v.opzioni.length > 0;
  $('tavolo').classList.toggle('nomi-sotto', grigia || v.indizi.length > 0 && (v.passo === 'indizi' || v.passo === 'discuti')); // i nomi sono già accanto agli indizi
  G.fila((p, i) => ({ classi: `${i === v.turno ? 'turno' : ''}${p.fatto ? ' fatto' : ''}`, sotto: `<span class="conti"><span class="pt" role="img" aria-label="${plur(p.punti, 'punto', 'punti')}">${p.punti}</span>${v.imp.sorsi ? `<span class="sorsi" role="img" aria-label="${plur(p.sorsi, 'sorso', 'sorsi')}">${p.sorsi}</span>` : ''}</span>` }));
  if (!prima || prima.turno !== v.turno) G.centra(v.turno);
  $('giro').innerHTML = v.fase === 'gioco' && v.manche ? `Parola <b>${v.manche}</b>${v.imp.manche ? ` di ${v.imp.manche}` : ''}` : '';
  const mio = v.turno === v.io && v.io >= 0, t = v.posti[v.turno]?.nome || '';
  G.messaggio(v.fase === 'fine' ? 'Partita finita!' : v.telefono && v.passo === 'parola' ? preso ? 'Guarda di nascosto' : `${v.posti.filter(p => p.fatto).length + 1} di ${v.posti.length}` : v.telefono && v.passo === 'voto' ? 'Chi è l\'impostore?' : v.passo === 'parola' ? v.pronto ? 'Aspettiamo che guardino tutti' : v.ruolo ? 'Guarda di nascosto' : 'Giochi dalla prossima parola' : v.passo === 'indizi' ? mio ? 'Tocca a te' : `Tocca ${a_(t)} ${t}` : v.passo === 'discuti' ? 'Chi è l\'impostore?' : v.passo === 'voto' ? v.votato < 0 && v.ruolo ? 'Chi è l\'impostore? Vota' : 'Si contano i voti' : v.passo === 'indovina' ? v.opzioni.length ? 'Indovina la parola' : 'Ultima possibilità' : v.passo === 'esito' ? v.esito.annullata ? 'Si rifà' : v.esito.presi && !v.esito.giusta ? 'Vince il gruppo!' : 'Vince l\'impostore!' : '',
    v.passo === 'parola' && !v.pronto && !!v.ruolo || mio || grigia);
  G.tocca(!v.telefono && !!v.ruolo && (v.passo === 'parola' && !v.pronto || mio || grigia));
  ridisegna();
}
const chiave = () => { const v = G.v; return v.fase + v.manche + v.passo + v.giro + v.turno + (v.passo === 'parola' ? `${scoperta}${preso}${v.io}` : '') };
function comandi() {
  const v = G.v, f = G.fermo; let h = '';
  if (v.fase === 'fine') h = G.fine();
  else if (v.telefono && v.passo === 'parola') h = preso ? bott('visto', 'Ho visto, copri', 'main', !letta || f) : bott('preso', `Sono ${esc(v.posti[v.io].nome)}`, 'main');
  else if (v.telefono && v.passo === 'indizi') h = bott('indizio', 'Avanti', 'main', f);
  else if (v.telefono && v.passo === 'discuti') h = bott('voto-pronto', 'Votiamo', 'main', f);
  else if (v.telefono && v.passo === 'esito') h = bott('avanti', v.ultima && !v.esito.annullata ? 'Vedi la classifica' : 'Prossima parola', 'main', f);
  else if (v.telefono && v.passo === 'voto') h = bott('pari', 'Pari: nessuno', '', f) + bott('vota', G.scelto >= 0 ? `Accusiamo ${esc(v.posti[G.scelto].nome)}` : 'Tocca un nome', 'main', G.scelto < 0 || f);
  else if (!v.ruolo) h = `<p>${v.passo === 'attesa' ? 'Invita altri amici con il tasto in alto.' : v.inCoda ? 'Entri dalla prossima parola.' : 'Questo schermo guarda la partita.'}</p>`;
  else if (v.passo === 'parola') h = v.pronto ? '<p>Tieni a mente la tua parola.</p>' : bott('visto', 'Ho visto', 'main', !letta || f);
  else if (v.passo === 'indizi') h = v.turno !== v.io ? '<p>Ascolta: c\'è qualcosa che non torna?</p>' : v.imp.scritti ? `<form id="fInd"><input type="text" id="ind" maxlength="40" autocomplete="off" placeholder="Il tuo indizio" aria-label="Il tuo indizio"><button class="main"${f ? ' disabled' : ''}>Invia</button></form>` : bott('indizio', 'Ho detto il mio indizio', 'main', f);
  else if (v.passo === 'discuti') { const q = v.posti.filter(p => p.fatto).length, tot = v.posti.filter(p => !p.via).length; h = v.pronto ? `<p>Vogliono votare in ${q}: ne servono ${Math.floor(tot / 2) + 1}.</p>` : bott('voto-pronto', q ? `Votiamo (${q} su ${Math.floor(tot / 2) + 1})` : 'Votiamo', 'main', f) }
  else if (v.passo === 'voto') h = v.votato >= 0 ? '<p>Aspettiamo gli altri.</p>' : bott('vota', G.scelto >= 0 ? `Vota ${esc(v.posti[G.scelto].nome)}` : 'Tocca un nome', 'main', G.scelto < 0 || f);
  else if (v.passo === 'indovina') h = v.opzioni.length ? bott('indovina', parola ? `È ${esc(parola)}` : 'Tocca una parola', 'main', !parola || f) : '<p>Trattenete il fiato…</p>';
  else if (v.passo === 'esito') h = v.pronto ? '<p>Aspettiamo che siano pronti tutti.</p>' : bott('avanti', v.ultima && !v.esito.annullata ? 'Vedi la classifica' : 'Prossima parola', 'main', f);
  const t = $('ind')?.value; metti($('azioni'), h); if (t && $('ind')) $('ind').value = t;
  if ($('fInd')) $('fInd').onsubmit = e => { e.preventDefault(); const testo = $('ind').value.trim(); if (testo) { $('ind').value = ''; G.invia({ a: 'indizio', testo }, comandi) } };
}
const ridisegna = () => { G.carta(carta(), chiave()); comandi() };
$('carta').onclick = $('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !G.v) return; const d = b.dataset;
  if ('gira' in d) { scoperta = !scoperta; if (scoperta) letta = true; return ridisegna() }
  if ('rivedi' in d) { ricorda = !ricorda; return ridisegna() }
  if (d.chi) { G.scegli(+d.chi); return ridisegna() }
  if (d.parola) { parola = d.parola; return ridisegna() }
  if (d.a === 'nuova') return ctx.comando(T => M.ricomincia(T));
  if (d.a === 'preso') { preso = true; return disegna(G.v, G.v) }
  if (d.a === 'pari') return G.invia({ a: 'vota', chi: -1 }, ridisegna);
  if (d.a === 'vota') return G.invia({ a: 'vota', chi: G.scelto }, ridisegna);
  if (d.a === 'indovina') return G.invia({ a: 'indovina', parola }, ridisegna);
  if (d.a) { if (d.a === 'visto') scoperta = false; G.invia({ a: d.a }, ridisegna) }
};
