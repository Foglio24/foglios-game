import { avviaTavolo, $, esc, metti } from '../comune/sala.js?v=12';
import { SEMI, nomeCarta } from '../comune/italiane.js?v=2';
import { banchetto, schemaGiocatori, righeGiocatori, a_ } from '../comune/tavolo-carte.js?v=3';
import * as M from './motore.js?v=2';

const schema = [...schemaGiocatori,
  { k: 'vittorie', t: 'Vince la partita chi', scelte: [[1, 'vince 1 mano'], [2, 'arriva a 2 mani vinte'], [3, 'arriva a 3 mani vinte']] },
  { k: 'tempo', t: 'Tempo per giocare una carta', scelte: [[20, '20 secondi'], [40, '40 secondi'], [90, '1 minuto e mezzo']] }];
const riassunto = i => [...righeGiocatori(i), i.vittorie > 1 ? `Si vince con ${i.vittorie} mani` : 'Partita secca: una mano sola', `${i.tempo} secondi per giocare una carta`];
const regole = `<li>Ognuno ha tre carte. A turno se ne gioca una: chi prende gioca per primo la volta dopo, e tutti ripescano.</li>
  <li>Prende la carta più alta del seme giocato per primo. Ma se c'è una <b>briscola</b>, prende la briscola più alta.</li>
  <li>Dalla più forte: asso, tre, re, cavallo, fante, 7, 6, 5, 4, 2. Non sei obbligato a rispondere al seme.</li>
  <li>Punti: asso 11, tre 10, re 4, cavallo 3, fante 2. In tutto sono 120: con 61 hai vinto la mano.</li>
  <li>In tre si toglie il due di coppe. In quattro si gioca a coppie: il compagno ha il bordo verde e i punti si sommano.</li>
  <li>Se il tempo finisce, la carta la gioca la CPU per te.</li>`;

const B = banchetto({
  titolo: 'Briscola', testoGioca: c => `Gioca ${/^a/.test(nomeCarta(c)) ? 'l\'' : 'il '}${nomeCarta(c)}`,
  seconda: p => `${p.prese} prese`
});
const ctx = avviaTavolo({ gioco: 'briscola', lettera: 'R', titolo: 'Briscola', M, chiave: 'fg-br-', ultimo: 'fg-ultimo-br', minimo: 1, schema, riassunto, regole, disegna,
  testi: { nuova: 'Tornare alla sala d\'attesa? La partita riparte da capo.', termina: 'Terminare la partita adesso? Vince chi ha più mani vinte.' } });
B.collega(ctx);

function piano() {
  const v = B.v;
  if (v.conta) {
    const fine = v.fase === 'fine';
    return B.conto(fine ? 'Com\'è finita' : `Mano ${v.mano}`, [['Punti', v.conta.punti, v.conta.vince]], ['Mani vinte', v.vinte], fine ? v.vincitori : []);
  }
  if (v.fase === 'fine') return B.conto('Com\'è finita', [], ['Mani vinte', v.vinte], v.vincitori); // terminata a metà mano
  const s = v.briscola.slice(-1), ordine = v.tavola.map(x => x.i);
  // un posto per ogni giocatore, a partire da chi ha giocato per primo
  const primo = ordine.length ? ordine[0] : v.turno, posti = v.posti.map((_, j) => (primo + j) % v.posti.length);
  return `<div class="pozzo${v.mazzo ? '' : ' finito'}"><div class="pila-carte">${B.carte.carta(v.briscola, 'br')}${v.mazzo > 1 ? '<div class="carta dorso"></div>' : ''}</div><span>Briscola <b>${SEMI[s]}</b>${v.mazzo ? `, ${v.mazzo} nel mazzo` : ', mazzo finito'}</span></div>
    <div class="campo">${posti.map((i, j) => { const x = v.tavola[j]; return `<div class="postocarta${x && v.prende === i ? ' prende' : ''}">${x ? B.carte.carta(x.c, 't') : '<div class="vuota"></div>'}<span>${i === v.io ? 'Tu' : esc(B.nome(i).replace(/^CPU /, ''))}</span></div>` }).join('')}</div>`;
}
function disegna(x, prima) {
  B.inizio(x, prima); const v = x;
  B.fila(); metti($('piano'), piano());
  if (v.fase === 'fine') B.messaggio(...B.vince());
  else if (v.passo === 'conta') { const s = B.squadre().find(q => q.sq === v.conta.vince); B.messaggio(!s ? `Mano pari: ${Math.max(...v.conta.punti)} a testa` : s.mia ? s.chi.length > 1 ? 'Avete vinto la mano!' : 'Hai vinto la mano!' : s.nome === 'Loro' ? 'La mano è loro' : `La mano va ${a_(B.nome(s.chi[0]))} ${s.chi.map(B.nome).join(' e ')}`, s?.mia) }
  else if (v.passo === 'presa') B.messaggio(`${v.prende === v.io ? 'Prendi tu' : `Prende ${B.nome(v.prende)}`}${v.valgono ? `: ${v.valgono} punti` : ''}`, v.prende === v.io);
  else B.messaggio(v.turno === v.io ? 'Tocca a te' : `Tocca ${a_(B.nome(v.turno))} ${B.nome(v.turno)}`, v.turno === v.io);
  comandi();
}
function comandi() {
  const v = B.v; let h;
  if (v.fase === 'fine' || v.passo === 'conta') h = B.tastiFine();
  else if (v.turno === v.io && v.io >= 0) h = B.su ? B.tastoGioca() : '<p>Tocca una delle tue carte.</p>';
  else h = `<p>${v.io < 0 ? v.inCoda ? 'Tavolo pieno: giochi dalla prossima partita.' : 'Questo schermo guarda la partita.' : v.passo === 'presa' ? 'Si raccolgono le carte.' : 'Aspetta il tuo turno.'}</p>`;
  metti($('azioni'), h);
}
const ridisegna = () => { B.fila(); comandi() };
const gioca = c => { if (c && !B.fermo) B.invia({ a: 'gioca', c }, ridisegna) };
B.tocchi(ridisegna, gioca);
$('azioni').onclick = e => {
  const a = e.target.closest('button:not(:disabled)')?.dataset.a;
  if (a === 'gioca') gioca(B.su); else if (a === 'avanti') ctx.fai({ a }); else if (a === 'nuova') ctx.comando(T => M.ricomincia(T));
};
