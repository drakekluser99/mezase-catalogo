#!/usr/bin/env node
// Pipeline di ingestione, modalità B (semi-automazione assistita).
// Legge SOLO le istantanee locali in pipeline/snapshot/ e scrive una PROPOSTA.
// Non fa richieste di rete, non fa commit, push o PR. La proposta va guardata e copiata a mano da Yuri.
//
// Uso:
//   node pipeline/esegui.mjs                       -> legge pipeline/snapshot/, scrive pipeline/proposta/
//   node pipeline/esegui.mjs --solo-prova          -> solo l'istantanea finta, scrive pipeline/proposta-prova/
//   opzioni: --snapshot DIR  --catalogo FILE  --proposta DIR  --oggi AAAA-MM-GG
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leggiIstantanee } from './ingerisci.mjs';
import { differenze, impronta, normLink, normalizza, norm, professioniDaValida, REGOLE_PROFESSIONE, slug } from './normalizza.mjs';
import { filtra } from './filtra.mjs';
import { scriviReport } from './report.mjs';

const QUI = dirname(fileURLToPath(import.meta.url));
const RADICE = resolve(QUI, '..');
const SOLO_PROVA = 'esempio-finto.html';

function leggiArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--solo-prova') o.soloProva = true;
    else if (a[i].startsWith('--') && i + 1 < a.length) o[a[i].slice(2)] = a[++i];
    else throw new Error(`argomento non valido: ${a[i]}`);
  }
  return o;
}

const oggiRoma = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date());

function main() {
  const args = leggiArgs(process.argv.slice(2));
  const oggi = args.oggi ?? oggiRoma();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(oggi)) throw new Error(`--oggi non valido: ${oggi}`);
  const snapshot = args.snapshot ?? join(QUI, 'snapshot');
  const catalogoFile = resolve(args.catalogo ?? join(RADICE, 'catalogo.json'));
  const propostaDir = resolve(args.proposta ?? (args.soloProva ? join(QUI, 'proposta-prova') : join(QUI, 'proposta')));
  const statoFile = join(QUI, 'stato', 'impronte.json');
  const validaFile = join(RADICE, 'valida.mjs');

  // Le professioni di destinazione devono esistere nell'elenco di valida.mjs
  const ufficiali = professioniDaValida(validaFile);
  const mancanti = REGOLE_PROFESSIONE.map(([, t]) => t).filter((t) => !ufficiali.includes(t));
  if (mancanti.length) throw new Error(`professioni della mappa non presenti in valida.mjs: ${mancanti.join(', ')}`);

  const { file, schede } = leggiIstantanee(snapshot, args.soloProva ? { soloFile: SOLO_PROVA } : {});
  if (schede.length === 0) throw new Error(`nessuna scheda in ${snapshot}${args.soloProva ? ` (${SOLO_PROVA})` : ''}`);

  const cat = JSON.parse(readFileSync(catalogoFile, 'utf8'));
  if (!Array.isArray(cat.corsi)) throw new Error('catalogo senza elenco corsi');
  const perLink = new Map(cat.corsi.map((c) => [normLink(c.link), c]));
  const idUsati = new Set(cat.corsi.map((c) => c.id));
  const statoImpronte = existsSync(statoFile) ? JSON.parse(readFileSync(statoFile, 'utf8')) : null;

  const righe = [];
  const visti = new Set();
  const nuovi = [];
  const cambiati = [];
  const aggiornamenti = new Map(); // id esistente -> campi aggiornati
  const impronte = {};

  for (const s of schede) {
    const n = normalizza(s);
    const titoloGrezzo = s.campi.titolo ?? '(senza titolo)';
    if (!n.chiave) {
      righe.push({ chiave: '—', titolo: titoloGrezzo, esito: 'scartato', motivi: [n.errori[0]], fonte: s.fonte });
      continue;
    }
    if (visti.has(n.chiave)) {
      righe.push({ chiave: n.chiave, titolo: titoloGrezzo, esito: 'scartato', motivi: ['duplicato nella stessa istantanea'], fonte: s.fonte });
      continue;
    }
    visti.add(n.chiave);
    impronte[n.chiave] = impronta(n.corso);

    const f = filtra(n, oggi);
    const esistente = perLink.get(normLink(n.corso.link));
    if (!esistente) {
      // Stesso titolo ed ente di un corso già nel catalogo ma con link diverso: possibile duplicato
      const dup = cat.corsi.find((c) => norm(c.titolo) === norm(n.corso.titolo) && norm(c.ente) === norm(n.corso.ente));
      if (dup) { f.dubbi.push(`stesso titolo ed ente di "${dup.id}" con link diverso: possibile duplicato`); }
      if (f.esito === 'accettato' && f.dubbi.length) f.esito = 'revisione';
    }

    if (esistente) {
      const diff = differenze(esistente, n.corso);
      if (diff.length) {
        cambiati.push({ id: esistente.id, chiave: n.chiave, titolo: esistente.titolo, diff });
        aggiornamenti.set(esistente.id, Object.fromEntries(diff.map((d) => [d.campo, d.dopo])));
      }
      righe.push({ chiave: n.chiave, titolo: n.corso.titolo, esito: f.esito, motivi: [...f.duri, ...f.dubbi],
        fonte: s.fonte, giaNelCatalogo: esistente.id });
      continue;
    }

    if (f.esito === 'accettato') {
      const base = slug(n.chiave) || 'corso';
      let id = base;
      for (let k = 2; idUsati.has(id); k++) id = `${base}-${k}`;
      idUsati.add(id);
      nuovi.push({ chiave: n.chiave, corso: { id, ...n.corso } });
    }
    righe.push({ chiave: n.chiave, titolo: n.corso.titolo, esito: f.esito, motivi: [...f.duri, ...f.dubbi], fonte: s.fonte });
  }

  // Proposta: catalogo attuale (con le sole date/crediti aggiornati dove cambiano) + nuovi corsi accettati
  const corsiProposti = [
    ...cat.corsi.map((c) => (aggiornamenti.has(c.id) ? { ...c, ...aggiornamenti.get(c.id) } : c)),
    ...nuovi.map((n) => n.corso),
  ];
  const proposta = { formato: 2, controllato: cat.controllato, corsi: corsiProposti };
  mkdirSync(propostaDir, { recursive: true });
  const catalogoProposto = join(propostaDir, 'catalogo.json');
  writeFileSync(catalogoProposto, JSON.stringify(proposta, null, 2) + '\n');
  writeFileSync(join(propostaDir, 'impronte.json'), JSON.stringify(impronte, null, 2) + '\n');

  // Validazione: la proposta deve passare valida.mjs
  let esitoValida = 0;
  let outValida;
  try {
    outValida = execFileSync(process.execPath, [validaFile, catalogoProposto], { cwd: RADICE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    esitoValida = e.status ?? 1;
    outValida = `${e.stdout ?? ''}${e.stderr ?? ''}`;
  }
  const validazione = { esito: esitoValida === 0 ? 'OK (exit 0)' : `ERRORE (exit ${esitoValida})`, output: outValida };

  // Copertura per professione
  const copertura = ufficiali.map((prof) => {
    const dentro = (c) => c.perTutti === true || (c.professioni ?? []).includes(prof);
    return {
      professione: prof,
      totale: corsiProposti.filter(dentro).length,
      nuovi: nuovi.filter((n) => dentro(n.corso)).length,
    };
  });

  // Link formalmente non validi (la raggiungibilità non viene controllata)
  const linkRotti = righe
    .flatMap((r) => (r.motivi ?? []).filter((m) => /link/.test(m)).map((m) => [r.chiave, r.titolo, m]));

  const altriCambiamenti = statoImpronte
    ? Object.keys(impronte).filter((k) => statoImpronte[k] && statoImpronte[k] !== impronte[k])
      .map((k) => ({ chiave: k, titolo: righe.find((r) => r.chiave === k)?.titolo ?? '' }))
    : [];

  const report = scriviReport({
    oggi,
    finta: schede.some((s) => s.finta),
    file,
    righe,
    nuovi,
    cambiati,
    altriCambiamenti,
    statoPresente: Boolean(statoImpronte),
    linkRotti,
    copertura,
    professioniUfficiali: ufficiali.length,
    validazione,
    catalogo: catalogoFile,
    proposta: propostaDir,
    corsiProposti: corsiProposti.length,
  });
  writeFileSync(join(propostaDir, 'report.md'), report);

  const conta = (e) => righe.filter((r) => r.esito === e).length;
  console.log(`Istantanee: ${file.join(', ')} (${schede.length} schede)`);
  console.log(`Nuovi: ${nuovi.length} | cambiati: ${cambiati.length} | revisione: ${conta('revisione')} | scartati: ${conta('scartato')}`);
  console.log(`Proposta: ${catalogoProposto} (${corsiProposti.length} corsi)`);
  console.log(`Report:   ${join(propostaDir, 'report.md')}`);
  console.log(`Validazione: ${validazione.esito}`);
  process.exit(esitoValida === 0 ? 0 : 1);
}

try {
  main();
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
