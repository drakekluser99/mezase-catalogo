# Catalogo dei corsi ECM gratuiti di Mezase

`catalogo.json` è l'elenco dei corsi FAD ECM gratuiti mostrato nell'app **Mezase**. L'app lo scarica all'avvio, quindi un aggiornamento qui arriva agli utenti senza pubblicare una nuova versione dell'app.

## Struttura del file

Il file ha `formato`, `controllato` (data dell'ultimo controllo, AAAA-MM-GG) e `corsi`.

**Formato 1** (quello che l'app legge oggi): campi `id`, `titolo`, `ente`, `crediti`, `scadenza`, `apertura` (facoltativo), `destinatari`, `perTutti`, `professioni` (se `perTutti` è false), `link`.

**Formato 2** (transizione): gli stessi campi più questi, tutti facoltativi:

| Campo | Valori |
|---|---|
| `modalita` | `fad-asincrona`, `fad-sincrona`, `blended` |
| `providerId`, `eventoId` | codici del provider e dell'evento (lettere, cifre, `-`, `.`, `_`) |
| `scadenzaIscrizione` | AAAA-MM-GG; non dopo `scadenza`, non prima di `apertura` |
| `durataOre` | numero maggiore di zero |
| `requisiti` | testo, max 500 caratteri |
| `postiLimitati` | `true` o `false` |
| `livelloVerifica` | `agenas`, `provider`, `iscrivibile` |
| `verificatoIl` | AAAA-MM-GG, non nel futuro |
| `argomenti` | elenco di 1-20 testi |
| `fonteUrl` | link `https://` |
| `riassunto` | testo di 1-2 righe, max 300 caratteri |

`livelloVerifica`: `agenas` = scheda presa dalla Ricerca Eventi Agenas; `provider` = controllata sulla pagina del provider; `iscrivibile` = solo verificato che si può iscrivere.

Nel formato 2 il file `catalogo.json` del repository è già convertito: ogni corso ha `livelloVerifica: "provider"`, e `modalita: "fad-asincrona"` dove il link è una pagina di corso su una piattaforma FAD (eduiss, accmed, fadfofi, fadpsy, Fondazione Infermieri). Per gli altri corsi `modalita` manca: va confermata sulla scheda del corso.

**Attenzione:** le app già installate leggono solo il formato 1. Con il formato 2 scartano il catalogo nuovo e restano su quello che hanno. Non cambiare `formato` in pubblicazione senza che l'app che accetta il formato 2 sia uscita.

## Regole
- Ogni corso è verificato sulla pagina ufficiale dell'ente: crediti, destinatari, scadenza, gratuità, posti.
- `scadenza` è l'ultimo giorno utile (AAAA-MM-GG). L'app nasconde da sola i corsi scaduti.
- `apertura` (facoltativa) è il primo giorno di iscrizione: prima di quel giorno l'app non mostra il corso.
- `perTutti: true` per i corsi aperti a tutte le professioni sanitarie; altrimenti `professioni` con i nomi esatti usati dall'app (elenco in `valida.mjs`).
- Aggiorna `controllato` alla data del controllo: l'app usa il catalogo con la data più recente.

## Prima di pubblicare
```
node valida.mjs catalogo.json
```
`valida.mjs` accetta il formato 1 e il formato 2 (campi nuovi solo nel 2). La stessa verifica gira su GitHub a ogni modifica.

I dati sui corsi sono informazioni pubbliche degli enti. Verificare sempre sul sito dell'ente prima di iscriversi.

## Pipeline di ingestione (modalità B, semi-automazione assistita)

La pipeline non interroga mai `ape.agenas.it`. Legge solo i file HTML salvati a mano da Yuri in `pipeline/snapshot/`, e scrive una **proposta**. Non fa commit, push o PR. Motivo e gate legale: `PIPELINE.md`.

File in `pipeline/`:
- `ingerisci.mjs`: legge le istantanee locali.
- `normalizza.mjs`: chiave `providerId-eventoId-edizione`, campi del formato 2, professioni sui nomi del catalogo, riassunto costruito solo dai dati di fatto (il programma del provider non viene letto), impronta del contenuto.
- `filtra.mjs`: filtri duri (scartati) e filtri sospetti (coda di revisione).
- `report.mjs`: report markdown.
- `esegui.mjs`: lancia tutto.
- `snapshot/esempio-finto.html`: istantanea **finta** per provare la pipeline. Non contiene corsi reali.

Passi di Yuri:
1. Salvare le pagine della Ricerca Eventi in `pipeline/snapshot/` (una volta al mese, a mano). Il formato delle istantanee è descritto in `pipeline/ingerisci.mjs`.
2. Eseguire `node pipeline/esegui.mjs`.
3. Leggere `pipeline/proposta/report.md`: nuovi corsi, cambiamenti di crediti e date, link da aprire a mano, coda di revisione, scartati.
4. Copiare `pipeline/proposta/catalogo.json` su `catalogo.json`, correggere a mano quello che il report segnala, aggiornare `controllato`.
5. Eseguire `node valida.mjs catalogo.json`.
6. Creare il branch, fare la PR e il merge: li fa Yuri.
7. Facoltativo: copiare `pipeline/proposta/impronte.json` in `pipeline/stato/impronte.json` dopo aver accettato la proposta, così il run successivo segnala i cambiamenti di contenuto.

Cosa la pipeline **non** fa: non apre i link (il report dice quali aprire a mano), non verifica le condizioni d'uso, non decide sui casi in coda.

`.gitignore` esclude le istantanee reali (`pipeline/snapshot/*`, tranne quella finta), le proposte (`pipeline/proposta*/`) e lo stato.

Provare la pipeline sulla sola istantanea finta: `node pipeline/esegui.mjs --solo-prova` (scrive in `pipeline/proposta-prova/`).

Il workflow `.github/workflows/catalogo.yml` si avvia **solo a mano** (`workflow_dispatch`): esegue la prova sull'istantanea finta e la validazione. Non è schedulato perché in modalità B non c'è niente da scaricare: le istantanee restano sul computer di Yuri e non arrivano mai su GitHub.
