#!/usr/bin/env node
// Controlli periodici sul catalogo (fase 2, task 2.4).
// Legge SOLO il file del catalogo. Nessuna richiesta di rete: i link NON vengono aperti.
// Il report dice quali link Yuri deve aprire a mano.
// Il report non copia testi dei provider: usa solo id, titolo, ente, date, crediti, link e livelli.
//
// Uso:
//   node pipeline/controlla.mjs                              -> catalogo.json, report in pipeline/controlli/report.md
//   opzioni: --catalogo FILE  --oggi AAAA-MM-GG  --out FILE
// Esito del processo: 1 solo per errori di dati (link non https, date non valide).
// Scadenze, avvisi e matrice sotto soglia non fanno fallire il comando.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { httpsValido, normLink, professioniDaValida } from './normalizza.mjs';

const QUI = dirname(fileURLToPath(import.meta.url));
const RADICE = resolve(QUI, '..');

// Soglie: scelte da noi, da confermare (vedi PIPELINE.md, sezione 9)
export const SOGLIE = {
  scadenzaVicina: 30,    // giorni: "in scadenza"
  scadenzaLunga: 60,     // giorni: colonna "scadenza oltre 60 giorni" della matrice
  verificaVecchia: 180,  // giorni: verificatoIl più vecchio di questo è un avviso
  badgeRegola: 30,       // giorni: regola del badge "Verificato il" scritta in PIPELINE.md
  badgeApp: 90,          // giorni: soglia di recentenza che usa l'app oggi (da allineare)
  corsiMin: 8,           // corsi aperti e iscrivibili per professione: minimo
  corsiObiettivo: 12,    // corsi aperti e iscrivibili per professione: obiettivo
  crediti: 50,           // somma dei crediti dei corsi aperti per professione: minimo
};

const oggiRoma = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date());

export const dataOk = (t) => {
  if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(t + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(t);
};
// giorni da a a b (positivo se b è dopo a)
export const giorniTra = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
const arrot1 = (x) => Math.round(x * 10) / 10;

const cella = (v) => String(v ?? '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const tabella = (intestazioni, righe) => {
  if (righe.length === 0) return '_Nessuna voce._\n';
  return [`| ${intestazioni.join(' | ')} |`, `|${intestazioni.map(() => '---').join('|')}|`,
    ...righe.map((r) => `| ${r.map(cella).join(' | ')} |`)].join('\n') + '\n';
};

// Un corso è "aperto" se è già iniziato (apertura, se c'è) e non è scaduto
export const aperto = (c, oggi) => (c.apertura === undefined || c.apertura <= oggi) && c.scadenza >= oggi;

// Ogni controllo: { sezione, nome, livello: 'ERRORE' | 'AVVISO' | 'OK', intestazioni, righe, nota }
// Il livello diventa 'OK' se non ci sono righe.
function controlli(cat, oggi, professioni) {
  const corsi = cat.corsi;
  const out = [];
  const nuovo = (sezione, nome, livelloSeVoci, intestazioni, righe, nota = '') =>
    out.push({ sezione, nome, livello: righe.length ? livelloSeVoci : 'OK', intestazioni, righe, nota });

  // --- Link ---
  const linkNonValidi = [];
  const linkPerUrl = new Map();
  for (const c of corsi) {
    if (!httpsValido(c.link)) linkNonValidi.push([c.id, c.link ?? '—', 'non è un https:// con dominio valido']);
    const k = normLink(c.link);
    if (k) linkPerUrl.set(k, [...(linkPerUrl.get(k) ?? []), c.id]);
  }
  nuovo('Link', 'Link https con dominio valido', 'ERRORE', ['id', 'link', 'problema'], linkNonValidi);

  const ripetuti = [...linkPerUrl.entries()].filter(([, ids]) => ids.length > 1)
    .map(([k, ids]) => [k, ids.join(', ')]);
  nuovo('Link', 'Link ripetuti fra corsi diversi', 'AVVISO', ['link (senza https)', 'id dei corsi'], ripetuti,
    'Può essere legittimo (stessa pagina per più edizioni): decide Yuri.');

  const fonti = new Map();
  for (const c of corsi) if (c.fonteUrl !== undefined) {
    const k = normLink(c.fonteUrl);
    if (!httpsValido(c.fonteUrl)) out.push({ sezione: 'Link', nome: 'fonteUrl https valido', livello: 'ERRORE', intestazioni: [], righe: [[c.id, c.fonteUrl, 'fonteUrl non valido']] });
    if (k) fonti.set(k, [...(fonti.get(k) ?? []), c.id]);
  }
  const link_in_fonte = [];
  for (const c of corsi) {
    const k = normLink(c.link);
    if (k && fonti.has(k)) link_in_fonte.push([c.id, c.link, fonti.get(k).join(', ')]);
  }
  nuovo('Link', 'Link presenti anche nel campo fonteUrl', 'AVVISO', ['id', 'link', 'fonteUrl di'], link_in_fonte,
    'Interpretazione nostra: il link di un corso compare come fonteUrl (dello stesso corso o di un altro). Da guardare a mano.');

  // --- Scadenze ---
  const scaduti = corsi.filter((c) => dataOk(c.scadenza) && c.scadenza < oggi)
    .map((c) => [c.id, c.scadenza, `${-giorniTra(oggi, c.scadenza)} gg fa`]);
  nuovo('Scadenze', 'Corsi scaduti ancora in catalogo', 'AVVISO', ['id', 'scadenza', 'da quando'], scaduti,
    "L'app li nasconde da sola; per pulizia vanno tolti dal catalogo.");

  const vicini = corsi.filter((c) => dataOk(c.scadenza) && c.scadenza >= oggi && giorniTra(oggi, c.scadenza) <= SOGLIE.scadenzaVicina)
    .map((c) => [c.id, c.scadenza, `tra ${giorniTra(oggi, c.scadenza)} gg`]);
  nuovo('Scadenze', `Corsi che scadono entro ${SOGLIE.scadenzaVicina} giorni`, 'AVVISO', ['id', 'scadenza', 'quando'], vicini);

  const scadErrate = corsi.filter((c) => !dataOk(c.scadenza)).map((c) => [c.id, String(c.scadenza), 'data non valida']);
  nuovo('Scadenze', 'Scadenza in formato AAAA-MM-GG', 'ERRORE', ['id', 'valore', 'problema'], scadErrate);

  const iscrPassate = corsi.filter((c) => c.scadenzaIscrizione !== undefined && dataOk(c.scadenzaIscrizione) && c.scadenzaIscrizione < oggi)
    .map((c) => [c.id, c.scadenzaIscrizione, `${-giorniTra(oggi, c.scadenzaIscrizione)} gg fa`]);
  nuovo('Scadenze', '`scadenzaIscrizione` passata', 'AVVISO', ['id', 'scadenzaIscrizione', 'da quando'], iscrPassate,
    'Iscrizione chiusa: il corso va tolto o aggiornato con la nuova scadenza.');
  const iscrErrate = corsi.filter((c) => c.scadenzaIscrizione !== undefined && !dataOk(c.scadenzaIscrizione))
    .map((c) => [c.id, String(c.scadenzaIscrizione), 'data non valida']);
  nuovo('Scadenze', '`scadenzaIscrizione` in formato AAAA-MM-GG', 'ERRORE', ['id', 'valore', 'problema'], iscrErrate);

  const verVecchie = corsi.filter((c) => dataOk(c.verificatoIl) && giorniTra(c.verificatoIl, oggi) > SOGLIE.verificaVecchia)
    .map((c) => [c.id, c.verificatoIl, `${giorniTra(c.verificatoIl, oggi)} gg`]);
  nuovo('Verifica', `\`verificatoIl\` più vecchio di ${SOGLIE.verificaVecchia} giorni`, 'AVVISO', ['id', 'verificatoIl', 'età'], verVecchie);
  const verMancanti = corsi.filter((c) => c.verificatoIl === undefined).map((c) => [c.id, '—', 'manca la data di verifica']);
  nuovo('Verifica', '`verificatoIl` assente', 'AVVISO', ['id', 'verificatoIl', 'nota'], verMancanti,
    'Il catalogo attuale non ha verificatoIl su nessun corso. Il controllo non usa `controllato` al posto della data del singolo corso.');

  // --- Matrice di copertura ---
  const matrice = professioni.map((p) => {
    const per = (c) => c.perTutti === true || (c.professioni ?? []).includes(p);
    const aperti = corsi.filter((c) => aperto(c, oggi) && per(c));
    const iscrivibili = aperti.filter((c) => c.livelloVerifica === 'iscrivibile');
    const oltre = aperti.filter((c) => giorniTra(oggi, c.scadenza) > SOGLIE.scadenzaLunga);
    const crediti = arrot1(aperti.reduce((s, c) => s + (Number(c.crediti) || 0), 0));
    let stato = 'OK';
    if (iscrivibili.length < SOGLIE.corsiMin || crediti < SOGLIE.crediti) stato = 'SOTTO SOGLIA';
    else if (iscrivibili.length < SOGLIE.corsiObiettivo) stato = `sotto obiettivo (${SOGLIE.corsiObiettivo})`;
    return { professione: p, aperti: aperti.length, iscrivibili: iscrivibili.length, oltre: oltre.length, crediti, stato };
  });
  const sottoSoglia = matrice.filter((m) => m.stato === 'SOTTO SOGLIA').length;
  out.push({ sezione: 'Copertura', nome: 'Professioni sotto soglia', livello: sottoSoglia ? 'AVVISO' : 'OK',
    intestazioni: [], righe: sottoSoglia ? [[`${sottoSoglia} su ${matrice.length}`]] : [], matrice });

  // --- Iscrivibile e badge ---
  const iscr = corsi.filter((c) => c.livelloVerifica === 'iscrivibile');
  const badge = iscr.map((c) => {
    const g = dataOk(c.verificatoIl) ? giorniTra(c.verificatoIl, oggi) : null;
    return [c.id, c.verificatoIl ?? '—', g === null ? '—' : `${g} gg`,
      g !== null && g <= SOGLIE.badgeRegola ? 'sì' : 'no',
      g !== null && g <= SOGLIE.badgeApp ? 'sì' : 'no'];
  });
  out.push({ sezione: 'Iscrivibile', nome: 'Corsi con livelloVerifica iscrivibile', livello: 'OK', intestazioni: ['id', 'verificatoIl', 'età', `badge regola (≤${SOGLIE.badgeRegola} gg)`, `visibile con soglia app (≤${SOGLIE.badgeApp} gg)`], righe: badge, nota: iscr.length ? '' : 'Nessun corso con livelloVerifica iscrivibile.' });

  return out;
}

export function analizza(cat, oggi, professioni) {
  const corsi = cat.corsi;
  const controlliFatti = controlli(cat, oggi, professioni);
  const aperti = corsi.filter((c) => aperto(c, oggi));
  const linkDaAprire = aperti.map((c) => {
    const motivi = [];
    const k = normLink(c.link);
    if (k && corsi.some((d) => d.id !== c.id && normLink(d.link) === k)) motivi.push('link ripetuto');
    if (c.livelloVerifica === 'iscrivibile') motivi.push('iscrivibile: verificare che sia ancora gratuito');
    else motivi.push('verifica di routine sulla pagina del corso');
    return [c.id, c.ente, c.scadenza, c.link ?? '—', motivi.join('; ')];
  });
  return { controlliFatti, aperti: aperti.length, linkDaAprire };
}

export function scriviReport({ oggi, catalogoFile, cat, professioni, risultato }) {
  const { controlliFatti, aperti, linkDaAprire } = risultato;
  const errori = controlliFatti.filter((c) => c.livello === 'ERRORE').length;
  const avvisi = controlliFatti.filter((c) => c.livello === 'AVVISO').length;
  const esitoGenerale = errori ? 'ERRORE' : avvisi ? 'AVVISO' : 'OK';
  const out = [];
  out.push(`# Controlli sul catalogo Mezase\n`);
  out.push(`> Nessuna richiesta di rete: i link non sono stati aperti. Il report non contiene testi dei provider.\n`);
  out.push('## Riepilogo\n');
  out.push(`- Data di riferimento (Europe/Rome): ${oggi}`);
  out.push(`- Catalogo letto: \`${catalogoFile}\` (formato ${cat.formato}, controllato il ${cat.controllato})`);
  out.push(`- Corsi nel catalogo: ${cat.corsi.length} (aperti oggi: ${aperti})`);
  out.push(`- Esito generale: **${esitoGenerale}**`);
  out.push(`- Controlli con errori: ${errori} · con avvisi: ${avvisi}`);
  out.push(`- Link da aprire a mano: ${linkDaAprire.length} (sezione 3)\n`);
  out.push('Legenda: **ERRORE** = dato non valido (il comando esce con 1). **AVVISO** = da guardare a mano. **OK** = nessuna voce.\n');

  out.push('## 1. Esiti dei controlli\n');
  out.push(tabella(['sezione', 'controllo', 'esito', 'voci'],
    controlliFatti.filter((c) => !c.matrice).map((c) => [c.sezione, c.nome, c.livello, c.righe.length])));

  out.push('## 2. Dettaglio dei controlli\n');
  for (const c of controlliFatti.filter((x) => !x.matrice && !x.nome.startsWith('Corsi con livelloVerifica'))) {
    out.push(`### ${c.nome} — ${c.livello}\n`);
    if (c.nota) out.push(`_${c.nota}_\n`);
    if (c.intestazioni.length) out.push(tabella(c.intestazioni, c.righe));
    else if (c.righe.length) out.push(tabella(['id', 'link', 'problema'], c.righe));
    else out.push('_Nessuna voce._\n');
  }

  out.push('## 3. Link da aprire a mano\n');
  out.push('La pipeline non può dire se un link è vivo. Qui sono elencati i link dei corsi aperti oggi: vanno aperti a mano, uno per uno, prima di ogni pubblicazione.\n');
  out.push(tabella(['id', 'ente', 'scadenza', 'link', 'motivo'], linkDaAprire));

  out.push('## 4. Verifica iscrivibile e badge\n');
  const iscr = controlliFatti.find((c) => c.nome.startsWith('Corsi con livelloVerifica'));
  if (iscr.nota) out.push(`${iscr.nota}\n`);
  out.push(`Regola del badge (PIPELINE.md): "Verificato il <data>" solo per \`iscrivibile\` con verifica entro ${SOGLIE.badgeRegola} giorni. L'app oggi usa ${SOGLIE.badgeApp} giorni: la differenza va decisa da Yuri.\n`);
  out.push(tabella(iscr.intestazioni, iscr.righe));

  out.push('## 5. Matrice di copertura per professione\n');
  out.push(`Corso aperto: già iniziato (apertura, se c'è) e non scaduto. I corsi per tutte le professioni contano per ognuna. Soglia: almeno ${SOGLIE.corsiMin} corsi aperti e iscrivibili e almeno ${SOGLIE.crediti} crediti (somma dei corsi aperti); obiettivo ${SOGLIE.corsiObiettivo} corsi iscrivibili. "Oltre ${SOGLIE.scadenzaLunga} gg" conta i corsi aperti con scadenza più lontana di ${SOGLIE.scadenzaLunga} giorni.\n`);
  const mx = controlliFatti.find((c) => c.matrice).matrice;
  out.push(tabella(['professione', 'corsi aperti', 'di cui iscrivibili', `scadenza oltre ${SOGLIE.scadenzaLunga} gg`, 'somma crediti (aperti)', 'stato'],
    mx.map((m) => [m.professione, m.aperti, m.iscrivibili, m.oltre, m.crediti, m.stato])));
  out.push(`Professioni dall'elenco di \`valida.mjs\` (${professioni.length} voci).\n`);

  out.push('## 6. Costo (non automatizzato)\n');
  out.push('Il catalogo non ha un campo costo: questo controllo non si può fare sul file. Regola per la gratuità e declassamento: vedi PIPELINE.md, sezione 8.\n');

  out.push('## 7. Limiti\n');
  out.push('- Non verifica che i link siano vivi: vanno aperti a mano (sezione 3).');
  out.push('- Non verifica crediti, destinatari, costo o condizioni sulle pagine dei provider.');
  out.push('- `verificatoIl` è per corso; `controllato` è la data del catalogo e non viene usata come verifica del singolo corso.');
  out.push('- Il report è generato da un file: ricalcolarlo con un altro giorno cambia le scadenze.\n');
  return out.join('\n');
}

function leggiArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith('--') && i + 1 < a.length) o[a[i].slice(2)] = a[++i];
    else throw new Error(`argomento non valido: ${a[i]}`);
  }
  return o;
}

function main() {
  const args = leggiArgs(process.argv.slice(2));
  const oggi = args.oggi ?? oggiRoma();
  if (!dataOk(oggi)) throw new Error(`--oggi non valido: ${oggi}`);
  const catalogoFile = resolve(args.catalogo ?? join(RADICE, 'catalogo.json'));
  const outFile = resolve(args.out ?? join(QUI, 'controlli', 'report.md'));

  const cat = JSON.parse(readFileSync(catalogoFile, 'utf8'));
  if (!Array.isArray(cat.corsi)) throw new Error('catalogo senza elenco corsi');
  const professioni = professioniDaValida(join(RADICE, 'valida.mjs'));
  const risultato = analizza(cat, oggi, professioni);
  const report = scriviReport({ oggi, catalogoFile, cat, professioni, risultato });

  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, report);
  const errori = risultato.controlliFatti.filter((c) => c.livello === 'ERRORE');
  const avvisi = risultato.controlliFatti.filter((c) => c.livello === 'AVVISO');
  console.log(`Corsi: ${cat.corsi.length} (aperti oggi: ${risultato.aperti}) · data ${oggi}`);
  console.log(`Controlli con errori: ${errori.length} · con avvisi: ${avvisi.length} · link da aprire a mano: ${risultato.linkDaAprire.length}`);
  for (const c of [...errori, ...avvisi]) console.log(`  ${c.livello}: ${c.nome} (${c.righe.length})`);
  console.log(`Report: ${outFile}`);
  process.exit(errori.length ? 1 : 0);
}

try {
  if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
