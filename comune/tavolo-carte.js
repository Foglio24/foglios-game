// Pezzi di pagina in comune tra briscola e scopa: chi gioca, le tue carte, la scelta della carta, la conta.
import { $, esc, metti, avatar, colori } from './sala.js?v=11';
import { creaItaliane, nomeCarta } from './italiane.js?v=2';

export const a_ = x => /^a/i.test(x) ? 'ad' : 'a';
export const schemaGiocatori = [
  { k: 'giocatori', t: 'Quanti giocate', nota: 'Se siete di meno, nei posti vuoti gioca la CPU: appena arriva qualcuno prende il suo posto.', scelte: [[2, 'In 2'], [3, 'In 3'], [4, 'In 4, a coppie']] },
  { k: 'coppie', t: 'Le coppie, se siete in 4', scelte: [['ordine', 'In ordine di arrivo: il primo con il terzo'], ['caso', 'A caso']] }
];
export const righeGiocatori = i => [i.giocatori === 4 ? `In 4, a coppie ${i.coppie === 'caso' ? 'scelte a caso' : 'in ordine di arrivo'}` : `In ${i.giocatori}`, 'Nei posti vuoti gioca la CPU'];

export function banchetto({ titolo, seconda, testoGioca, extra = () => '' }) {
  const carte = creaItaliane(80);
  let v = null, tinte = [], su = '', inviato = -1, mano = 0, toccava = false, ctx = null;
  const o = {
    carte, get v() { return v }, get tinte() { return tinte }, get su() { return su }, get fermo() { return inviato === v.k },
    collega(c) { ctx = c },
    nome: i => v.posti[i]?.nome || '',
    // le squadre, a partire dalla tua; in 4 sono coppie
    squadre() {
      const q = v.posti.length === 4 ? 2 : v.posti.length, mia = v.io >= 0 ? v.posti[v.io].sq : 0;
      return Array.from({ length: q }, (_, i) => (mia + i) % q).map(sq => { const chi = v.posti.map((p, i) => i).filter(i => v.posti[i].sq === sq); return { sq, chi, mia: v.io >= 0 && sq === mia, nome: v.io >= 0 && sq === mia ? chi.length > 1 ? 'Noi' : 'Tu' : v.io >= 0 && chi.length > 1 ? 'Loro' : chi.map(i => esc(v.posti[i].nome)).join(' e ') } });
    },
    inizio(x, prima) {
      v = x; tinte = colori(v.posti); carte.giro();
      if (!prima || prima.k !== v.k) inviato = -1;
      if (v.mano !== mano) { mano = v.mano; carte.nuovaMano(); su = '' }
      if (!v.carte.includes(su)) su = '';
    },
    fila() {
      const nq = v.posti.length, ordine = v.io >= 0 ? Array.from({ length: nq - 1 }, (_, j) => (v.io + j + 1) % nq) : v.posti.map((_, i) => i);
      $('altri').dataset.n = ordine.length;
      metti($('altri'), ordine.map(i => {
        const p = v.posti[i], amico = v.io >= 0 && nq === 4 && p.sq === v.posti[v.io].sq;
        return `<article class="avv${v.turno === i ? ' turno' : ''}${p.via ? ' assente' : ''}${amico ? ' amico' : ''}"><span class="volto">${avatar({ nome: p.cpu ? p.nome.slice(4) : p.nome }, tinte[i])}</span><b>${esc(p.cpu ? p.nome.slice(4) : p.nome)}</b><small>${p.via ? 'gioca la CPU' : amico ? `Con te${extra(p)}` : `${p.cpu ? '<span class="cpu">CPU, </span>' : ''}${seconda(p)}`}</small><span class="dorsi" role="img" aria-label="${p.n} carte in mano">${'<i class="carta dorso"></i>'.repeat(p.n)}</span></article>`;
      }).join(''));
      const io = v.posti[v.io], tocca = v.turno === v.io && v.io >= 0;
      metti($('mio'), io ? `<div class="mano${tocca ? ' tocca' : ''}">${v.carte.map(c => carte.carta(c, 'm', { tasto: true, classe: c === su ? 'su' : '' })).join('')}</div>
        <div class="avv${tocca ? ' turno' : ''}"><span class="volto">${avatar(io, tinte[v.io])}</span><b>${esc(io.nome)}</b><small>${seconda(io)}</small></div>` : '');
      if (tocca && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ }
      toccava = tocca; ctx.tocca = tocca; document.title = tocca ? `Tocca a te! ${titolo}` : titolo;
    },
    messaggio(testo, oro) { if ($('msg').textContent !== testo) $('msg').textContent = testo; $('msg').classList.toggle('io', !!oro) },
    // toccando una carta la si sceglie; toccandola di nuovo si gioca
    tocchi(ridisegna, gioca) {
      $('mio').onclick = e => {
        const b = e.target.closest('[data-c]'); if (!b || !v || v.turno !== v.io) return;
        if (su === b.dataset.c) return gioca(su);
        su = b.dataset.c; ridisegna();
      };
    },
    invia(d, ridisegna) {
      const k = v.k; inviato = k; ridisegna(); ctx.fai({ ...d, k });
      setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; ridisegna() } }, 3000);
    },
    // righe: [titolo, valori per squadra (testo), squadra che prende il punto o -1]
    conto(testata, righe, totali, vincenti) {
      const s = o.squadre(), testa = x => { const f = x.chi.map(i => avatar({ nome: v.posti[i].cpu ? v.posti[i].nome.slice(4) : v.posti[i].nome }, tinte[i])).join(''); return `<th scope="col">${x.chi.length > 1 ? `<span class="due-ini">${f}</span>` : f}${x.nome}</th>` };
      return `<div class="conto"><h2>${testata}</h2><table><thead><tr><td></td>${s.map(testa).join('')}</tr></thead><tbody>${righe.map(([t, val, w]) => `<tr><th scope="row">${t}</th>${s.map(x => `<td class="${w === x.sq ? 'si' : ''}">${val[x.sq]}</td>`).join('')}</tr>`).join('')}
        <tr class="tot-riga"><th scope="row">${totali[0]}</th>${s.map(x => `<td class="${vincenti.includes(x.sq) ? 'vincente' : ''}">${totali[1][x.sq]}</td>`).join('')}</tr></tbody></table></div>`;
    },
    vince() { // chi ha vinto la partita, detto a parole
      const s = o.squadre().filter(x => v.vincitori.includes(x.sq)); if (s.length > 1) return ['Partita finita: pari!', false];
      if (!s.length) return ['Partita finita', false];
      return s[0].mia ? [s[0].chi.length > 1 ? 'Avete vinto la partita!' : 'Hai vinto la partita!', true] : [s[0].nome === 'Loro' ? 'Hanno vinto loro' : s[0].chi.length > 1 ? `Vincono ${s[0].chi.map(i => v.posti[i].nome).join(' e ')}` : `Vince ${v.posti[s[0].chi[0]].nome}`, false];
    },
    tastiFine() { return v.fase === 'fine' ? ctx.banco ? '<button data-a="nuova" class="main">Nuova partita</button>' : '<p>Chi ha creato il tavolo può farne iniziare un\'altra.</p>' : v.io >= 0 && !v.pronto ? '<button data-a="avanti" class="main">Avanti</button>' : `<p>${v.io >= 0 ? 'Aspettiamo che siano pronti tutti.' : 'Fra poco si ricomincia.'}</p>` },
    tastoGioca: () => `<button data-a="gioca" class="main"${o.fermo ? ' disabled' : ''}>${testoGioca(su)}</button>`
  };
  return o;
}
export { nomeCarta };
