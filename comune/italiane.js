import { suona } from './suoni.js?v=1';
// Il mazzo italiano, disegnato: 40 carte senza immagini da scaricare. I semi stanno una volta sola nella pagina e le carte li richiamano.
export const SEMI = { d: 'denari', c: 'coppe', s: 'spade', b: 'bastoni' };
const NOMI = ['', 'asso', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'fante', 'cavallo', 're'];
const TINTA = { d: '#a8660a', c: '#c01f2c', s: '#1f5796', b: '#23693a' };
export const nomeCarta = c => `${NOMI[+c.slice(0, -1)]} di ${SEMI[c.slice(-1)]}`;
export const segno = s => `<svg class="segno" viewBox="0 0 40 40" role="img" aria-label="${SEMI[s]}"><use href="#it-${s}"/></svg>`;
export const cartina = c => `<span class="cartina">${+c.slice(0, -1)}${segno(c.slice(-1))}</span>`;

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="it-d" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.5" fill="#e9ad24" stroke="#a8660a" stroke-width="2"/><circle cx="20" cy="20" r="13.5" fill="none" stroke="#a8660a" stroke-width="1.6" stroke-dasharray="2.4 2"/><path d="M20 8.5l2.9 6.4 6.6-2.4-2.4 6.6 6.4 2.9-6.4 2.9 2.4 6.6-6.6-2.4L20 35.5l-2.9-6.4-6.6 2.4 2.4-6.6L6.500 22l6.400-2.900-2.400-6.600 6.600 2.400z" transform="translate(0 -2)" fill="#c01f2c"/><circle cx="20" cy="20" r="4" fill="#fbe7a8"/></symbol>
<symbol id="it-c" viewBox="0 0 40 40"><path d="M7 7h26c0 11-4 17.500-10 19v5l7 3.500V38H10v-3.500l7-3.500v-5C11 24.500 7 18 7 7z" fill="#c01f2c"/><path d="M8 13h24l-1 4H9z" fill="#e9ad24"/><ellipse cx="20" cy="7" rx="13" ry="4" fill="#e9ad24"/><ellipse cx="20" cy="7" rx="9.500" ry="2.200" fill="#7d0f18"/><circle cx="20" cy="28.500" r="3.200" fill="#e9ad24"/></symbol>
<symbol id="it-s" viewBox="0 0 40 40"><g transform="rotate(38 20 20)"><path d="M20-2l4 6v21h-8V4z" fill="#5b93cc"/><path d="M20-2l4 6v21h-4z" fill="#1f5796"/><rect x="9" y="25" width="22" height="4.500" rx="2.200" fill="#e9ad24"/><rect x="17.800" y="29" width="4.400" height="8" fill="#c01f2c"/><circle cx="20" cy="39" r="3.200" fill="#e9ad24"/></g></symbol>
<symbol id="it-b" viewBox="0 0 40 40"><g transform="rotate(-32 20 20)"><path d="M14 3c3-5 10-4.500 12.500 0 1.500 3-1 5 .5 8 1 2-1.500 4-1 7 .4 3-1.500 9-2.500 22h-6c-.5-13-3-18-2.500-22 .3-3-2.500-4-1.500-7 .8-3-1-5 .5-8z" fill="#2f8449"/><path d="M22 0c2 .3 3.700 1.300 4.500 3 1.500 3-1 5 .5 8 1 2-1.500 4-1 7 .4 3-1.500 9-2.500 22h-2.500c1-14 2-22 1-40z" fill="#1d5a31"/><circle cx="18" cy="8" r="1.900" fill="#e9ad24"/><circle cx="21.500" cy="16" r="1.700" fill="#e9ad24"/><circle cx="18.500" cy="24" r="1.500" fill="#e9ad24"/></g></symbol>
</defs></svg>`;
if (typeof document !== 'undefined') document.body.insertAdjacentHTML('afterbegin', SPRITE);

// Dove stanno i semi: [x, y] del centro e grandezza. In alto a sinistra resta libero il posto del numero.
const PUNTI = { 1: [66, [54, 82]], 2: [44, [56, 46], [56, 106]], 3: [38, [62, 30], [54, 74], [46, 117]], 4: [36, [30, 66], [73, 54], [30, 114], [73, 102]], 5: [32, [27, 62], [75, 38], [51, 79], [27, 116], [75, 100]], 6: [31, [31, 57], [71, 41], [31, 89], [71, 77], [31, 121], [71, 113]], 7: [28, [28, 58], [54, 26], [78, 52], [28, 90], [78, 86], [28, 121], [78, 120]] };
const PELLE = '#f2cda4', ORO = '#e9ad24';
const busto = t => `<path d="M14 142c0-32 12-46 37-46s37 14 37 46z" fill="${t}"/><path d="M38 97l13 17 13-17z" fill="#fff6e2"/><path d="M51 114v28" stroke="${ORO}" stroke-width="5" stroke-dasharray="5 4"/>`;
const viso = '<circle cx="51" cy="77" r="19" fill="#f2cda4"/><circle cx="44" cy="76" r="2.300" fill="#2b1d14"/><circle cx="58" cy="76" r="2.300" fill="#2b1d14"/><path d="M51 77v6" stroke="#c98e5c" stroke-width="2.400" stroke-linecap="round"/>';
const FIGURE = {
  8: t => `${busto(t)}<path d="M31 72c-4 14-1 24 5 27l4-22zM71 72c4 14 1 24-5 27l-4-22z" fill="#8a5325"/>${viso}<path d="M45 88c4 3 8 3 12 0" stroke="#a83a2c" stroke-width="2.400" fill="none" stroke-linecap="round"/><path d="M28 68c-2-16 10-25 25-25 13 0 22 8 21 21-14-5-30-4-46 4z" fill="${t}"/><path d="M29 69c14-8 30-10 45-5" stroke="${ORO}" stroke-width="4" fill="none"/><path d="M34 50C22 44 16 40 11 45c4 9 13 13 25 12z" fill="#fff6e2" stroke="${ORO}" stroke-width="1.500"/>`,
  9: t => `<path d="M22 142c2-22 6-34 16-46-7 1-13 7-20 6-7-1-9-8-5-14 6-9 13-15 18-27 4-9 13-15 24-15l3-11 8 13c16 9 23 32 22 94z" fill="#9a6233"/><path d="M58 35l8 13c16 9 23 32 22 94H74c4-38-2-70-19-96z" fill="#5a3519"/><circle cx="40" cy="68" r="3.200" fill="#2b1d14"/><circle cx="17" cy="93" r="1.900" fill="#2b1d14"/><path d="M28 63l14 33M42 96c10-4 18-12 22-26M23 78l12 10" stroke="${t}" stroke-width="4.500" fill="none" stroke-linecap="round"/><circle cx="41" cy="95" r="4" fill="${ORO}"/>`,
  10: t => `${busto(t)}${viso}<path d="M33 82c-2 20 8 30 18 30s20-10 18-30c-4 7-9 9-18 9s-14-2-18-9z" fill="#f4ead6" stroke="#cdbb95" stroke-width="1.500"/><path d="M45 93h12" stroke="#a83a2c" stroke-width="2.600" stroke-linecap="round"/><path d="M31 66l-5-27 14 11 11-17 11 17 14-11-5 27c-13-5-27-5-40 0z" fill="${ORO}" stroke="#a8660a" stroke-width="1.500"/><circle cx="51" cy="54" r="3.400" fill="#c01f2c"/><circle cx="38" cy="57" r="2.300" fill="#1f5796"/><circle cx="64" cy="57" r="2.300" fill="#1f5796"/>`
};
const memoria = {};
function disegno(c, mezzo) {
  const s = c.slice(-1), n = +c.slice(0, -1), k = c + (mezzo ? 'm' : ''); if (memoria[k]) return memoria[k];
  const use = (x, y, g) => `<use href="#it-${s}" x="${x - g / 2}" y="${y - g / 2}" width="${g}" height="${g}"/>`;
  const dentro = n < 8 ? PUNTI[n].slice(1).map(([x, y]) => use(x, y, PUNTI[n][0])).join('') : FIGURE[n](TINTA[s]) + use(81, 21, 30);
  return memoria[k] = `<svg viewBox="0 0 100 142" aria-hidden="true">${dentro}<text x="7" y="34" fill="${TINTA[s]}">${mezzo && n > 7 ? '½' : n}</text></svg>`;
}

// Come le carte francesi di sala.js: quelle appena arrivate scendono sul tavolo, le altre restano ferme.
// opz: { mezzo: le figure segnano ½, tasto: la carta si può toccare, classe }
export function creaItaliane(passo = 90) {
  let viste = new Set(), r = 0;
  return {
    nuovaMano() { viste = new Set() },
    giro() { r = 0 },
    carta(c, id, { mezzo, tasto, classe = '' } = {}) {
      const chiave = id + (c || ''), nuova = !viste.has(chiave); viste.add(chiave);
      if (nuova) suona('carta', r * passo);
      const a = `${classe ? ' ' + classe : ''}${nuova ? ` nuova" style="animation-delay:${r++ * passo}ms` : ''}`;
      if (!c) return `<div class="carta dorso${a}" role="img" aria-label="carta coperta"></div>`;
      return tasto ? `<button data-c="${c}" class="carta it${a}" aria-label="${nomeCarta(c)}">${disegno(c, mezzo)}</button>` : `<div class="carta it${a}" role="img" aria-label="${nomeCarta(c)}">${disegno(c, mezzo)}</div>`;
    }
  };
}
