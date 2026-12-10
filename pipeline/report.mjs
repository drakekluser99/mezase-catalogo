// Report in markdown per Yuri: cosa è cambiato, cosa va guardato a mano, cosa è stato scartato.
import { MARCATORE_FINTA } from './ingerisci.mjs';

const cella = (v) => String(v ?? '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const tabella = (intestazioni, righe) => {
  if (righe.length === 0) return '_Nessuna voce._\n';
  return [`| ${intestazioni.join(' | ')} |`, `|${intestazioni.map(() => '---').join('|')}|`,
    ...righe.map((r) => `| ${r.map(cella).join(' | ')} |`)].join('\n') + '\n';
};

// d: { oggi, finta, file, istantanee, righe, nuovi, cambiati, altriCambiamenti, statoPresente,
//      linkRotti, copertura, professioniUfficiali, validazione, catalogo, proposta, corsiProposti }
export function scriviReport(d) {
  const out = [];
  out.push('# Report della pipeline Mezase (modalità B, semi-automazione assistita)\n');
  if (d.finta) {
    out.push(`> **ATTENZIONE: DATI FINTI DI PROVA.** Almeno una delle istantanee lette è marcata "${MARCATORE_FINTA}". `
      + 'Questo report non contiene dati reali di Agenas e non va usato per pubblicare.\n');
  }
  const conta = (e) => d.righe.filter((r) => r.esito === e).length;
  out.push('## Riepilogo\n');
  out.push(`- Data di riferimento (Europe/Rome): ${d.oggi}`);
  out.push(`- Istantanee lette: ${d.file.length === 0 ? 'nessuna' : d.file.join(', ')}`);
  out.push(`- Schede lette: ${d.righe.length}`);
  out.push(`- Nuovi corsi proposti: ${d.nuovi.length}`);
  out.push(`- Corsi già nel catalogo, con cambiamenti nei crediti o nelle date: ${d.cambiati.length}`);
  out.push(`- In coda di revisione (sospetti): ${conta('revisione')}`);
  out.push(`- Scartati dai filtri duri: ${conta('scartato')}`);
  out.push(`- Corsi nel catalogo proposto: ${d.corsiProposti}`);
  out.push(`- Validazione della proposta (\`node valida.mjs\`): ${d.validazione.esito}\n`);

  out.push('## Nuovi corsi proposti\n');
  out.push(tabella(['id', 'titolo', 'ente', 'crediti', 'scadenza', 'modalità', 'professioni', 'link'],
    d.nuovi.map((n) => [n.corso.id, n.corso.titolo, n.corso.ente, n.corso.crediti, n.corso.scadenza, n.corso.modalita,
      n.corso.perTutti ? 'tutte' : (n.corso.professioni ?? []).join('; '), n.corso.link])));

  out.push('## Cambiati nei crediti o nelle date (corsi già nel catalogo)\n');
  out.push(tabella(['id', 'campo', 'prima', 'dopo'],
    d.cambiati.flatMap((c) => c.diff.map((x) => [c.id, x.campo, x.prima, x.dopo]))));
  out.push('Le modifiche sono già applicate nella proposta: controllale prima di copiare il catalogo.\n');

  out.push('## Altri cambiamenti (impronta diversa dall\'ultima istantanea accettata)\n');
  if (!d.statoPresente) {
    out.push('_Nessuno stato precedente (`pipeline/stato/impronte.json`): è la prima esecuzione, il confronto non è possibile._\n');
  } else {
    out.push(tabella(['chiave', 'titolo'], d.altriCambiamenti.map((r) => [r.chiave, r.titolo])));
  }

  out.push('## Link\n');
  out.push('Controllo fatto dalla pipeline: solo che il link sia https con un dominio valido. '
    + '**La pipeline non apre i link**: la raggiungibilità va verificata a mano.\n');
  out.push('### Link formalmente non validi\n');
  out.push(tabella(['chiave', 'titolo', 'problema'], d.linkRotti));
  out.push('### Link da aprire a mano (corsi nuovi)\n');
  out.push(tabella(['id', 'link'], d.nuovi.map((n) => [n.corso.id, n.corso.link])));

  out.push('## Coda di revisione (sospetti: non entrano nella proposta)\n');
  out.push(tabella(['chiave', 'titolo', 'motivi'],
    d.righe.filter((r) => r.esito === 'revisione').map((r) => [r.chiave, r.titolo, r.motivi.join('; ')])));

  out.push('## Scartati dai filtri duri\n');
  out.push(tabella(['chiave', 'titolo', 'motivi'],
    d.righe.filter((r) => r.esito === 'scartato').map((r) => [r.chiave, r.titolo, r.motivi.join('; ')])));

  out.push('## Matrice di copertura per professione\n');
  out.push('Conta i corsi del catalogo proposto che una professione può seguire (quelli per tutte le professioni contano per ognuna).\n');
  out.push(tabella(['professione', 'corsi nel catalogo proposto', 'di cui nuovi', 'nota'],
    d.copertura.map((c) => [c.professione, c.totale, c.nuovi, c.totale === 0 ? '⚠ nessun corso' : '—'])));

  out.push('## Riferimenti\n');
  out.push(`- Catalogo letto: \`${d.catalogo}\``);
  out.push(`- Proposta scritta in: \`${d.proposta}\` (non committare, non pubblicare prima del controllo)`);
  out.push(`- Professioni: elenco di \`valida.mjs\` (${d.professioniUfficiali} voci)\n`);
  out.push('## Esito della validazione\n');
  out.push('```\n' + d.validazione.output.trim() + '\n```\n');
  return out.join('\n');
}
