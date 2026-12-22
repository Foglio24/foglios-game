// Ciò che i motori dei giochi hanno in comune. Nessun accesso a pagina, rete o orologio: l'ora arriva da fuori (t).
export const aCaso = n => { // senza preferenze per i numeri bassi
  const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % n;
  do crypto.getRandomValues(a); while (a[0] >= lim);
  return a[0] % n;
};
export const caso = a => a[aCaso(a.length)];
export const mescola = x => { const m = [...x]; for (let i = m.length - 1; i > 0; i--) { const j = aCaso(i + 1); [m[i], m[j]] = [m[j], m[i]] } return m };
// Impostazioni: ogni voce ha solo i valori elencati, tutto il resto torna al valore di partenza.
export const pulitore = (IMP, SCELTE) => (x = {}) => Object.fromEntries(Object.entries(IMP).map(([k, d]) => [k, SCELTE[k].includes(x[k]) ? x[k] : d]));
export const nomePulito = n => String(n || 'Giocatore').trim().slice(0, 20) || 'Giocatore';

// Carte italiane: valore da 1 a 10 (8 fante, 9 cavallo, 10 re) e seme: d denari, c coppe, s spade, b bastoni.
export const SEMI = ['d', 'c', 's', 'b'];
export const val = c => +c.slice(0, -1), seme = c => c.slice(-1);
export const mazzoItaliano = () => mescola(SEMI.flatMap(s => Array.from({ length: 10 }, (_, i) => i + 1 + s)));

// Passa a un altro momento della partita. k cambia solo qui: un tocco arrivato tardi non vale per il momento dopo.
export function vai(T, passo, ms, t) { T.passo = passo; T.scade = ms ? t + ms : 0; T.k++ }

/* ---------- posti per i giochi di gruppo ---------- */
// max(T): quanti possono sedersi. A partita iniziata chi arriva aspetta in coda la partita dopo.
export function sedie(max, nuovoConto = () => ({})) {
  const riempi = T => { while (T.coda.length && T.posti.length < max(T)) T.posti.push({ pid: T.coda.shift(), via: false }) };
  return {
    riempi,
    siede(T, pid, nome) {
      (T.conti[pid] ||= { ...nuovoConto() }).nome = nomePulito(nome);
      const p = T.posti.find(x => x.pid === pid);
      if (p) { p.via = false; return true }
      if (T.coda.includes(pid)) return;
      T.coda.push(pid);
      // in sala il tavolo si allarga da solo: con un amico in più si passa a tre, poi a quattro
      if (T.fase === 'sala') { if (T.posti.length === T.imp.giocatori && T.imp.giocatori < 4) T.imp = pulisciImp({ ...T.imp, giocatori: T.imp.giocatori + 1 }); riempi(T) }
      return T.posti.some(x => x.pid === pid);
    },
    // torna il posto di chi è uscito a partita in corso: decide il gioco che cosa farne
    esce(T, pid) {
      T.coda = T.coda.filter(x => x !== pid);
      const i = T.posti.findIndex(x => x.pid === pid); if (i < 0) return null;
      if (T.fase === 'sala') { T.posti.splice(i, 1); riempi(T); return null }
      T.posti[i].via = true; return T.fase === 'gioco' ? T.posti[i] : null;
    },
    allaSala(T) {
      T.posti = T.posti.filter(p => !p.via).map(p => ({ pid: p.pid, via: false }));
      T.fase = 'sala'; T.passo = ''; T.scade = 0; T.k++; riempi(T); return true;
    },
    pulisciConti(T, azzera) {
      const dentro = new Set([...T.posti.map(p => p.pid), ...T.coda]);
      for (const pid of Object.keys(T.conti)) if (!dentro.has(pid)) delete T.conti[pid];
      for (const c of Object.values(T.conti)) Object.assign(c, azzera());
    }
  };
}

/* ---------- tavoli di carte con la CPU nei posti vuoti ---------- */
const CPU = ['CPU Gino', 'CPU Pina', 'CPU Rocco'];
export const ATTESA_CPU = 1100;
export function tavoloCarte(pulisciImp) {
  const riempi = T => { while (T.coda.length && T.posti.length < T.imp.giocatori) T.posti.push(posto(T.coda.shift())) };
  const posto = (pid, cpu = false) => ({ pid, via: false, cpu, mano: [], prese: [], scope: 0 });
  const tempo = (T, t, i = T.turno) => t + (T.posti[i].cpu || T.posti[i].via ? ATTESA_CPU : T.imp.tempo * 1000);
  return {
    posto, tempo,
    crea: imp => ({ v: 2, imp: pulisciImp(imp), fase: 'sala', passo: '', scade: 0, k: 0, mano: 0, posti: [], coda: [], conti: {}, turno: -1, mazziere: -1, mazzo: [], tavola: [], pronti: [] }),
    // a partita iniziata chi arriva prende il posto di una CPU, con le sue carte; se non ce n'è, aspetta
    siede(T, pid, nome, t = 0) {
      (T.conti[pid] ||= {}).nome = nomePulito(nome);
      const p = T.posti.find(x => x.pid === pid);
      if (p) { if (p.via) { p.via = false; if (T.fase === 'gioco' && T.passo === 'gioca' && T.posti[T.turno] === p && t) T.scade = tempo(T, t) } return }
      const c = T.fase === 'gioco' && T.posti.find(x => x.cpu);
      if (c) { delete T.conti[c.pid]; Object.assign(c, { pid, cpu: false, via: false }); if (T.passo === 'gioca' && T.posti[T.turno] === c) T.scade += T.imp.tempo * 1000; return }
      if (T.coda.includes(pid)) return;
      T.coda.push(pid);
      // in sala il tavolo si allarga da solo: con un amico in più si passa a tre, poi a quattro
      if (T.fase === 'sala') { if (T.posti.length === T.imp.giocatori && T.imp.giocatori < 4) T.imp = pulisciImp({ ...T.imp, giocatori: T.imp.giocatori + 1 }); riempi(T) }
    },
    // chi esce a partita iniziata: al suo posto gioca la CPU finché non torna
    esce(T, pid, t) {
      T.coda = T.coda.filter(x => x !== pid);
      const i = T.posti.findIndex(x => x.pid === pid); if (i < 0) return;
      if (T.fase === 'sala') { T.posti.splice(i, 1); riempi(T); return }
      T.posti[i].via = true;
      if (T.fase === 'gioco' && T.passo === 'gioca' && T.turno === i) T.scade = Math.min(T.scade, t + ATTESA_CPU);
    },
    imposta(T, imp) {
      if (T.fase !== 'sala') return false;
      T.imp = pulisciImp({ ...T.imp, ...imp }); T.k++;
      T.coda = [...T.posti.splice(T.imp.giocatori).map(p => p.pid), ...T.coda]; riempi(T); return true;
    },
    prepara(T) {
      if (T.fase !== 'sala' || !T.posti.length) return false;
      const dentro = new Set([...T.posti.map(p => p.pid), ...T.coda]);
      for (const pid of Object.keys(T.conti)) if (!dentro.has(pid)) delete T.conti[pid];
      T.posti = T.posti.map(p => posto(p.pid));
      for (let i = 0; T.posti.length < T.imp.giocatori; i++) { T.posti.push(posto('cpu' + i, true)); T.conti['cpu' + i] = { nome: CPU[i] } }
      if (T.imp.giocatori === 4 && T.imp.coppie === 'caso') T.posti = mescola(T.posti);
      T.mazziere = aCaso(T.posti.length); T.fase = 'gioco'; T.mano = 0; return true;
    },
    ricomincia(T) {
      T.posti = T.posti.filter(p => !p.via && !p.cpu).map(p => posto(p.pid));
      Object.assign(T, { fase: 'sala', passo: '', scade: 0, turno: -1, tavola: [], mazzo: [], pronti: [] }); T.k++; riempi(T); return true;
    },
    // Dopo una ricarica della pagina di chi ha creato il tavolo: gli altri rientrano da soli, intanto si aspetta.
    riprendi(T, t) {
      T.coda = [];
      if (T.fase === 'sala') { T.posti = []; return T }
      for (const p of T.posti) if (!p.cpu) p.via = true;
      if (T.scade) T.scade = t + 12000;
      return T;
    }
  };
}
// In quattro si gioca a coppie: chi siede di fronte è il compagno.
export const squadra = (T, i) => T.posti.length === 4 ? i % 2 : i;
export const nSquadre = T => T.posti.length === 4 ? 2 : T.posti.length;
// «Avanti» dopo la conta: si riparte quando l'hanno premuto tutti quelli che ci sono, o allo scadere del tempo.
export function pronto(T, pid) {
  if (!T.pronti.includes(pid)) T.pronti.push(pid);
  return T.posti.every(p => p.cpu || p.via || T.pronti.includes(p.pid));
}
