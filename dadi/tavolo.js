import { avviaTavolo, $, esc, metti, avatar } from '../comune/sala.js?v=11';
import { salotto, bott, plur, a_, volto } from '../comune/gruppo.js?v=2';
import * as M from './motore.js?v=2';

const schema = [
  { k: 'dadi', t: 'Dadi a testa', scelte: [[3, '3 dadi: partita veloce'], [4, '4 dadi'], [5, '5 dadi (classico)']] },
  { k: 'jolly', t: 'Gli uno sono jolly', nota: 'Valgono come qualsiasi numero.', si: true },
  { k: 'tempo', t: 'Tempo per decidere', scelte: [[20, '20 secondi'], [40, '40 secondi'], [90, '1 minuto e mezzo']] },
  { k: 'sorsi', t: 'Chi perde un dado beve', si: true }
];
const riassunto = i => [`${i.dadi} dadi a testa`, i.jolly ? 'Gli uno sono jolly' : 'Gli uno valgono solo uno', `${i.tempo} secondi per decidere`, i.sorsi ? 'Chi perde un dado beve un sorso, chi esce tre' : 'Senza sorsi'];
const regole = `<li>Tutti tirano i dadi. Ognuno vede solo i suoi.</li><li>A turno si dice quanti dadi di un numero ci sono in tutto il tavolo, per esempio «quattro dadi con il 5». Il prossimo deve rilanciare: più dadi, oppure gli stessi dadi con un numero più alto.</li>
  <li>Se non ci credi, di' <b>bugiardo</b>: si scoprono tutti i dadi. Se ce ne sono almeno quanti detti, hai sbagliato tu; se no, ha sbagliato chi l'ha detto.</li>
  <li>Se gli uno sono jolly, contano per qualsiasi numero.</li><li>Chi sbaglia perde un dado e comincia il giro dopo. Vince l'ultimo che ha ancora dadi.</li><li>Bevete responsabilmente, e chi guida non beve.</li>`;

const G = salotto('Bugiardo con i dadi');
const ctx = avviaTavolo({ gioco: 'dadi', lettera: 'D', titolo: 'Bugiardo con i dadi', M, chiave: 'fg-da-', ultimo: 'fg-ultimo-da', minimo: 2, schema, riassunto, regole, disegna,
  suono: (v, p) => v.passo === 'lancio' && p.mano !== v.mano ? 'dadi' : v.passo !== p.passo ? 'passo' : '',
  testi: { nuova: 'Tornare alla sala d\'attesa? La partita riparte da capo.', termina: 'Terminare la partita adesso? Vince chi ha più dadi.' } });
G.collega(ctx);
let q = 1, f = 2;
const BUCHI = { 1: [[25, 25]], 2: [[14, 14], [36, 36]], 3: [[13, 13], [25, 25], [37, 37]], 4: [[14, 14], [36, 14], [14, 36], [36, 36]], 5: [[13, 13], [37, 13], [25, 25], [13, 37], [37, 37]], 6: [[14, 12], [36, 12], [14, 25], [36, 25], [14, 38], [36, 38]] };
const dado = (n, c = '') => `<svg class="dado${n === 1 ? ' uno' : ''} ${c}" viewBox="0 0 50 50" role="img" aria-label="${n}"><rect x="1.500" y="1.500" width="47" height="47" rx="11"/>${BUCHI[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n === 1 ? 7 : 4.800}"/>`).join('')}</svg>`;
const conta = (n, faccia) => `${n}${dado(faccia, 'piccolo')}`;

function carta() {
  const v = G.v;
  if (v.fase === 'fine') return `<div class="podi">${G.podio('Classifica', v.classifica.map((p, i) => [p.nome, v.imp.sorsi ? plur(p.sorsi, 'sorso', 'sorsi') : i ? '' : 'vince']))}</div>`;
  if (v.passo === 'scopre') {
    const e = v.esito, ok = d => d === e.f || v.imp.jolly && d === 1, dub = v.posti[e.chi], par = v.posti[e.i], p = v.posti[e.perde];
    const righe = v.posti.map((x, i) => x.dadi.length ? `<li>${avatar(x, G.tinte[i])}<b>${esc(x.nome)}</b><span>${x.dadi.map(d => dado(d, ok(d) ? 'ok' : 'no')).join('')}</span></li>` : '').join('');
    return G.grande({ testa: `${esc(par.nome)} ha detto ${conta(e.q, e.f)}`, lato: `ce ne sono ${e.veri}`, testo: `<ul class="scoperti">${righe}</ul>`,
      sotto: `<div class="chi male">${volto(p, G.tinte[e.perde])}<span><b>${e.perde === e.i ? `${esc(par.nome)} era bugiardo` : `${esc(dub.nome)} ha dubitato male`}</b>: ${e.fuori ? 'perde l\'ultimo dado ed esce' : 'perde un dado'}${v.imp.sorsi ? ` e beve ${e.sorsi}` : ''}</span></div>` });
  }
  const miei = v.miei.length ? `<div class="bicchiere${v.passo === 'lancio' ? ' lancio' : ''}" role="group" aria-label="I tuoi dadi">${v.miei.map(d => dado(d)).join('')}</div>` : '<div></div>';
  let c;
  if (v.passo === 'lancio') c = G.grande({ testa: `Giro ${v.mano}`, lato: `${v.tutti} dadi in tutto`, testo: 'Si tirano i dadi…<small>Guarda i tuoi, qui sotto.</small>' });
  else if (!v.detto) { const t = v.posti[v.turno]; c = G.grande({ testa: `Giro ${v.mano}`, lato: `${v.tutti} dadi in tutto`, segno: '?', testo: `<strong>${v.turno === v.io ? 'Cominci tu' : `Comincia ${esc(t.nome)}`}</strong><small>Quanti dadi uguali ci sono tra quelli di tutti?${v.imp.jolly ? ' Gli uno valgono per qualsiasi numero.' : ''}</small>` }) }
  else { const d = v.detto; c = G.grande({ testa: `${d.i === v.io ? 'Hai detto' : `${esc(v.posti[d.i].nome)} dice`}`, lato: `${v.tutti} dadi in tutto`, testo: `<div class="detto"><span>${d.q}</span><i>×</i>${dado(d.f)}</div><small>Almeno ${plur(d.q, 'dado', 'dadi')} con il ${d.f} tra quelli di tutti${v.imp.jolly && d.f > 1 ? ', contando anche gli uno' : ''}</small>` }) }
  return `<div class="tavolata">${c}${miei}</div>`;
}

const lecita = (a, b) => { const d = G.v.detto; return a >= 1 && a <= G.v.tutti && (!d || a > d.q || a === d.q && b > d.f) };
function disegna(x, prima) {
  const cambia = G.inizio(x, prima), v = x, mio = v.turno === v.io && v.io >= 0;
  // si parte dal rilancio più piccolo che si può fare
  if (cambia && mio) { const d = v.detto; if (!d) { q = Math.max(1, Math.floor(v.tutti / 3)); f = v.miei.filter(d => d > 1).sort((a, b) => v.miei.filter(z => z === b).length - v.miei.filter(z => z === a).length)[0] || 2 } else if (d.f < 6) { q = d.q; f = d.f + 1 } else { q = Math.min(d.q + 1, v.tutti); f = 2 } }
  G.fila((p, i) => ({ classi: `${i === v.turno ? 'turno' : ''}${p.n || v.passo === 'scopre' && p.dadi.length ? '' : ' fuori'}${p.fatto ? ' fatto' : ''}`, sotto: `<span class="dadini" role="img" aria-label="${plur(p.n, 'dado', 'dadi')}">${'<i></i>'.repeat(p.n)}</span>` }));
  if (!prima || prima.turno !== v.turno) G.centra(v.turno);
  $('giro').textContent = '';
  const t = v.posti[v.turno]?.nome || '';
  G.messaggio(v.fase === 'fine' ? v.classifica[0]?.nome === v.posti[v.io]?.nome ? 'Hai vinto!' : `Vince ${v.classifica[0]?.nome || ''}!` : v.passo === 'lancio' ? 'Si tira!' : v.passo === 'scopre' ? v.esito.perde === v.io ? 'Hai perso un dado' : v.esito.perde === v.esito.i ? 'Bugiardo!' : 'Era vero!' : mio ? 'Tocca a te' : `Tocca ${a_(t)} ${t}`, mio || v.passo === 'scopre' && v.esito.perde === v.io);
  G.tocca(mio); ridisegna();
}
function comandi() {
  const v = G.v, ferma = G.fermo; let h;
  if (v.fase === 'fine') h = G.fine();
  else if (v.passo === 'scopre') h = v.io < 0 ? '<p>Fra poco si ritirano i dadi.</p>' : v.pronto ? '<p>Aspettiamo gli altri.</p>' : bott('avanti', 'Avanti', 'main', ferma);
  else if (v.turno === v.io && v.io >= 0) h = `<div class="scommessa"><div class="quanti"><button data-q="-1" aria-label="Un dado in meno"${lecita(q - 1, f) || q > 1 && [6, 5, 4, 3, 2, 1].some(x => lecita(q - 1, x)) ? '' : ' disabled'}>−</button><b>${q}</b><button data-q="1" aria-label="Un dado in più"${q < v.tutti ? '' : ' disabled'}>+</button></div>
      <div class="facce">${[1, 2, 3, 4, 5, 6].map(n => `<button data-f="${n}" aria-pressed="${n === f}" aria-label="Numero ${n}">${dado(n)}</button>`).join('')}</div></div>${v.detto ? bott('bugiardo', 'Bugiardo!', 'oro', ferma) : ''}${bott('rilancia', lecita(q, f) ? `Dico ${conta(q, f)}` : 'Devi rilanciare', 'main', ferma || !lecita(q, f))}`;
  else h = `<p>${v.io < 0 ? v.inCoda ? 'Entri dalla prossima partita.' : 'Questo schermo guarda la partita.' : !v.miei.length ? 'Hai finito i dadi: guardi gli altri.' : v.passo === 'lancio' ? '' : 'Aspetta il tuo turno.'}</p>`;
  metti($('azioni'), h);
}
const chiave = () => { const v = G.v; return v.fase + v.mano + (v.passo === 'lancio' ? 'gioca' : v.passo) + JSON.stringify(v.detto) };
const ridisegna = () => { G.carta(carta(), chiave()); comandi() };
$('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !G.v) return; const d = b.dataset;
  if (d.q) { q = Math.max(1, Math.min(G.v.tutti, q + +d.q)); return comandi() }
  if (d.f) { f = +d.f; return comandi() }
  if (d.a === 'nuova') return ctx.comando(T => M.ricomincia(T));
  if (d.a === 'rilancia') return G.invia({ a: 'rilancia', q, f }, comandi);
  G.invia({ a: d.a }, comandi);
};
