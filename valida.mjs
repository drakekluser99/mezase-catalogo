// Controlla catalogo.json prima di pubblicarlo: le stesse regole che usa l'app Mezase
// (src/constants/catalogo-corsi.ts, funzione leggiCatalogo). Uso: node valida.mjs [file]
// Esce con codice 1 se qualcosa non va: la GitHub Action blocca la pubblicazione.
import { readFileSync } from 'node:fs';

// Da tenere uguale all'elenco ufficiale dell'app (src/constants/professioni.ts, SETTORI_PROFESSIONI):
// le 31 professioni sanitarie con obbligo ECM più il ripiego.
const PROFESSIONI = new Set([
  'Medico chirurgo', 'Odontoiatra', 'Farmacista', 'Veterinario', 'Psicologo', 'Biologo', 'Fisico', 'Chimico',
  'Infermiere', 'Infermiere pediatrico', 'Ostetrica/o',
  'Fisioterapista', 'Logopedista', 'Ortottista–assistente di oftalmologia', 'Podologo',
  'Terapista occupazionale', 'Terapista della neuro e psicomotricità dell’età evolutiva',
  'Tecnico della riabilitazione psichiatrica', 'Educatore professionale',
  'Dietista', 'Igienista dentale', 'Tecnico sanitario di laboratorio biomedico',
  'Tecnico sanitario di radiologia medica', 'Tecnico audiometrista', 'Tecnico audioprotesista',
  'Tecnico ortopedico', 'Tecnico di neurofisiopatologia',
  'Tecnico della fisiopatologia cardiocircolatoria e perfusione cardiovascolare',
  'Assistente sanitario', "Tecnico della prevenzione nell'ambiente e nei luoghi di lavoro",
  'Osteopata',
  'Altra professione sanitaria',
]);
// Formati accettati: l'app oggi legge solo il 1; il 2 è la transizione (vedi README.md)
const FORMATI = [1, 2];
const DATA = /^\d{4}-\d{2}-\d{2}$/;
// Campi del formato 1 (gli unici che l'app legge oggi)
const CAMPI_F1 = new Set(['id', 'titolo', 'ente', 'crediti', 'scadenza', 'apertura', 'destinatari', 'perTutti', 'professioni', 'link']);
// Formato 2: stessi campi più questi, tutti opzionali
const CAMPI_F2 = new Set([...CAMPI_F1, 'modalita', 'providerId', 'eventoId', 'scadenzaIscrizione', 'durataOre', 'requisiti',
  'postiLimitati', 'livelloVerifica', 'verificatoIl', 'argomenti', 'fonteUrl', 'riassunto']);
const MODALITA = new Set(['fad-asincrona', 'fad-sincrona', 'blended']);
const LIVELLI = new Set(['agenas', 'provider', 'iscrivibile']);
const ID_CODICE = /^[A-Za-z0-9._-]{1,60}$/;

const file = process.argv[2] ?? 'catalogo.json';
const errori = [];
const avvisi = [];
let dati;
try {
  dati = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`✗ ${file} non è un JSON valido: ${e.message}`);
  process.exit(1);
}

const testo = (v, max = 300) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
const httpsValido = (s) => {
  try {
    const url = new URL(s);
    return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password && s.length <= 500;
  } catch {
    return false;
  }
};
const dataVera = (t) => DATA.test(t) && !Number.isNaN(new Date(t + 'T00:00:00Z').getTime()) && new Date(t + 'T00:00:00Z').toISOString().startsWith(t);
const oggi = new Date().toISOString().slice(0, 10);

if (!FORMATI.includes(dati.formato)) errori.push('formato deve essere 1 o 2');
if (typeof dati.controllato !== 'string' || !dataVera(dati.controllato)) errori.push('controllato deve essere una data AAAA-MM-GG');
else if (dati.controllato > oggi) errori.push(`controllato (${dati.controllato}) è nel futuro`);
if (!Array.isArray(dati.corsi)) errori.push('corsi deve essere un elenco');

const ids = new Set();
const campi = dati.formato === 1 ? CAMPI_F1 : CAMPI_F2;
for (const [i, c] of (Array.isArray(dati.corsi) ? dati.corsi : []).entries()) {
  const dove = `corso ${i + 1} (${c?.id ?? '?'})`;
  const e = (m) => errori.push(`${dove}: ${m}`);
  if (typeof c !== 'object' || c === null) { e('non è un oggetto'); continue; }
  for (const k of Object.keys(c)) if (!campi.has(k)) e(`campo sconosciuto "${k}"`);
  if (!testo(c.id, 60) || !/^[a-z0-9-]+$/.test(c.id)) e('id mancante o non in minuscolo-con-trattini');
  else if (ids.has(c.id)) e('id doppio'); else ids.add(c.id);
  if (!testo(c.titolo)) e('titolo mancante');
  if (!testo(c.ente, 120)) e('ente mancante');
  if (typeof c.crediti !== 'number' || c.crediti <= 0 || c.crediti > 100) e('crediti deve essere un numero tra 0 e 100');
  if (typeof c.scadenza !== 'string' || !dataVera(c.scadenza)) e('scadenza deve essere una data AAAA-MM-GG');
  if (c.apertura !== undefined && (typeof c.apertura !== 'string' || !dataVera(c.apertura))) e('apertura deve essere una data AAAA-MM-GG');
  if (c.apertura && c.scadenza && c.apertura > c.scadenza) e('apertura dopo la scadenza');
  if (!testo(c.destinatari)) e('destinatari mancante');
  if (typeof c.perTutti !== 'boolean') e('perTutti deve essere true o false');
  if (c.perTutti === false && c.professioni === undefined) e('se perTutti è false servono le professioni');
  if (c.professioni !== undefined) {
    if (!Array.isArray(c.professioni) || c.professioni.length === 0) e('professioni deve essere un elenco non vuoto');
    else for (const p of c.professioni) if (!PROFESSIONI.has(p)) e(`professione sconosciuta "${p}"`);
  }
  if (!httpsValido(c.link)) e('link deve essere un indirizzo https:// valido (come lo accetta l\'app)');
  if (dati.formato === 2) {
    if (c.modalita !== undefined && !MODALITA.has(c.modalita)) e(`modalita sconosciuta \"${c.modalita}\"`);
    if (c.providerId !== undefined && (typeof c.providerId !== 'string' || !ID_CODICE.test(c.providerId))) e('providerId non valido (lettere, cifre, - . _)');
    if (c.eventoId !== undefined && (typeof c.eventoId !== 'string' || !ID_CODICE.test(c.eventoId))) e('eventoId non valido (lettere, cifre, - . _)');
    if (c.scadenzaIscrizione !== undefined) {
      if (typeof c.scadenzaIscrizione !== 'string' || !dataVera(c.scadenzaIscrizione)) e('scadenzaIscrizione deve essere una data AAAA-MM-GG');
      else {
        if (typeof c.scadenza === 'string' && c.scadenzaIscrizione > c.scadenza) e('scadenzaIscrizione dopo la scadenza del corso');
        if (c.apertura && c.scadenzaIscrizione < c.apertura) e('scadenzaIscrizione prima dell\'apertura');
      }
    }
    if (c.durataOre !== undefined && (typeof c.durataOre !== 'number' || !Number.isFinite(c.durataOre) || c.durataOre <= 0)) e('durataOre deve essere un numero maggiore di zero');
    if (c.requisiti !== undefined && !testo(c.requisiti, 500)) e('requisiti deve essere un testo (max 500 caratteri)');
    if (c.postiLimitati !== undefined && typeof c.postiLimitati !== 'boolean') e('postiLimitati deve essere true o false');
    if (c.livelloVerifica !== undefined && !LIVELLI.has(c.livelloVerifica)) e(`livelloVerifica sconosciuto \"${c.livelloVerifica}\" (ammessi: agenas, provider, iscrivibile)`);
    if (c.verificatoIl !== undefined) {
      if (typeof c.verificatoIl !== 'string' || !dataVera(c.verificatoIl)) e('verificatoIl deve essere una data AAAA-MM-GG');
      else if (c.verificatoIl > oggi) e(`verificatoIl (${c.verificatoIl}) è nel futuro`);
    }
    if (c.argomenti !== undefined && (!Array.isArray(c.argomenti) || c.argomenti.length === 0 || c.argomenti.length > 20 || !c.argomenti.every((a) => testo(a, 120)))) e('argomenti deve essere un elenco di 1-20 testi');
    if (c.fonteUrl !== undefined && !httpsValido(c.fonteUrl)) e('fonteUrl deve essere un indirizzo https:// valido');
    if (c.riassunto !== undefined && !testo(c.riassunto, 300)) e('riassunto deve essere un testo (max 300 caratteri)');
  }
  if (typeof c.scadenza === 'string' && c.scadenza < oggi) avvisi.push(`${dove}: già scaduto il ${c.scadenza} (l'app lo nasconde; si può togliere)`);
}
const validi = Array.isArray(dati.corsi) ? dati.corsi.length : 0;
if (validi > 500) errori.push(`${validi} corsi: l'app ignora un catalogo con più di 500 corsi`);
if (validi < 5) errori.push(`solo ${validi} corsi: l'app ignora un catalogo con meno di 5 corsi`);

for (const a of avvisi) console.warn(`! ${a}`);
if (errori.length) {
  for (const m of errori) console.error(`✗ ${m}`);
  console.error(`\n${errori.length} errori: non pubblicare.`);
  process.exit(1);
}
console.log(`✓ ${file}: ${validi} corsi, controllato il ${dati.controllato}.`);
