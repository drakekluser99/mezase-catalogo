// Filtri sulle schede normalizzate.
// Esiti: "scartato" (filtro duro: non entra mai nella proposta),
//        "revisione" (filtro sospetto: va guardato a mano, non entra nella proposta),
//        "accettato" (entra nella proposta).
import { norm } from './normalizza.mjs';

// Parole che fanno finire la scheda in revisione (riconosciute senza accenti, con confine di parola)
export const PAROLE_SOSPETTE = [
  [/\bsupervision/, 'supervisione'],
  [/gruppo di reparto/, 'gruppo di reparto'],
  [/operatori del/, 'operatori del'],
  [/guid[ae] di tirocinio/, 'guide di tirocinio'],
  [/\bdipendent/, 'dipendenti'],
  [/\briservat/, 'riservato'],
  [/\bsoci\b/, 'soci'],
  [/\bselezion/, 'selezione'],
  [/\binterno\b/, 'interno'],
  [/\bmaster\b/, 'master'],
];
export const SOGLIA_POSTI = 50;
// Crediti per ora di corso: fuori da questo intervallo la scheda va controllata (soglie scelte da noi, da rivedere)
export const CREDITI_PER_ORA = { min: 0.2, max: 2 };

export function addGiorni(data, n) {
  const d = new Date(data + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// oggi: AAAA-MM-GG. Ritorna { esito, duri, dubbi }
export function filtra(n, oggi) {
  const duri = [];
  const dubbi = [];
  const { corso: c, interni: i } = n;
  const limite = addGiorni(oggi, 7);

  // Filtri duri
  if (i.modalitaGrezza === 'presenza' || i.modalitaGrezza === 'blended') duri.push(`non FAD (${i.modalitaGrezza})`);
  if (i.costo !== null && i.costo > 0) duri.push(`costo ${i.costo} € (il catalogo contiene solo corsi gratuiti)`);
  if (i.accesso === 'chiuso') duri.push('provenienza aziendale o riservata');
  if (c.modalita === 'fad-asincrona' && c.scadenza < limite) duri.push(`asincrona finita prima del ${limite}`);
  if (c.modalita === 'fad-sincrona') {
    if (i.dataInizio && i.dataInizio < limite) duri.push(`sincrona iniziata prima del ${limite} (inizio ${i.dataInizio})`);
    else if (!i.dataInizio) dubbi.push('sincrona senza data di inizio');
  }

  // Filtri sospetti (coda di revisione)
  if (!c.modalita && i.modalitaGrezza !== 'presenza' && i.modalitaGrezza !== 'blended') {
    dubbi.push(`modalità non chiara (${i.modalitaGrezza ?? 'assente'}): asincrona o sincrona?`);
  }
  if (i.costo === null) dubbi.push('costo non indicato');
  if (i.accesso === null || i.accesso === 'sconosciuto') dubbi.push('provenienza non indicata o non chiara');
  for (const e of n.errori) dubbi.push(e);
  const testo = norm(i.testoSospetto);
  for (const [re, nome] of PAROLE_SOSPETTE) if (re.test(testo)) dubbi.push(`parola sospetta: "${nome}"`);
  if (i.posti !== null && i.posti < SOGLIA_POSTI) dubbi.push(`posti: ${i.posti} (sotto ${SOGLIA_POSTI})`);
  if (c.durataOre) {
    const r = c.crediti / c.durataOre;
    if (r > CREDITI_PER_ORA.max || r < CREDITI_PER_ORA.min) dubbi.push(`crediti/ore anomali: ${c.crediti} crediti per ${c.durataOre} ore`);
  }

  const esito = duri.length ? 'scartato' : dubbi.length ? 'revisione' : 'accettato';
  return { esito, duri, dubbi };
}
