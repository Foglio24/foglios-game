// Tutto ciò che i tavoli hanno in comune: collegamento, sala d'attesa, impostazioni, menu, inviti.
// Ogni gioco porta il suo motore (M) e disegna da sé solo la partita vera e propria.
import { apriTavolo, entraTavolo, battito, pulisci, scaduta, dimentica, tieniSveglio } from './rete.js?v=7';
import { avviso, partitaChiusa } from './ui.js?v=3';
import { tastoSchermo } from './schermo.js?v=2';
import { suona, leggiForte, prepara, acceso, accendi } from './suoni.js?v=1';

export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const n = x => Math.round(x).toLocaleString('it-IT', { useGrouping: 'always' });
export const iniziale = s => esc([...String(s)][0]?.toUpperCase() || '?');
// Ogni giocatore ha un colore suo, uguale su tutti gli schermi: dipende dal nome, e due al tavolo non hanno mai lo stesso (fino a 16).
const TINTE = ['#2c6fc4', '#b8540f', '#7a4bc4', '#14784a', '#b52c80', '#0b7682', '#86561f', '#56657a', '#a83232', '#4f6d1c', '#3949a3', '#8a4a7c', '#1d6f95', '#5d4a3a', '#5a3d8f', '#2f7566'];
export function colori(posti) {
  const presi = new Set();
  return posti.map(p => {
    let k = [...String(p.nome)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTE.length;
    for (let j = 0; presi.has(k) && j < TINTE.length; j++) k = (k + 1) % TINTE.length;
    presi.add(k); return TINTE[k];
  });
}
export const avatar = (p, colore) => `<i class="ini" style="--tinta:${colore}" aria-hidden="true">${iniziale(p.nome)}</i>`;
// Riscrive un pezzo di pagina solo se è cambiato: così un tocco non si perde quando arriva una mossa degli altri.
const scritto = new WeakMap();
export function metti(el, html) { if (scritto.get(el) !== html) { scritto.set(el, html); el.innerHTML = html } }
export const riscrivi = el => scritto.delete(el); // la prossima volta va riscritto comunque
const leggi = k => { try { return localStorage.getItem(k) } catch { return null } };
const scrivi = (k, v) => { try { localStorage.setItem(k, v) } catch { /* memoria bloccata */ } };

/* ---------- carte e gettoni ---------- */
const SEME = { s: '♠', h: '♥', d: '♦', c: '♣' };
// Le carte appena arrivate scendono sul tavolo una dopo l'altra; quelle già viste restano ferme.
export function creaCarte(passo = 100) {
  let viste = new Set(), r = 0;
  return {
    nuovaMano() { viste = new Set() },
    giro() { r = 0 },
    carta(c, id) {
      const chiave = id + (c || ''), nuova = !viste.has(chiave); viste.add(chiave);
      if (nuova) suona('carta', r * passo);
      const a = nuova ? ` nuova" style="animation-delay:${r++ * passo}ms` : '';
      if (!c) return `<div class="carta dorso${a}" role="img" aria-label="carta coperta"></div>`;
      const s = c.slice(-1), v = c.slice(0, -1);
      return `<div class="carta${'hd'.includes(s) ? ' r' : ''}${a}" data-s="${SEME[s]}" role="img" aria-label="${v} di ${{ s: 'picche', h: 'cuori', d: 'quadri', c: 'fiori' }[s]}"><b>${v}</b><i>${SEME[s]}</i></div>`;
    }
  };
}
export const gettone = x => `<span class="gett f${x >= 500 ? 500 : x >= 100 ? 100 : x >= 50 ? 50 : 10}"></span>${n(x)}`;

/* ---------- pagina ---------- */
const SALA = `<div class="sala">
  <section class="foglio invito" aria-labelledby="tInv"><h2 id="tInv">Entrate al tavolo</h2><div class="qr" id="qrSala"></div>
    <p>Inquadrate il QR con il telefono, oppure scrivete questo codice nella home di Foglio's Game:</p>
    <p class="grande" id="codSala"></p><a class="bottone wa" id="waSala" target="_blank" rel="noopener">Manda su WhatsApp</a><button id="copiaSala">Copia il link</button></section>
  <section class="colonna">
    <div class="riquadro"><h2>Al tavolo <span id="nGente"></span></h2><ul class="gente" id="gente"></ul></div>
    <div class="riquadro"><h2>Questa partita</h2><ul class="riass" id="riass"></ul><button id="bImp" hidden>Cambia le impostazioni</button></div>
    <div class="via-sala" id="viaSala"></div>
  </section></div>`;
const dialoghi = (regole, termina, voce) => `
<dialog id="dNome"><form method="dialog" id="fNome"><h2>Come ti chiami?</h2><p>Gli altri al tavolo vedranno questo nome.</p><input type="text" id="nome" maxlength="20" autocomplete="nickname" aria-label="Il tuo nome"><button class="main">Siediti</button></form></dialog>
<dialog id="dInvita"><div class="pila"><h2>Invita gli amici</h2><div class="qr" id="qr"></div><p>Inquadrano il QR, aprono il link, oppure scrivono il codice <b class="codice" id="cod2"></b> nella home di Foglio's Game.</p><a class="bottone wa" id="wa" target="_blank" rel="noopener">Manda su WhatsApp</a><button id="copia">Copia il link</button><button data-chiudi>Torna al tavolo</button></div></dialog>
<dialog id="dImp"><form method="dialog" id="fImp"><h2>Impostazioni</h2><div id="campi" class="pila"></div><button class="main">Salva</button><button type="button" data-chiudi>Annulla</button></form></dialog>
<dialog id="dMenu"><div class="pila"><h2>Menu</h2>
  <details open><summary>Questa partita</summary><ul id="riassMenu"></ul><p class="nota" id="notaImp"></p></details>
  <details><summary>Come si gioca</summary><ul>${regole}</ul></details>
  <label class="si"><input type="checkbox" id="cSuoni">Suoni</label>
  ${voce ? '<label class="si"><input type="checkbox" id="cVoce">Il narratore legge a voce alta</label>' : ''}
  <button id="bNome">Cambia nome</button>
  <div class="pila" id="soloBanco" hidden><button id="bSiedo"></button><button id="bNuova">Nuova partita: torna alla sala d'attesa</button>${termina ? '<button id="bTermina">Termina la partita adesso</button>' : ''}</div>
  <button class="main" data-chiudi>Chiudi</button></div></dialog>`;

// cfg: gioco, lettera, titolo, M (motore), chiave (memoria del tavolo), ultimo, minimo (giocatori per iniziare),
// schema (impostazioni: {k, t, scelte: [[valore, testo]]} oppure {k, t, si: true} per una casella), riassunto(imp) → righe, regole (html), disegna(v, prima)
// cfg.telefono: il gioco si può fare anche con un telefono solo che passa di mano (indirizzo #telefono, o #telefono-nuovo per ripartire da zero):
// niente rete né codice, i nomi si scrivono nella sala e la pagina agisce per chi ha il turno (giocatore '*').
// cfg.suono(v, prima): nome del suono per quello che è appena successo, uguale per tutti: mai per un fatto che svela un segreto.
// cfg.voce(v, prima): frase che il dispositivo del banco legge a voce alta (solo lui, se no parlerebbero tutti insieme).
// cfg.testi: { nuova, termina } per le domande di conferma del menu.
export function avviaTavolo(cfg) {
  const { gioco, lettera, M, chiave, ultimo, minimo, schema, riassunto, regole, disegna } = cfg;
  const telefono = !!cfg.telefono && /^#telefono(-nuovo)?$/.test(location.hash), IO = telefono ? '*' : 'locale';
  const via = telefono ? [, 'tavolo', 'TELEFONO', location.hash.slice(9)] : new RegExp(`^#(tavolo|gioca)-(${lettera}[A-Z]{6})(-nuovo)?$`).exec(location.hash);
  if (!via) { location.replace('../'); return {} }
  const [, ruolo, codice, nuovo] = via, banco = ruolo === 'tavolo';
  document.body.classList.toggle('telefono', telefono);
  // «nuovo» vale una volta sola: ricaricando, il tavolo si riprende
  if (nuovo) history.replaceState(null, '', telefono ? '#telefono' : '#tavolo-' + codice);
  addEventListener('hashchange', () => location.reload());

  let nome = pulisci(leggi('fg-nome') || ''), T = null, rete = null, v = null, fine = 0, durata = 1, visto = '', tocca = false, secondo = 0;
  let siedo = leggi('fg-siedo-' + codice) !== '0';
  // comando(f): solo chi ha creato il tavolo cambia il tavolo direttamente, per esempio per ricominciare
  const ctx = { banco, codice, telefono, fai, invita, comando: f => { if (banco && T && f(T)) cambiato() }, get v() { return v }, set tocca(x) { x = !!x; if (x && !tocca) suona('tocca'); tocca = x; $('tempo').classList.toggle('io', x) } };

  document.body.insertAdjacentHTML('beforeend', dialoghi(regole, !!M.termina, banco && !!cfg.voce));
  prepara();
  for (const [id, k] of [['cSuoni', 'suoni'], ['cVoce', 'voce']]) if ($(id)) { $(id).checked = acceso(k); $(id).onchange = e => accendi(k, e.target.checked) }
  $('sala').innerHTML = SALA;
  $('cod').textContent = $('cod2').textContent = $('codSala').textContent = codice;
  if (telefono) {
    $('bInvita').hidden = $('bNome').hidden = $('bSiedo').hidden = true;
    document.querySelector('.invito').innerHTML = `<h2>Chi gioca?</h2><p>Scrivete i nomi di tutti: il telefono passerà di mano in mano.</p>
      <form id="fGente" class="aggiungi"><input type="text" id="nuovoNome" maxlength="20" placeholder="Nome" aria-label="Nome di chi gioca" autocomplete="off"><button class="main">Aggiungi</button></form>`;
    $('fGente').onsubmit = e => {
      e.preventDefault(); const x = pulisci($('nuovoNome').value); if (!x || !T) return;
      siediti('g' + Date.now().toString(36), x); $('nuovoNome').value = ''; cambiato(); $('nuovoNome').focus();
    };
    $('gente').onclick = e => { const b = e.target.closest('[data-togli]'); if (b && T && M.togli(T, b.dataset.togli)) cambiato() };
  }

  // Due persone con lo stesso nome si confondono: la seconda prende un numero. Chi è via non conta, magari è la stessa da un altro telefono.
  const libero = (pid, n) => {
    const presi = new Set([...T.posti.filter(p => !p.via).map(p => p.pid), ...T.coda].filter(x => x !== pid).map(x => String(T.conti[x]?.nome).toLowerCase()));
    let x = n; for (let i = 2; presi.has(x.toLowerCase()); i++) x = `${n.slice(0, 17).trim()} ${i}`; return x;
  };
  const siediti = (pid, n) => M.siede(T, pid, libero(pid, n), Date.now());
  // Se il dispositivo del banco si è addormentato, il tempo di chi doveva muovere riparte da dov'era.
  const scorri = () => { let prima = Date.now(); battito(250, () => { const ora = Date.now(), dormito = ora - prima; prima = ora; if (dormito > 3000 && T.scade) { T.scade += dormito; cambiato() } if (M.passo(T, ora)) cambiato() }) };

  /* ---------- collegamento ---------- */
  function suStato(k, testo) {
    $('live').dataset.k = k; $('live').textContent = { wait: 'Collegamento…', on: banco ? 'Tavolo aperto' : 'Collegato', off: 'Non collegato' }[k];
    $('live').title = $('live').textContent; $('conn').hidden = !testo; if ($('conn').textContent !== testo) $('conn').textContent = testo;
  }
  function cambiato() { if (telefono) T.visto = Date.now(); scrivi(chiave + codice, JSON.stringify(T)); rete.diffondi(); mostra(M.vista(T, IO, Date.now())) }
  function iniziaTelefono() {
    // ricaricando si continua; una partita lasciata lì da più di 3 ore non torna più
    let salvato = null; if (!nuovo) try { salvato = JSON.parse(leggi(chiave + codice)) } catch { /* illeggibile: si riparte */ }
    if (!(Date.now() - salvato?.visto < 3 * 3600000)) salvato = null;
    T = salvato?.v === 2 && salvato.telefono ? M.riprendi(salvato, Date.now()) : M.creaTavolo(impSalvate(), { telefono: true });
    rete = { diffondi() {} };
    suStato('on', ''); $('live').textContent = $('live').title = 'Un telefono solo';
    cambiato(); scorri();
    // lo schermo resta acceso anche mentre si gioca senza toccarlo
    tieniSveglio(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tieniSveglio() });
  }
  function fai(d) { if (banco) { if (M.azione(T, IO, d, Date.now())) cambiato() } else rete.invia({ ...d, t: 'az' }) }
  const impSalvate = () => { try { return JSON.parse(leggi('fg-imp-' + gioco)) || {} } catch { return {} } };
  function iniziaBanco() {
    let salvato = null; if (!nuovo) try { salvato = JSON.parse(leggi(chiave + codice)) } catch { /* tavolo illeggibile */ }
    if (!nuovo && (!salvato || scaduta(codice))) { dimentica(codice); return partitaChiusa(codice) }
    // un tavolo nuovo parte con le impostazioni usate l'ultima volta
    T = salvato?.v === 2 ? M.riprendi(salvato, Date.now()) : M.creaTavolo(impSalvate());
    rete = apriTavolo({
      gioco, codice, nuovo: !!nuovo, suStato, suAvviso: avviso,
      suPronto: () => {
        scrivi(ultimo, codice);
        // se il tavolo era aperto in un'altra scheda, intanto là si è giocato: si riparte dall'ultimo stato salvato
        if (!nuovo) try { const x = JSON.parse(leggi(chiave + codice)); if (x?.v === 2) T = M.riprendi(x, Date.now()) } catch { /* resta quello di prima */ }
        if (siedo) siediti(IO, nome);
        cambiato(); scorri();
      },
      suMessaggio: (pid, d) => {
        if (d.t === 'entra') { siediti(pid, pulisci(d.nome)); cambiato() }
        else if (d.t === 'az' && M.azione(T, pid, d, Date.now())) cambiato();
      },
      suVia: pid => { M.esce(T, pid, Date.now()); cambiato() },
      statoPer: pid => ({ v: M.vista(T, pid, Date.now()) })
    });
  }
  function inizia() {
    if (telefono) iniziaTelefono();
    else if (banco) iniziaBanco();
    else rete = entraTavolo({ gioco, codice, nome: () => nome, suStato, suAvviso: avviso, suMessaggio: d => d.v && mostra(d.v) });
  }

  /* ---------- stato ---------- */
  function mostra(x) {
    const termine = Date.now() + x.resta;
    if (x.resta && (!v?.resta || v.k !== x.k || termine > fine + 400)) durata = x.resta;
    fine = termine;
    const firma = JSON.stringify({ ...x, resta: !!x.resta, bui: x.bui && { ...x.bui, tra: 0 }, fineRicariche: 0 });
    if (firma === visto) return;
    const prima = v; visto = firma; v = x;
    const sala = v.fase === 'sala';
    $('sala').hidden = !sala; $('tavolo').hidden = $('comandi').hidden = sala;
    if (sala) { ctx.tocca = false; document.title = cfg.titolo; disegnaSala() } else disegna(v, prima);
    if (!prima || sala) return;
    if (v.fase === 'fine' && prima.fase !== 'fine') suona('fine');
    else { const s = cfg.suono?.(v, prima); if (s) suona(s) }
    if (banco && cfg.voce) leggiForte(cfg.voce(v, prima));
  }
  function disegnaSala() {
    const tinte = colori(v.posti), nomi = v.posti.map((p, i) => `<li>${avatar(p, tinte[i])}${esc(p.nome)}${i === v.io ? ' <em>(tu)</em>' : ''}${telefono ? `<button class="togli" data-togli="${esc(p.pid)}" aria-label="Togli ${esc(p.nome)}">✕</button>` : ''}</li>`).join('');
    $('gente').innerHTML = nomi || `<li class="vuoto">${telefono ? 'Ancora nessuno: scrivete i nomi qui sopra.' : 'Ancora nessuno: mostra il QR agli amici.'}</li>`;
    $('nGente').textContent = `(${v.posti.length}${v.coda ? ` + ${v.coda} in coda` : ''})`;
    $('riass').innerHTML = riassunto(v.imp).map(r => `<li>${esc(r)}</li>`).join('');
    $('bImp').hidden = !banco;
    const pochi = v.posti.length < minimo;
    $('viaSala').innerHTML = banco
      ? `<button class="main" id="bInizia"${pochi ? ' disabled' : ''}>Inizia la partita</button><p class="hint">${pochi ? `${minimo > 1 ? 'Servono' : 'Serve'} almeno ${minimo} giocator${minimo > 1 ? 'i' : 'e'} al tavolo.` : 'Quando ci siete tutti, premi Inizia. Chi arriva dopo può entrare lo stesso.'}</p>`
      : `<p class="attesa">Aspettiamo che chi ha creato il tavolo inizi la partita.</p>`;
    if (banco) $('bInizia').onclick = () => { if (M.inizia(T, Date.now())) cambiato() };
  }
  let ultimoGiro = '';
  (function barra() {
    const r = v && v.resta ? Math.max(0, fine - Date.now()) : 0;
    const parte = Math.min(1, r / durata), giro = parte.toFixed(2);
    $('tempo').firstChild.style.width = parte * 100 + '%';
    if (giro !== ultimoGiro) $('tavolo').style.setProperty('--resto', ultimoGiro = giro); // l'anello intorno a chi sta decidendo
    // gli ultimi cinque secondi, solo a chi deve muovere
    const s = Math.ceil(r / 1000); if (s !== secondo) { secondo = s; if (tocca && s > 0 && s <= 5 && durata > 12000) suona('poco') }
    requestAnimationFrame(barra);
  })();

  /* ---------- impostazioni ---------- */
  function apriImpostazioni() {
    if (!T) return;
    $('campi').innerHTML = schema.map(({ k, t, nota, scelte, si }) => {
      const cur = T.imp[k];
      if (si)
        return `<label class="si"><input type="checkbox" name="${k}"${cur ? ' checked' : ''}>${t}</label>${nota ? `<p class="nota">${nota}</p>` : ''}`;
      return `<label>${t}<select name="${k}">${scelte.map(([x, l], i) => `<option value="${i}"${x === cur ? ' selected' : ''}>${l}</option>`).join('')}</select></label>${nota ? `<p class="nota">${nota}</p>` : ''}`;
    }).join('');
    $('dImp').showModal();
  }
  $('fImp').onsubmit = () => {
    const f = $('fImp').elements, imp = {};
    for (const { k, scelte, si } of schema) imp[k] = si ? f[k].checked : scelte[+f[k].value][0];
    if (M.imposta(T, imp)) { scrivi('fg-imp-' + gioco, JSON.stringify(T.imp)); cambiato() }
  };
  $('bImp').onclick = apriImpostazioni;

  /* ---------- inviti e menu ---------- */
  const link = location.href.split('#')[0] + '#gioca-' + codice;
  if (telefono) for (const id of ['qr', 'qrSala']) $(id)?.remove();
  for (const id of ['wa', 'waSala']) if ($(id)) $(id).href = 'https://wa.me/?text=' + encodeURIComponent(`Giochiamo a ${cfg.titolo}? Entra da qui: ${link}\nOppure scrivi il codice ${codice} nella home di Foglio's Game.`);
  function invita() { if (!$('dInvita').open) $('dInvita').showModal() }
  $('bInvita').onclick = invita;
  tastoSchermo($('bSchermo'));
  for (const id of ['qr', 'qrSala']) if ($(id)) try { new QRCode($(id), { text: link, width: 440, height: 440, colorDark: '#2b1d14', colorLight: '#ffffff' }) } catch { $(id).hidden = true }
  const copia = async b => {
    try { await navigator.clipboard.writeText(link); b.textContent = 'Link copiato' } catch { prompt('Copia il link:', link) }
    setTimeout(() => { b.textContent = 'Copia il link' }, 2500);
  };
  $('copia').onclick = () => copia($('copia')); if ($('copiaSala')) $('copiaSala').onclick = () => copia($('copiaSala'));
  $('bMenu').onclick = () => {
    $('soloBanco').hidden = !banco;
    if (v) { $('riassMenu').innerHTML = riassunto(v.imp).map(r => `<li>${esc(r)}</li>`).join(''); $('notaImp').textContent = v.fase === 'sala' ? (banco ? 'Le cambi dalla sala d\'attesa.' : '') : 'Le impostazioni si cambiano solo prima di iniziare.' }
    $('bSiedo').textContent = siedo ? 'Non giocare da questo schermo' : 'Gioca anche da questo schermo';
    $('dMenu').showModal();
  };
  $('bSiedo').onclick = () => { siedo = !siedo; scrivi('fg-siedo-' + codice, siedo ? '1' : '0'); if (T && rete) { siedo ? siediti(IO, nome) : M.esce(T, IO, Date.now()); cambiato() } $('dMenu').close() };
  $('bNuova').onclick = () => { if (T && confirm(cfg.testi?.nuova || 'Tornare alla sala d\'attesa? La partita riparte da capo, con le fiches iniziali per tutti.') && M.ricomincia(T)) { cambiato(); $('dMenu').close() } };
  if (M.termina) $('bTermina').onclick = () => { if (T && confirm(cfg.testi?.termina || 'Terminare la partita adesso? Vince chi ha più fiches.') && M.termina(T)) { cambiato(); $('dMenu').close() } };
  for (const b of document.querySelectorAll('[data-chiudi]')) b.onclick = () => b.closest('dialog').close();
  const chiediNome = () => { $('nome').value = leggi('fg-nome') ? nome : ''; $('dNome').showModal() };
  $('bNome').onclick = () => { $('dMenu').close(); chiediNome() };
  $('dNome').oncancel = e => { if (!rete) e.preventDefault() };
  $('fNome').onsubmit = e => {
    if (!$('nome').value.trim()) { e.preventDefault(); $('nome').focus(); return }
    nome = pulisci($('nome').value); scrivi('fg-nome', nome);
    if (!rete) inizia(); else if (!banco) rete.entra(); else if (siedo) { siediti(IO, nome); cambiato() }
  };
  if (banco && !telefono) {
    // chiudere questa pagina ferma il tavolo per tutti
    let ok = false;
    const altri = () => v && v.posti.some((p, i) => i !== v.io);
    addEventListener('beforeunload', e => { if (!ok && altri()) { e.preventDefault(); e.returnValue = '' } });
    $('esci').onclick = e => { if (altri() && !confirm('Se esci il tavolo si ferma per tutti. Potrai riprenderlo dalla home entro 5 minuti. Uscire?')) e.preventDefault(); else ok = true };
  }
  // dopo che il file del gioco è stato letto tutto: una partita ripresa si disegna subito, e disegna() usa ciò che lì è scritto più sotto
  queueMicrotask(() => { telefono || leggi('fg-nome') ? inizia() : chiediNome() });
  return ctx;
}
