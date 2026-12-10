// Trasforma le schede lette da ingerisci.mjs nei campi del formato 2 del catalogo.
// Regole:
// - chiave canonica: providerId-eventoId-edizione
// - il riassunto è costruito SOLO con dati di fatto (modalità, crediti, ente, scadenza):
//   il programma del provider non viene letto e non entra mai nel catalogo
// - le professioni vengono mappate sui nomi esatti dell'elenco in valida.mjs
// - l'impronta (hash dei campi pubblicati) serve a vedere i cambiamenti tra un'istantanea e l'altra
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const ID_CODICE = /^[A-Za-z0-9._-]{1,60}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

// Minuscolo, senza accenti, spazi singoli: per confronti robusti
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function dataValida(t) {
  if (typeof t !== 'string' || !DATA.test(t)) return false;
  const d = new Date(t + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(t);
}

// Accetta AAAA-MM-GG e GG/MM/AAAA
export function leggiData(t) {
  const s = String(t ?? '').trim();
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : s;
}

export function leggiNumero(t) {
  if (t === undefined || t === null || String(t).trim() === '') return null;
  const m = String(t).replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}

export function leggiCosto(t) {
  if (t === undefined || t === null || String(t).trim() === '') return null;
  if (/gratu|gratis|free/.test(norm(t))) return 0;
  return leggiNumero(t);
}

export function leggiModalita(t) {
  const s = norm(t);
  if (!s) return null;
  if (/asincron/.test(s)) return 'fad-asincrona';
  if (/sincron|webinar|videoconferenz|live/.test(s)) return 'fad-sincrona';
  if (/blended|mista/.test(s)) return 'blended';
  if (/presenza/.test(s)) return 'presenza';
  if (/fad|e-?learning|distanza/.test(s)) return 'fad';
  return 'sconosciuta';
}

// chiuso = aziendale o riservato (filtro duro); aperto = pubblico; sconosciuto = da rivedere
export function leggiAccesso(t) {
  const s = norm(t);
  if (!s) return null;
  if (/aziend|riserv|interno/.test(s)) return 'chiuso';
  if (/aperto|pubblic|libero/.test(s)) return 'aperto';
  return 'sconosciuto';
}

// Professioni: l'elenco ufficiale si legge da valida.mjs (non è duplicato qui).
export function professioniDaValida(percorsoValida) {
  const testo = readFileSync(percorsoValida, 'utf8');
  const m = testo.match(/const PROFESSIONI = new Set\(\[([\s\S]*?)\]\);/);
  if (!m) throw new Error('PROFESSIONI non trovato in valida.mjs');
  return [...m[1].matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((x) => (x[1] ?? x[2]).replace(/\\'/g, "'"));
}

// Testo della fonte (senza accenti, minuscolo) -> nome del catalogo.
// Da aggiornare quando entra l'elenco ufficiale di 31 professioni (branch professioni-ufficiali).
export const REGOLE_PROFESSIONE = [
  [/^medic[oi]\b/, 'Medico chirurgo'],
  [/^odontoiatr/, 'Odontoiatra'],
  [/^farmacist[ai]\b/, 'Farmacista'],
  [/^veterinar/, 'Veterinario'],
  [/^psicolog/, 'Psicologo'],
  [/^biolog/, 'Biologo'],
  [/^infermieri[ei]? pediatric/, 'Infermiere pediatrico'],
  [/^infermier[ei]\b/, 'Infermiere'],
  [/^ostetric/, 'Ostetrica/o'],
  [/^fisioterapist/, 'Fisioterapista'],
  [/^logopedist/, 'Logopedista'],
  [/^ortottist/, 'Ortottista'],
  [/^podolog/, 'Podologo'],
  [/^terapist[ai] occupazional/, 'Terapista occupazionale'],
  [/^educator[ei]\b/, 'Educatore professionale'],
  [/^dietist[ai]\b/, 'Dietista'],
  [/^igienist[ai] dentale/, 'Igienista dentale'],
  [/^tecnic[oi] di laboratorio/, 'Tecnico di laboratorio biomedico'],
  [/^tecnic[oi] di radiologia/, 'Tecnico di radiologia medica'],
  [/^assistent[ei] sanitar/, 'Assistente sanitario'],
  [/^tecnic[oi] della prevenzione/, 'Tecnico della prevenzione'],
  [/^altra professione sanitaria/, 'Altra professione sanitaria'],
];

export function leggiProfessioni(testo) {
  const s = norm(testo);
  if (!s) return { perTutti: false, professioni: [], nonRiconosciute: [] };
  if (/tutte le professioni/.test(s)) return { perTutti: true, professioni: [], nonRiconosciute: [] };
  const professioni = [];
  const nonRiconosciute = [];
  for (const tok of s.split(/[,;]|\s+e\s+|\s+o\s+|\s+ed\s+/).map((t) => t.trim()).filter(Boolean)) {
    const r = REGOLE_PROFESSIONE.find(([re]) => re.test(tok));
    if (r) { if (!professioni.includes(r[1])) professioni.push(r[1]); } else nonRiconosciute.push(tok);
  }
  return { perTutti: false, professioni, nonRiconosciute };
}

export const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '');

// Stesso controllo di valida.mjs (https con dominio, senza credenziali, max 500 caratteri)
export function httpsValido(s) {
  try {
    const url = new URL(s);
    return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password && String(s).length <= 500;
  } catch {
    return false;
  }
}

export function riassunto(corso) {
  const mod = corso.modalita === 'fad-sincrona' ? 'FAD sincrona' : corso.modalita === 'fad-asincrona' ? 'FAD asincrona' : 'FAD';
  return `Corso ${mod} da ${corso.crediti} crediti ECM, a cura di ${corso.ente}. Ultimo giorno utile: ${corso.scadenza}.`;
}

// Restituisce { chiave, corso, interni, errori }. corso ha già i campi del formato 2 (senza id).
export function normalizza(scheda) {
  const c = scheda.campi;
  const { provider, evento, edizione } = scheda;
  if (![provider, evento, edizione].every((x) => typeof x === 'string' && ID_CODICE.test(x))) {
    return { chiave: null, corso: null, interni: null, errori: ['chiave incompleta o non valida (providerId, eventoId, edizione)'] };
  }
  const chiave = `${provider}-${evento}-${edizione}`;
  const errori = [];
  if (!c.titolo) errori.push('titolo mancante');
  if (!c.ente) errori.push('ente mancante');
  const crediti = leggiNumero(c.crediti);
  if (typeof crediti !== 'number' || Number.isNaN(crediti) || crediti <= 0 || crediti > 100) errori.push(`crediti non validi: "${c.crediti ?? ''}"`);
  const scadenza = leggiData(c.scadenza);
  if (!dataValida(scadenza)) errori.push(`scadenza non valida: "${c.scadenza ?? ''}"`);
  const apertura = c.apertura ? leggiData(c.apertura) : undefined;
  if (apertura !== undefined && !dataValida(apertura)) errori.push(`apertura non valida: "${c.apertura}"`);
  const scadenzaIscrizione = c.scadenzaIscrizione ? leggiData(c.scadenzaIscrizione) : undefined;
  if (scadenzaIscrizione !== undefined && !dataValida(scadenzaIscrizione)) errori.push(`scadenzaIscrizione non valida: "${c.scadenzaIscrizione}"`);
  const link = c.link ?? '';
  if (!httpsValido(link)) errori.push(`link non https valido: "${link}"`);
  const prof = leggiProfessioni(c.professioni ?? c.destinatari ?? '');
  if (!prof.perTutti && prof.professioni.length === 0 && prof.nonRiconosciute.length === 0) errori.push('professioni non indicate');
  if (prof.nonRiconosciute.length) errori.push(`professione non riconosciuta: ${prof.nonRiconosciute.join(', ')}`);

  const modalitaGrezza = leggiModalita(c.modalita);
  const durataOre = leggiNumero(c.durataOre);
  const posti = leggiNumero(c.posti);
  const costo = leggiCosto(c.costo);
  const accesso = leggiAccesso(c.accesso);
  const dataInizio = c.dataInizio ? leggiData(c.dataInizio) : null;

  const corso = {
    titolo: c.titolo ?? '',
    ente: c.ente ?? '',
    crediti,
    scadenza,
  };
  if (apertura) corso.apertura = apertura;
  if (scadenzaIscrizione) corso.scadenzaIscrizione = scadenzaIscrizione;
  corso.destinatari = ((c.destinatari ?? '').trim() || (prof.perTutti ? 'Tutte le professioni sanitarie' : prof.professioni.join(', '))).slice(0, 300);
  corso.perTutti = prof.perTutti;
  if (!prof.perTutti && prof.professioni.length) corso.professioni = prof.professioni;
  corso.link = link;
  if (modalitaGrezza === 'fad-asincrona' || modalitaGrezza === 'fad-sincrona') corso.modalita = modalitaGrezza;
  corso.providerId = provider;
  corso.eventoId = evento;
  if (durataOre !== null && Number.isFinite(durataOre) && durataOre > 0) corso.durataOre = durataOre;
  if (posti !== null) corso.postiLimitati = true;
  if (c.requisiti) corso.requisiti = c.requisiti.slice(0, 500);
  if (c.argomenti) corso.argomenti = c.argomenti.split(';').map((a) => a.trim()).filter(Boolean).slice(0, 20);
  corso.riassunto = riassunto(corso);
  corso.livelloVerifica = 'agenas';

  const interni = {
    modalitaGrezza, costo, posti, accesso, dataInizio,
    testoSospetto: [c.titolo, c.ente, c.destinatari, c.requisiti, c.argomenti, c.accesso].filter(Boolean).join(' '),
  };
  return { chiave, corso, interni, errori, professioniNonRiconosciute: prof.nonRiconosciute };
}

// Ordina le chiavi in modo ricorsivo, così l'hash non dipende dall'ordine dei campi
const ordina = (v) => (Array.isArray(v) ? v.map(ordina)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordina(v[k])]))
    : v);

export function impronta(corso) {
  const { id, ...resto } = corso;
  return createHash('sha256').update(JSON.stringify(ordina(resto))).digest('hex').slice(0, 16);
}

// Chiave di confronto col catalogo: host + percorso, senza slash finali né schema
export function normLink(u) {
  try {
    const x = new URL(u);
    return `${x.hostname.toLowerCase()}${x.pathname.replace(/\/+$/, '')}${x.search}`;
  } catch {
    return null;
  }
}

export const CAMPI_CONFRONTO = ['crediti', 'scadenza', 'apertura', 'scadenzaIscrizione', 'durataOre', 'modalita'];

// Differenze tra il corso già nel catalogo e la scheda nuova (solo dove la scheda ha il dato)
export function differenze(esistente, nuovo) {
  return CAMPI_CONFRONTO
    .filter((k) => nuovo[k] !== undefined && JSON.stringify(esistente[k] ?? null) !== JSON.stringify(nuovo[k]))
    .map((k) => ({ campo: k, prima: esistente[k] ?? null, dopo: nuovo[k] }));
}
