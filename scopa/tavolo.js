import { avviaTavolo, $, metti } from '../comune/sala.js?v=12';
import { nomeCarta, cartina } from '../comune/italiane.js?v=2';
import { banchetto, schemaGiocatori, righeGiocatori, a_ } from '../comune/tavolo-carte.js?v=3';
import * as M from './motore.js?v=2';

const schema = [...schemaGiocatori,
  { k: 'punti', t: 'La partita finisce', scelte: [[0, 'dopo una smazzata'], [11, 'a 11 punti'], [21, 'a 21 punti']] },
  { k: 'tempo', t: 'Tempo per giocare una carta', scelte: [[25, '25 secondi'], [45, '45 secondi'], [90, '1 minuto e mezzo']] }];
const riassunto = i => [...righeGiocatori(i), i.punti ? `Si arriva a ${i.punti} punti` : 'Una smazzata sola', `${i.tempo} secondi per giocare una carta`];
const regole = `<li>Con una carta prendi dalla tavola una carta uguale, oppure più carte che sommate fanno lo stesso numero. Fante vale 8, cavallo 9, re 10.</li>
  <li>Se in tavola c'è la carta uguale devi prendere quella, non la somma. Se non puoi prendere niente, la carta resta in tavola.</li>
  <li>Se prendi tutte le carte in tavola fai <b>scopa</b>: vale 1 punto. Con l'ultima carta della smazzata non vale.</li>
  <li>A fine smazzata vale 1 punto avere: più carte, più denari, il settebello (7 di denari) e la primiera migliore. A pari merito il punto non va a nessuno.</li>
  <li>La primiera è la carta migliore di ogni seme: il 7 vale 21, il 6 18, l'asso 16, poi 5, 4, 3, 2 e figure. Il sito la conta da solo.</li>
  <li>In quattro si gioca a coppie: il compagno ha il bordo verde e i punti si sommano.</li><li>Se il tempo finisce, la carta la gioca la CPU per te.</li>`;

const scope = p => p.scope ? `, ${p.scope} ${p.scope === 1 ? 'scopa' : 'scope'}` : '';
const B = banchetto({ titolo: 'Scopa', testoGioca: c => { const op = M.prese(B.v.tavola, c); return `${op.length ? 'Prendi con ' : 'Cala '}${/^a/.test(nomeCarta(c)) ? 'l\'' : 'il '}${nomeCarta(c)}` }, extra: scope, seconda: p => `${p.prese} prese${scope(p)}` });
const ctx = avviaTavolo({ gioco: 'scopa', lettera: 'S', titolo: 'Scopa', M, chiave: 'fg-sc-', ultimo: 'fg-ultimo-sc', minimo: 1, schema, riassunto, regole, disegna,
  testi: { nuova: 'Tornare alla sala d\'attesa? La partita riparte da capo.', termina: 'Terminare la partita adesso? Vince chi ha più punti nelle smazzate finite.' } });
B.collega(ctx);

function piano() {
  const v = B.v, m = v.mossa;
  if (v.conta) {
    const c = v.conta, fine = v.fase === 'fine';
    return B.conto(fine ? 'Com\'è finita' : `Smazzata ${v.mano}`, [['Carte', c.carte, c.vince.carte], ['Denari', c.denari, c.vince.denari], ['Settebello', c.carte.map((_, i) => i === c.vince.settebello ? 'sì' : 'no'), c.vince.settebello], ['Primiera', c.prim.map(x => x || 'non c\'è'), c.vince.primiera], ['Scope', c.scope, -1]], ['Punti', v.tot.map((t, i) => `${t}${c.punti[i] ? ` (+${c.punti[i]})` : ''}`)], fine ? v.vincitori : []);
  }
  if (v.fase === 'fine') return B.conto('Com\'è finita', [], ['Punti', v.tot], v.vincitori); // terminata a metà smazzata
  const puoi = new Set(B.su && v.turno === v.io ? M.prese(v.tavola, B.su).flat() : []);
  const carte = v.tavola.map(c => B.carte.carta(c, 't', { classe: m?.presa.includes(c) ? 'presa' : puoi.has(c) ? 'puoi' : '' })).join('') + (m ? B.carte.carta(m.c, 't', { classe: 'giocata' }) : '');
  const q = v.tavola.length + !!m;
  return `<div class="tappeto${q > 8 ? ' molte' : ''}" data-n="${q}">${carte || '<p class="vuoto">Tavola vuota</p>'}</div>`;
}
const elenco = p => p.map(c => +c.slice(0, -1)).join(' e ');
function disegna(x, prima) {
  B.inizio(x, prima); const v = x, m = v.mossa;
  B.fila(); metti($('piano'), piano());
  if (v.fase === 'fine') B.messaggio(...B.vince());
  else if (v.passo === 'conta') B.messaggio('Si contano i punti');
  else if (m) { const io = m.i === v.io, chi = io ? '' : B.nome(m.i) + ' '; B.messaggio(m.scopa ? io ? 'Scopa! +1 punto' : `Scopa di ${B.nome(m.i)}!` : m.presa.length ? `${chi}${io ? 'Prendi' : 'prende'} ${elenco(m.presa)}` : `${chi}${io ? 'Cali' : 'cala'} ${/^a/.test(nomeCarta(m.c)) ? 'l\'' : 'il '}${nomeCarta(m.c)}`, io || m.scopa) }
  else B.messaggio(v.turno === v.io ? 'Tocca a te' : `Tocca ${a_(B.nome(v.turno))} ${B.nome(v.turno)}`, v.turno === v.io);
  comandi();
}
function comandi() {
  const v = B.v; let h;
  if (v.fase === 'fine' || v.passo === 'conta') h = B.tastiFine();
  else if (v.turno === v.io && v.io >= 0) {
    const op = B.su ? M.prese(v.tavola, B.su) : [];
    h = !B.su ? '<p>Tocca una delle tue carte.</p>' : op.length > 1 ? `<div class="scelta-presa">${op.map((o, i) => `<button data-a="presa" data-i="${i}"${B.fermo ? ' disabled' : ''}>Prendi ${o.map(cartina).join('')}</button>`).join('')}</div>` : B.tastoGioca();
  } else h = `<p>${v.io < 0 ? v.inCoda ? 'Tavolo pieno: giochi dalla prossima partita.' : 'Questo schermo guarda la partita.' : v.mazzo ? `Restano ${v.mazzo} carte nel mazzo.` : 'Il mazzo è finito: ultime carte.'}</p>`;
  metti($('azioni'), h);
}
const ridisegna = () => { B.fila(); metti($('piano'), piano()); comandi() };
function gioca(c, i = 0) {
  if (!c || B.fermo) return;
  const op = M.prese(B.v.tavola, c); B.invia({ a: 'gioca', c, presa: op[i] || [] }, ridisegna);
}
// con più prese possibili, un secondo tocco sulla carta non basta: si sceglie dai tasti
B.tocchi(ridisegna, c => { if (M.prese(B.v.tavola, c).length < 2) gioca(c) });
$('azioni').onclick = e => {
  const b = e.target.closest('button:not(:disabled)'), a = b?.dataset.a;
  if (a === 'gioca') gioca(B.su); else if (a === 'presa') gioca(B.su, +b.dataset.i); else if (a === 'avanti') ctx.fai({ a }); else if (a === 'nuova') ctx.comando(T => M.ricomincia(T));
};
