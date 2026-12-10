# PIPELINE — Mezase catalogo

Stato: **Fase 2, task 2.1 (gate legale ed etico), con la modalità B implementata in task 2.3** (sezione 5). Documento di decisione.

## 1. Esito della verifica dal vivo

Verifica eseguita il 10/12/2026 (header `Date` della risposta robots.txt: 23:20:44 GMT). Letture totali: 2 (robots.txt e una pagina). Nessuna altra richiesta verso Agenas.

### 1.1 robots.txt

- URL aperto: `https://ape.agenas.it/robots.txt`
- Risposta: **HTTP 404 Not Found**, `Server: Microsoft-IIS/10.0`, `X-Powered-By: ASP.NET`.
- Corpo (estratto testuale della pagina di errore): `404 - File or directory not found.` / `The resource you are looking for might have been removed, had its name changed, or is temporarily unavailable.`
- Conseguenza: **non esiste un robots.txt pubblicato** su questo host. Quindi non ci sono Disallow espliciti per `/tools/eventi.aspx`. Questo **non significa permesso di scraping**: l'assenza di robots.txt non è una licenza d'uso.

### 1.2 Pagina Ricerca Eventi

- URL aperto: `https://ape.agenas.it/tools/eventi.aspx`
- Risposta: **HTTP 200**, `text/html; charset=utf-8`, circa 111 KB, nessun redirect.
- Il banner visibile dice: "Questo sito utilizza cookies tecnici di prima parte e cookie tecnici analitici di terze parti… Cookie Policy". Il link è `../cookies.aspx` (non letto).
- Nel codice HTML scaricato **non ho trovato** link a "Condizioni d'uso", "Note legali", "Termini", "Privacy" o "Riutilizzo". Ho cercato anche le parole *riutilizz*, *riuso*, *licenz*, *copyright*, *©*, *open data*, *Creative Commons*: **nessuna occorrenza** nella pagina.
- Nella pagina non ci sono indirizzi email (né `mailto:`).
- Le voci di menu includono "Informazioni" (`professionisti/formazione.aspx`) e "FAQ Professionisti" (non letti).

### 1.3 Cosa resta non verificato

- Le condizioni d'uso o le note legali di **agenas.gov.it** e di **ape.agenas.it** (le pagine linkate dal footer, non lette per rispettare il limite di due letture).
- La pagina `cookies.aspx` e la pagina `professionisti/formazione.aspx`.
- Eventuali termini di licenza dei dati nella Ricerca Eventi o in un portale open data di Agenas o del Ministero della Salute.
- Il comportamento reale del sito sotto carico, e se esistono limiti di frequenza non documentati.
- Il destinatario ufficiale della richiesta (UOC Formazione ECM): da verificare sulle pagine di contatto.

## 2. Gate legale ed etico

| Domanda | Esito | Fonte / nota |
|---|---|---|
| robots.txt vieta il percorso? | Non c'è robots.txt (404). Nessun divieto esplicito. | Verifica 1.1. Non vale come permesso. |
| Le condizioni d'uso permettono il riuso? | **Non verificato.** Nella pagina non ho trovato alcuna clausola. | Verifica 1.2. Da verificare sulle pagine legali. |
| I dati sono sotto licenza aperta? | **Non verificato.** Nessuna licenza visibile nella pagina letta. | Da verificare. |
| Il catalogo di Mezase copia contenuti protetti? | No, se si ripubblicano solo fatti (titolo, provider, crediti, date, professioni) e riassunti propri. | Scelta di progetto da mantenere. |
| Ci sono dati personali? | Potenzialmente sì: nomi di relatori o docenti nelle schede. Da escludere dall'ingestione. | Da valutare con un legale (GDPR). |
| Il quadro normativo italiano sul riuso di dati pubblici e sulle banche dati lo consente? | **Incerto / da verificare con un legale.** Non ho una fonte verificata da citare in questo documento. | Non cito norme da memoria: vanno verificate. |

**Esito del gate: INCERTO** (non negativo, ma senza un'autorizzazione esplicita). Per le regole del piano, un esito incerto porta alla modalità **B**.

## 3. Modalità scelta: **B — semi-automazione assistita**

**Decisione:** modalità **B**. Yuri esegue a mano le ricerche sulla Ricerca Eventi Agenas una volta al mese, salva le pagine (o gli export disponibili) in una cartella locale, e lo script legge solo quei file locali. Lo script **non interroga mai** `ape.agenas.it`.

**Motivazione:**

- Il gate è incerto: le condizioni d'uso non sono state trovate nella pagina letta, e l'assenza di robots.txt non autorizza lo scraping.
- La modalità A richiederebbe richieste automatiche ripetute verso un sito pubblico di un ente. Senza un permesso scritto o un riferimento alle condizioni d'uso, non è giustificabile.
- La modalità B riduce il carico sul sito a poche visite manuali al mese e mantiene un controllo umano sulle fonti.
- Se Agenas risponde con un canale ufficiale (export o open data con licenza), si può riconsiderare la modalità A (o un'importazione diretta dal canale ufficiale) con una nuova decisione documentata.

## 4. Regole permanenti di cortesia tecnica

Valgono **se e quando** si passa alla modalità A, e comunque per qualunque accesso automatico a fonti pubbliche di Agenas.

1. **User-Agent identificabile:** `EngawaLab-MezaseCatalog/1.0 (+https://engawalab.it)`.
2. **Una richiesta alla volta** (nessun parallelismo).
3. **Pausa di 2–5 secondi** tra una richiesta e l'altra (valore casuale in quell'intervallo).
4. **Cache locale** delle pagine già lette: nessuna richiesta ripetuta per la stessa pagina entro la stessa settimana.
5. **Un solo run al giorno**, notturno (fuori dall'orario di lavoro italiano).
6. **Stop immediato** su risposta **429** o **403**: nessun nuovo tentativo nella stessa esecuzione; si registra l'evento e si attende l'intervento di Yuri.
7. **Attribuzione** "Fonte: catalogo pubblico Agenas" (con link alla Ricerca Eventi), sia nell'app sia nel repository.
8. **Ripubblicazione dei soli fatti:** titolo, provider, crediti, date, professioni. Riassunti scritti da noi. Mai copiare programmi o testi dei provider. Nessun dato personale di relatori o docenti.
9. **Rispetto di un eventuale robots.txt futuro** o di un divieto nelle condizioni d'uso: se compare, la modalità A si ferma.
10. **Stop su richiesta:** se Agenas chiede di fermarsi, ci si ferma e si rimuovono le voci su indicazione.

## 5. Stato della modalità B (per riferimento)

- Cartella di input locale: `pipeline/snapshot/` (non pubblicata, esclusa in `.gitignore`). La pipeline legge solo file salvati a mano.
- Frequenza: una volta al mese, eseguita da Yuri.
- Script scritti in task 2.3: `pipeline/esegui.mjs` e moduli collegati. Passi e controlli: vedi `README.md`, sezione "Pipeline di ingestione".
- Lo script non fa richieste di rete. L'istantanea `pipeline/snapshot/esempio-finto.html` contiene dati **finti** e serve solo a provare la pipeline.
- Il formato reale delle pagine Agenas non è ancora noto in questo repository: il parser (`pipeline/ingerisci.mjs`) usa una convenzione propria, da adattare alla prima istantanea vera.

## 6. Riferimenti

- Bozza di richiesta ad Agenas (non inviata): [RICHIESTA-AGENAS.md](./RICHIESTA-AGENAS.md)
- Invio della richiesta: **spetta a Yuri**. Il destinatario va verificato sulle pagine ufficiali di Agenas.

## 7. Punti che richiedono la decisione di Yuri

- Decidere se inviare la richiesta ad Agenas, a quale indirizzo e quando.
- Verificare le condizioni d'uso e le note legali su agenas.gov.it e ape.agenas.it (non lette qui).
- Valutare con un legale il quadro normativo sul riuso di dati pubblici e sulle banche dati, e la tutela dei dati personali dei docenti.
- Confermare la modalità B per ora, o autorizzare una revisione verso la modalità A dopo la risposta di Agenas.
