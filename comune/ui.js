// Pezzi d'interfaccia comuni ai tavoli.

// Avvisi brevi in alto ("Entra Anna", "Esce Luca"): spariscono da soli, i lettori di schermo li leggono.
let scatola = null;
export function avviso(testo) {
  if (!scatola) {
    scatola = document.createElement('div'); scatola.className = 'avvisi'; scatola.setAttribute('role', 'status'); scatola.setAttribute('aria-live', 'polite');
    document.body.append(scatola);
  }
  const el = document.createElement('p'); el.className = 'avviso' + (/^Esce /.test(testo) ? ' esce' : '');
  el.textContent = testo; scatola.append(el);
  while (scatola.children.length > 3) scatola.firstChild.remove();
  setTimeout(() => { el.classList.add('via'); setTimeout(() => el.remove(), 400) }, 4200);
}

// Pagina che si apre su una partita cancellata perché vuota: lo dice e riporta alla home.
export function partitaChiusa(codice) {
  document.body.insertAdjacentHTML('beforeend', `<dialog id="dChiusa"><div class="pila"><h2>Partita chiusa</h2>
    <p>La partita ${codice} è stata cancellata perché è rimasta vuota per più di 5 minuti.</p>
    <a class="bottone pieno" href="../">Torna alla home</a></div></dialog>`);
  const d = document.getElementById('dChiusa'); d.oncancel = e => e.preventDefault(); d.showModal();
}
