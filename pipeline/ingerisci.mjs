// Legge le istantanee HTML salvate a mano in pipeline/snapshot/.
// NON fa richieste di rete: legge solo file locali. Nessun indirizzo di Agenas viene mai aperto da qui.
//
// Convenzione delle istantanee (la usa anche l'istantanea finta di prova):
//   <article class="evento" data-provider-id="..." data-evento-id="..." data-edizione="...">
//     <tag data-campo="titolo">testo</tag>        ogni campo è un elemento con data-campo
//     <a data-campo="link" href="https://...">    il link prende l'href
//   </article>
// Il campo "programma" viene letto ma non viene mai usato per il catalogo (vedi normalizza.mjs).
// Da adattare al markup reale di Agenas quando Yuri avrà una prima istantanea vera (non è ancora stato visto).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MARCATORE_FINTA = 'ISTANTANEA FINTA DI PROVA';

const ENTITA = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', agrave: 'à', egrave: 'è', igrave: 'ì',
  ograve: 'ò', ugrave: 'ù', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', euro: '€' };

export function decodifica(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, k) => {
    if (k[0] === '#') {
      const n = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITA[k.toLowerCase()] ?? m;
  });
}

const testoPulito = (h) => decodifica(h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function attributi(tag) {
  const a = {};
  for (const m of tag.matchAll(/([\w-]+)\s*=\s*"([^"]*)"/g)) a[m[1]] = decodifica(m[2]);
  return a;
}

// Legge un file e restituisce le sue schede (una per <article>)
export function leggiFile(percorso) {
  const html = readFileSync(percorso, 'utf8');
  const finta = html.includes(MARCATORE_FINTA);
  const schede = [];
  html.split(/<article\b/i).slice(1).forEach((blocco, n) => {
    const fine = blocco.search(/<\/article>/i);
    const corpo = fine >= 0 ? blocco.slice(0, fine) : blocco;
    const apertura = corpo.match(/^[^>]*>/)?.[0] ?? '';
    const at = attributi(apertura);
    const campi = {};
    for (const m of corpo.matchAll(/<([a-z0-9]+)\b([^>]*\bdata-campo="(\w+)"[^>]*)>([\s\S]*?)<\/\1>/gi)) {
      const nome = m[3];
      const attrs = attributi(m[2]);
      campi[nome] = nome === 'link' && attrs.href ? attrs.href : testoPulito(m[4]);
    }
    schede.push({
      fonte: basename(percorso), numero: n + 1, finta,
      provider: at['data-provider-id'] ?? null, evento: at['data-evento-id'] ?? null, edizione: at['data-edizione'] ?? null,
      campi,
    });
  });
  return schede;
}

// dir: cartella delle istantanee; opzioni.soloFile: leggi solo quel nome di file
export function leggiIstantanee(dir, opzioni = {}) {
  if (!existsSync(dir)) return { file: [], schede: [] };
  const file = readdirSync(dir)
    .filter((f) => extname(f).toLowerCase() === '.html')
    .filter((f) => !opzioni.soloFile || f === opzioni.soloFile)
    .sort();
  return { file, schede: file.flatMap((f) => leggiFile(join(dir, f))) };
}

// Uso diretto: node pipeline/ingerisci.mjs [cartella]  -> stampa quante schede ci sono (nessuna rete)
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dir = process.argv[2] ?? new URL('./snapshot', import.meta.url).pathname;
  const { file, schede } = leggiIstantanee(dir);
  console.log(`${file.length} file, ${schede.length} schede in ${dir}`);
  for (const s of schede) console.log(`  ${s.fonte} #${s.numero} ${s.provider}-${s.evento}-${s.edizione}: ${s.campi.titolo ?? '(senza titolo)'}${s.finta ? ' [FINTA]' : ''}`);
}
