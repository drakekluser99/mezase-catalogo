# Catalogo dei corsi ECM gratuiti di Mezase

`catalogo.json` è l'elenco dei corsi FAD ECM gratuiti mostrato nell'app **Mezase**. L'app lo scarica all'avvio, quindi un aggiornamento qui arriva agli utenti senza pubblicare una nuova versione dell'app.

## Regole
- Ogni corso è verificato sulla pagina ufficiale dell'ente: crediti, destinatari, scadenza, gratuità, posti.
- `scadenza` è l'ultimo giorno utile (AAAA-MM-GG). L'app nasconde da sola i corsi scaduti.
- `apertura` (facoltativa) è il primo giorno di iscrizione: prima di quel giorno l'app non mostra il corso.
- `perTutti: true` per i corsi aperti a tutte le professioni sanitarie; altrimenti `professioni` con i nomi esatti usati dall'app.
- Aggiorna `controllato` alla data del controllo: l'app usa il catalogo con la data più recente.
- Non cambiare `formato` senza aggiornare l'app.

## Prima di pubblicare
```
node valida.mjs
```
La stessa verifica gira in automatico su GitHub a ogni modifica.

I dati sui corsi sono informazioni pubbliche degli enti. Verificare sempre sul sito dell'ente prima di iscriversi.
