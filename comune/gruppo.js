// Pezzi di pagina in comune tra impostore, lupus e bugiardo.
import { $, esc, metti, avatar, colori } from './sala.js?v=10';
export const plur = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;
export const a_ = x => /^a/i.test(x) ? 'ad' : 'a';
export const volto = (p, tinta) => `<span class="volto">${avatar(p, tinta)}</span>`;
export const bott = (a, t, c = '', off) => `<button data-a="${a}" class="${c}"${off ? ' disabled' : ''}>${t}</button>`;
export const lista = x => x.length < 2 ? x.join('') : x.slice(0, -1).join(', ') + ' e ' + x.at(-1);

export function salotto(titolo) {
  let v = null, tinte = [], scelto = -1, inviato = -1, toccava = false, vista = '', ctx = null;
  const o = {
    collega(c) { ctx = c }, get v() { return v }, get tinte() { return tinte }, get scelto() { return scelto }, get fermo() { return inviato === v.k },
    // torna true quando si è passati a un altro momento della partita
    inizio(x, prima) {
      v = x; tinte = colori(v.posti); const cambia = !prima || prima.k !== v.k; if (cambia) { inviato = -1; scelto = -1 } return cambia;
    },
    fila(righe) { // righe(p, i) → { classi, sotto }
      metti($('punti'), v.fase === 'fine' ? '' : v.posti.map((p, i) => { const r = righe(p, i); return `<li class="${r.classi || ''}${p.via ? ' assente' : ''}">${volto(p, tinte[i])}<b>${esc(p.nome)}</b>${r.sotto || ''}</li>` }).join(''));
    },
    centra(i) { const f = $('punti'), li = f.children[i]; if (li) f.scrollTo({ left: li.offsetLeft - (f.clientWidth - li.offsetWidth) / 2, top: li.offsetTop - (f.clientHeight - li.offsetHeight) / 2 }) },
    // la carta si gira solo quando cambia davvero, non per un esito che arriva sulla stessa
    carta(html, chiave) { metti($('carta'), html); if (chiave !== vista) $('carta').firstElementChild?.classList.add('nuova'); vista = chiave },
    messaggio(t, oro) { if ($('msg').textContent !== t) $('msg').textContent = t; $('msg').classList.toggle('io', !!oro) },
    tocca(si) { if (si && !toccava) try { navigator.vibrate?.(200) } catch { /* su iPhone non c'è */ } toccava = si; ctx.tocca = si; document.title = si ? `Tocca a te! ${titolo}` : titolo },
    grande({ testa, lato = '', testo, sotto = '', classe = '', segno = '' }) { return `<div class="grande-carta ${classe}"${segno ? ` data-segno="${segno}"` : ''}>${testa ? `<header>${testa}${lato ? `<small>${lato}</small>` : ''}</header>` : ''}<div class="testo">${testo}</div>${sotto}</div>` },
    volti(chi, sotto = () => '') { // tasti con i nomi: quello scelto si illumina, poi si conferma in basso
      return `<div class="volti${chi.length > 8 ? ' molti' : ''}">${chi.map(i => { const p = v.posti[i], s = sotto(p, i); return `<button data-chi="${i}" aria-pressed="${scelto === i}" class="${p.fatto ? 'fatto' : ''}">${avatar(p, tinte[i])}<span>${esc(p.nome)}${s ? `<small>${s}</small>` : ''}</span></button>` }).join('')}</div>`;
    },
    podio: (t, righe, solo = true) => `<div class="podio${solo ? ' solo' : ''}"><h2>${t}</h2><ol>${righe.map(([nome, val, sotto]) => `<li>${avatar({ nome }, tinte[v.posti.findIndex(p => p.nome === nome)] || '#56657a')}<b>${esc(nome)}${sotto ? `<small>${sotto}</small>` : ''}</b><span>${val}</span></li>`).join('')}</ol></div>`,
    fine: () => ctx.banco ? bott('nuova', 'Nuova partita', 'main') : '<p>Chi ha creato il tavolo può farne iniziare un\'altra.</p>',
    scegli(i) { scelto = scelto === i ? -1 : i },
    invia(d, ridisegna) { const k = v.k; inviato = k; ridisegna(); ctx.fai({ ...d, k }); setTimeout(() => { if (inviato === k && v.k === k) { inviato = -1; ridisegna() } }, 3000) }
  };
  return o;
}
