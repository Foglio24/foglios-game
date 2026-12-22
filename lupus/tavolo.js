import { avviaTavolo, $, esc, metti, avatar } from '../comune/sala.js?v=11';
import { salotto, bott, plur, lista } from '../comune/gruppo.js?v=2';
import * as M from './motore.js?v=2';

const schema = [
  { k: 'lupi', t: 'Quanti lupi', nota: 'In automatico: uno fino a 7 giocatori, due fino a 11, poi tre.', scelte: [[0, 'In automatico'], [1, '1 lupo'], [2, '2 lupi'], [3, '3 lupi']] },
  { k: 'ruoli', t: 'Personaggi', nota: 'Il matto entra solo se siete almeno in 8.', scelte: [['base', 'Lupi, veggente, guardia, villici'], ['tutti', 'Anche cacciatore e matto']] },
  { k: 'giorno', t: 'Tempo per discutere di giorno', scelte: [[60, '1 minuto'], [120, '2 minuti'], [180, '3 minuti'], [300, '5 minuti']] },
  { k: 'notte', t: 'Durata massima della notte', scelte: [[30, '30 secondi'], [45, '45 secondi'], [60, '1 minuto']] },
  { k: 'svela', t: 'Si scopre il ruolo di chi muore', si: true },
  { k: 'sorsi', t: 'Chi muore e chi perde beve', si: true }
];
const riassunto = i => [i.lupi ? plur(i.lupi, 'lupo', 'lupi') : 'Il numero di lupi lo decide il sito', i.ruoli === 'tutti' ? 'Con cacciatore e matto' : 'Lupi, veggente, guardia e villici', `${i.giorno / 60} minut${i.giorno === 60 ? 'o' : 'i'} per discutere`, `Notti di ${i.notte} secondi al massimo`,
  i.svela ? 'Il ruolo di chi muore si scopre' : 'Il ruolo di chi muore resta segreto', ...(i.sorsi ? [`Chi muore beve ${M.SORSI.muore}, chi perde ${M.SORSI.perde}`] : [])];
const FINALE = { lupi: 'Hanno vinto i lupi', villaggio: 'Ha vinto il villaggio', matto: 'Ha vinto il matto', nessuno: 'Partita interrotta' };
const RUOLI = {
  lupo: ['Lupo', 'lupi', 'Di notte scegli con il branco chi sbranare. Di giorno fai finta di niente.', '#8f1c26'],
  veggente: ['Veggente', 'villaggio', 'Ogni notte scopri se una persona è un lupo. Aiuta il villaggio, senza farti sbranare.', '#5b3a9c'],
  guardia: ['Guardia', 'villaggio', 'Ogni notte proteggi una persona, anche te. Mai la stessa due notti di fila.', '#1f5796'],
  cacciatore: ['Cacciatore', 'villaggio', 'Se muori, porti via qualcuno con te: scegli bene.', '#23693a'],
  matto: ['Matto', 'da solo', 'Vinci tu, da solo, se è la piazza a cacciarti. Fatti sospettare!', '#a8660a'],
  villico: ['Villico', 'villaggio', 'Non hai poteri: di giorno ascolta, ragiona e vota.', '#6b4a2c']
};
const DISEGNI = {
  lupo: '<path d="M10 8l18 18h24L70 8l2 34-10 14-10 16H28L18 56 8 42z"/><path d="M28 26h24l-6 26-6 20-6-20z" fill="#ffffff2e"/><path d="M22 38l12 5-3 5zM58 38l-12 5 3 5z" fill="#f7b92f"/><path d="M34 62h12l-6 7z" fill="#2b1d14"/>',
  veggente: '<path d="M4 40c10-18 22-26 36-26s26 8 36 26c-10 18-22 26-36 26S14 58 4 40z"/><circle cx="40" cy="40" r="17" fill="#fff"/><circle cx="40" cy="40" r="10" fill="#f7b92f"/><circle cx="40" cy="40" r="5" fill="#2b1d14"/>',
  guardia: '<path d="M40 5l30 10v22c0 20-12 32-30 39C22 69 10 57 10 37V15z"/><path d="M40 14v53c13-6 21-15 21-30V21z" fill="#ffffff33"/><path d="M36 26h8v10h10v8H44v14h-8V44H26v-8h10z" fill="#f7b92f"/>',
  cacciatore: '<circle cx="40" cy="40" r="29" fill="none" stroke="currentColor" stroke-width="8"/><path d="M40 2v20M40 58v20M2 40h20M58 40h20" stroke="currentColor" stroke-width="7"/><circle cx="40" cy="40" r="6" fill="#cf2430"/>',
  matto: '<path d="M14 62c-4-18-10-28-8-44 10 2 16 8 20 18 2-16 6-24 14-32 8 8 12 16 14 32 4-10 10-16 20-18 2 16-4 26-8 44z"/><path d="M14 62h52v12H14z" fill="#cf2430"/><circle cx="6" cy="17" r="6" fill="#f7b92f"/><circle cx="40" cy="6" r="6" fill="#f7b92f"/><circle cx="74" cy="17" r="6" fill="#f7b92f"/>',
  villico: '<path d="M6 40L40 10l34 30v4H6z"/><path d="M14 42h52v32H14z" fill="currentColor" opacity=".75"/><path d="M34 52h13v22H34z" fill="#f7b92f"/><path d="M54 14h9v16l-9-8z"/>',
  luna: '<path d="M52 6a35 35 0 1 0 22 46A29 29 0 0 1 52 6z" fill="#f7b92f"/>',
  sole: '<circle cx="40" cy="40" r="17" fill="#f7b92f"/><path d="M40 4v12M40 64v12M4 40h12M64 40h12M14 14l9 9M57 57l9 9M66 14l-9 9M23 57l-9 9" stroke="#f7b92f" stroke-width="7" stroke-linecap="round"/>'
};
const stemma = (r, tinta = RUOLI[r]?.[3]) => `<svg class="stemma" viewBox="0 0 80 80" fill="currentColor" style="color:${tinta || 'inherit'}" aria-hidden="true">${DISEGNI[r]}</svg>`;
const regole = `<li>Ognuno riceve un ruolo segreto. I <b>lupi</b> vincono quando sono tanti quanti gli altri, il <b>villaggio</b> quando non ci sono più lupi.</li>
  <li>Di <b>notte</b> tutti toccano un nome, anche chi non ha poteri: così dagli schermi non si capisce chi agisce davvero.</li><li>Di <b>giorno</b> si discute e si vota chi cacciare. Con voti pari si rivota tra i più votati, poi non esce nessuno.</li>
  ${Object.values(RUOLI).map(([n, , t]) => `<li><b>${n}</b>: ${t}</li>`).join('')}<li>Chi muore vede tutti i ruoli, ma non può più dire niente.</li><li>Chi esce dal gioco per più di un minuto e mezzo lascia il villaggio.</li><li>Bevete responsabilmente, e chi guida non beve.</li>`;

const G = salotto('Lupus in fabula');
const ctx = avviaTavolo({ gioco: 'lupus', lettera: 'L', titolo: 'Lupus in fabula', M, chiave: 'fg-lu-', ultimo: 'fg-ultimo-lu', minimo: 6, schema, riassunto, regole, disegna,
  suono: (v, p) => v.passo !== p.passo ? 'passo' : '',
  // solo ciò che il sito racconta già a tutti: niente ruoli segreti, niente scelte della notte.
  // Chi è fuori dal gioco vede tutti i ruoli: anche se il narratore è sul suo telefono, si leggono solo quelli palesi.
  voce: (v, p) => {
    if (v.fase === 'fine') return p.fase === 'fine' ? '' : `${v.esito.chi === 'nessuno' ? '' : v.racconto} ${FINALE[v.esito.chi]}.`;
    if (v.passo === p.passo && v.notte === p.notte && v.ballottaggio === p.ballottaggio) return '';
    const u = v.ultimo;
    return { ruolo: 'Guardate la vostra carta, di nascosto.', notte: v.racconto, alba: v.racconto, condanna: v.racconto, sparo: v.racconto, giorno: 'È giorno. Chi è il lupo? Discutete.', voto: v.ballottaggio ? v.racconto : 'Si vota.', cacciatore: 'Il cacciatore ha un ultimo colpo.' }[v.passo] + (['alba', 'condanna', 'sparo'].includes(v.passo) && v.imp.svela && u?.ruolo ? ` ${u.chi} era: ${RUOLI[u.ruolo][0].toLowerCase()}.` : '');
  },
  testi: { nuova: 'Tornare alla sala d\'attesa? La partita in corso si perde.', termina: 'Terminare la partita adesso? Si scoprono tutti i ruoli e non vince nessuno.' } });
G.collega(ctx);
let scoperta = false, letta = false, ricorda = false;

const VERBI = { lupo: ['Chi sbraniamo?', 'Sbrana'], veggente: ['Di chi vuoi vedere la carta?', 'Guarda'], guardia: ['Chi proteggi stanotte?', 'Proteggi'], altri: ['Di chi sospetti?', 'Sospetta di'] };
const verbo = () => VERBI[G.v.ruolo] || VERBI.altri;
const rivedi = () => G.v.ruolo ? `<button class="rivedi" data-rivedi>${ricorda ? `<b>${RUOLI[G.v.ruolo][0]}</b> (nascondi)` : 'Rivedi il tuo ruolo'}</button>` : '';
const narra = t => `<p class="narra">${esc(t)}</p>`;

function sceglibile() { const v = G.v; return v.puoi.length > 0 && !(v.passo === 'voto' && v.scelta >= 0) }
function carta() {
  const v = G.v;
  if (v.fase === 'fine') {
    const chi = v.esito.chi, sq = r => r === 'lupo' ? 'lupi' : r === 'matto' ? 'matto' : 'villaggio';
    return `<div class="podio ruoli"><h2>${FINALE[chi]}</h2><ol>${v.posti.filter(p => p.ruolo).map(p => `<li class="${sq(p.ruolo) === chi ? 'vinto' : ''}">${avatar(p, G.tinte[v.posti.indexOf(p)])}<b>${esc(p.nome)}<small>${RUOLI[p.ruolo][0]}${p.vivo ? '' : ', fuori'}</small></b><span>${v.imp.sorsi && p.sorsi ? plur(p.sorsi, 'sorso', 'sorsi') : ''}</span></li>`).join('')}</ol></div>`;
  }
  const r = v.ruolo && RUOLI[v.ruolo];
  if (v.passo === 'ruolo') {
    if (!r) return G.grande({ classe: 'coperta', testo: 'Tutti guardano il loro ruolo…' });
    if (!scoperta) return '<button class="grande-carta coperta" data-gira><div class="testo">Tocca per scoprire chi sei<small>Tieni lo schermo lontano dagli altri</small></div></button>';
    const branco = v.posti.filter((p, i) => p.ruolo === 'lupo' && i !== v.io).map(p => p.nome);
    return `<button class="grande-carta" data-gira style="--tipo:${r[3]}"><header>Il tuo ruolo<small>${r[1] === 'da solo' ? 'Giochi da solo' : `Squadra ${r[1]}`}</small></header><div class="testo">${stemma(v.ruolo)}<strong>${r[0]}</strong><small>${r[2]}${v.ruolo === 'lupo' && branco.length ? ` Il tuo branco: <b>${esc(lista(branco))}</b>.` : ''}</small></div><p class="chi">Tocca per coprirla</p></button>`;
  }
  if (sceglibile()) {
    const notte = v.passo === 'notte';
    const sotto = (p, i) => { const b = v.branco.filter(x => x.scelta === i).map(x => x.chi); return b.length ? `scelto da ${esc(lista(b))}` : p.visto ? p.visto === 'lupo' ? 'è un lupo!' : 'non è un lupo' : '' };
    return `<div class="sopra">${notte ? narra(v.racconto) : v.ballottaggio ? narra(v.racconto) : v.passo === 'cacciatore' ? narra('Hai un ultimo colpo in canna.') : ''}${G.volti(v.puoi, sotto)}</div>`;
  }
  if (v.passo === 'notte') {
    const c = v.scelta >= 0 ? v.posti[v.scelta]?.nome : '';
    let t = `${stemma('luna')}<small>${esc(v.racconto)}</small>`;
    if (v.scoperto) t = `${stemma('veggente')}<strong>${esc(c)}</strong>${v.scoperto === 'lupo' ? 'è un lupo!' : 'non è un lupo.'}`;
    else if (c) t += `<small>Hai scelto <b>${esc(c)}</b>.</small>`;
    return G.grande({ testa: `Notte ${v.notte}`, testo: t, sotto: `<p class="chi">${v.spirito ? 'Sei uno spirito: guardi e stai zitto' : r ? 'Aspettiamo che il villaggio si addormenti' : 'Il villaggio dorme'}</p>` });
  }
  if (v.passo === 'voto') return G.grande({ testa: 'Si vota', testo: `<small>${v.scelta >= 0 ? `Hai votato <b>${esc(v.posti[v.scelta].nome)}</b>.` : v.spirito ? 'I morti non votano.' : ''}</small>Hanno votato in ${v.posti.filter(p => p.fatto).length} su ${v.posti.filter(p => p.vivo && !p.via).length}` });
  if (v.passo === 'cacciatore') return G.grande({ testa: 'Il cacciatore', testo: `${stemma('cacciatore')}<small>${esc(v.posti[v.cacciatore]?.nome || '')} era il cacciatore, e sta scegliendo chi portare con sé…</small>` });
  if (v.passo === 'giorno') return G.grande({ testa: `Giorno ${v.notte}`, lato: `${v.conteggio.vivi} vivi`, testo: `${stemma('sole')}<strong>Chi è il lupo?</strong><small>${v.fuga ? esc(v.fuga) + ' ' : ''}Discutete. Quando più di metà vuole votare, si vota.</small>`, sotto: `<p class="chi">${rivedi()}</p>` });
  // alba, condanna, sparo: parla il narratore
  const u = v.ultimo, sp = v.spoglio.length ? `<div class="bilancio">${v.spoglio.map(([n, q]) => `<span>${esc(n)}: ${plur(q, 'voto', 'voti')}</span>`).join('')}</div>` : '';
  return G.grande({ classe: 'racconto', testa: v.passo === 'alba' ? `L'alba del giorno ${v.notte}` : v.passo === 'condanna' ? 'La piazza ha deciso' : 'Uno sparo', testo: `${u?.ruolo ? stemma(u.ruolo) : v.passo === 'alba' ? stemma('sole') : ''}${esc(v.racconto)}${sp}`,
    sotto: u ? `<p class="chi male"><b>${esc(u.chi)}${u.ruolo ? ` era: ${RUOLI[u.ruolo][0].toLowerCase()}` : ' esce dal gioco'}${v.imp.sorsi ? ' e beve un sorso' : ''}</b></p>` : v.passo === 'alba' ? '<p class="chi bene"><b>Nessun morto stanotte</b></p>' : '' });
}

function disegna(x, prima) {
  const cambia = G.inizio(x, prima), v = x;
  if (cambia) { ricorda = false; if (v.passo === 'ruolo') scoperta = letta = false }
  const sc = sceglibile(); $('tavolo').classList.toggle('nomi-sotto', sc);
  // chi ha già agito si vede solo quando non svela niente: di notte lo si vede solo per i vivi, tutti insieme
  G.fila((p, i) => ({ classi: `${p.vivo ? '' : 'fuori'}${p.fatto && p.vivo ? ' fatto' : ''}${p.visto === 'lupo' ? ' male' : p.visto ? ' buono' : ''}`, sotto: `<small>${p.ruolo && (i !== v.io || v.spirito) ? RUOLI[p.ruolo][0] : p.vivo ? i === v.io ? 'tu' : p.visto ? p.visto === 'lupo' ? 'lupo!' : 'innocente' : 'in gioco' : 'morto'}</small>` }));
  $('giro').innerHTML = v.conteggio && v.passo !== 'ruolo' ? `Vivi <b>${v.conteggio.vivi}</b>, all'inizio ${plur(v.conteggio.lupi, 'lupo', 'lupi')}` : '';
  const ruolo = v.passo === 'ruolo' && !!v.ruolo && !v.pronto;
  G.messaggio(v.fase === 'fine' ? 'Partita finita!' : v.passo === 'ruolo' ? ruolo ? 'Guarda di nascosto' : v.ruolo ? 'Aspettiamo che guardino tutti' : 'Giochi dalla prossima partita' : sc ? v.passo === 'notte' ? verbo()[0] : v.passo === 'cacciatore' ? 'Chi porti con te?' : 'Chi cacciate dal villaggio?' : { notte: 'È notte', alba: 'È l\'alba', giorno: 'È giorno', voto: 'Si contano i voti', condanna: 'La piazza ha deciso', cacciatore: 'L\'ultimo colpo', sparo: 'Bang!' }[v.passo] || '', ruolo || sc);
  G.tocca(ruolo || sc); ridisegna();
}
const chiave = () => { const v = G.v; return v.fase + v.notte + v.passo + (v.passo === 'ruolo' ? scoperta : sceglibile()) };
function comandi() {
  const v = G.v, f = G.fermo; let h = '';
  if (v.fase === 'fine') h = G.fine();
  else if (sceglibile()) h = bott('scegli', G.scelto >= 0 ? `${v.passo === 'voto' ? 'Vota' : v.passo === 'cacciatore' ? 'Spara a' : verbo()[1]} ${esc(v.posti[G.scelto].nome)}` : 'Tocca un nome', 'main', G.scelto < 0 || f);
  else if (!v.ruolo) h = `<p>${v.inCoda ? 'Entri dalla prossima partita.' : 'Questo schermo guarda la partita.'}</p>`;
  else if (v.spirito) h = '<p>Sei fuori dal gioco: vedi tutto, ma non dire niente.</p>';
  else if (v.passo === 'ruolo') h = v.pronto ? '<p>Ricordati chi sei.</p>' : bott('pronto', 'Ho visto', 'main', !letta || f);
  else if (v.passo === 'giorno') { const q = v.posti.filter(p => p.fatto).length, s = Math.floor(v.posti.filter(p => p.vivo && !p.via).length / 2) + 1; h = v.pronto ? `<p>Vogliono votare in ${q}: ne servono ${s}.</p>` : bott('pronto', q ? `Votiamo (${q} su ${s})` : 'Votiamo', 'main', f) }
  else if (['alba', 'condanna', 'sparo'].includes(v.passo)) h = v.pronto ? '<p>Aspettiamo gli altri.</p>' : bott('pronto', 'Avanti', 'main', f);
  else h = `<p>${v.passo === 'notte' ? 'Fai finta di niente.' : 'Aspettiamo gli altri.'}</p>`;
  metti($('azioni'), h);
}
const ridisegna = () => { G.carta(carta(), chiave()); comandi() };
$('carta').onclick = $('azioni').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !G.v) return; const d = b.dataset;
  if ('gira' in d) { scoperta = !scoperta; if (scoperta) letta = true; return ridisegna() }
  if ('rivedi' in d) { ricorda = !ricorda; return ridisegna() }
  if (d.chi) { G.scegli(+d.chi); return ridisegna() }
  if (d.a === 'nuova') return ctx.comando(T => M.ricomincia(T));
  if (d.a === 'scegli') return G.invia({ a: 'scegli', chi: G.scelto }, ridisegna);
  if (d.a) { if (G.v.passo === 'ruolo') scoperta = false; G.invia({ a: d.a }, ridisegna) }
};
