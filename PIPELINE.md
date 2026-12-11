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

## 8. Livelli di verifica, badge e declassamento (task 2.4)

### 8.1 I tre livelli (`livelloVerifica`)

| Livello | Cosa significa | Chi lo mette e come |
|---|---|---|
| `agenas` | La scheda viene dalla Ricerca Eventi Agenas. Nessun controllo sulla pagina del provider. | Yuri, dall'istantanea salvata a mano (modalità B). |
| `provider` | La scheda è stata controllata sulla pagina ufficiale del provider: crediti, destinatari, scadenza, gratuità, posti. | Yuri, aprendo la pagina del corso. È il livello di tutto il catalogo oggi (32 corsi). |
| `iscrivibile` | Oltre al livello `provider`: si è verificato a mano che il corso si può davvero iscrivere, gratis, sulla piattaforma (pagina di iscrizione raggiungibile, nessun pagamento richiesto, iscrizioni aperte). | Yuri, a mano, con data. Oggi nessun corso è a questo livello. |

Il livello è in ordine di forza: `agenas` < `provider` < `iscrivibile`. Non si sale di livello dalla pipeline: solo Yuri, a mano.

### 8.2 Regola del badge

- Il badge **"Verificato il <data>"** si mostra solo per i corsi con `livelloVerifica: "iscrivibile"` e `verificatoIl` entro **30 giorni** dalla data di oggi.
- **Differenza da segnalare:** l'app usa oggi **90 giorni** come soglia di recentenza. La regola scritta qui è più stretta. Decide Yuri se allineare l'app a 30 giorni o tenere 90 e cambiare questa regola. Finché non lo decide, `controlla.mjs` mostra entrambe le colonne (sezione 4 del report).
- Un corso `provider` o `agenas` non riceve mai il badge, anche con `verificatoIl` recente.

### 8.3 Declassamento (regola scritta, non automatizzata)

Il catalogo non ha un campo costo, quindi nessuno script se ne accorge: lo scopre Yuri, aprendo i link.

Quando un corso `iscrivibile` non è più verificabile come iscrivibile (per esempio la pagina chiede un pagamento, l'iscrizione è chiusa, la piattaforma è cambiata):

1. impostare `livelloVerifica` da `iscrivibile` ad `agenas`;
2. impostare `verificatoIl` alla data del controllo che ha portato alla scoperta;
3. aggiornare `controllato` del catalogo alla stessa data;
4. eseguire `node valida.mjs catalogo.json` e `node pipeline/controlla.mjs`.

**Attenzione (decisione di Yuri):** il declassamento a `agenas` non rende accettabile un corso a pagamento. Il catalogo contiene solo corsi gratuiti (filtro duro della pipeline, `pipeline/filtra.mjs`). Se la scheda dice che il corso costa, il corso **esce** dal catalogo, non viene solo declassato. Il passo 1 serve per i casi in cui non si riesce più a confermare l'iscrizione gratuita, ma la scheda non dice che si paga. Se preferisci un livello "escluso" o una regola diversa, va deciso prima di automatizzare qualcosa.

## 9. Controlli periodici: `pipeline/controlla.mjs`

Legge solo `catalogo.json`. Nessuna richiesta di rete: i link non vengono aperti. Non copia testi dei provider nel report (solo id, ente, date, crediti, link e livelli).

Uso: `node pipeline/controlla.mjs` (scrive `pipeline/controlli/report.md`, ignorato da git). Opzioni: `--catalogo FILE`, `--oggi AAAA-MM-GG`, `--out FILE`.

Esce con **1 solo per errori di dato** (link non https o con dominio non valido, date non valide, `fonteUrl` non valido). Scadenze e avvisi non fanno fallire il comando.

| Controllo | Esito | Soglia / regola |
|---|---|---|
| Link https con dominio valido | ERRORE | come `valida.mjs` |
| Link ripetuti fra corsi diversi | AVVISO | stesso link (senza https) su più corsi |
| Link presenti anche in `fonteUrl` | AVVISO | il link di un corso compare come `fonteUrl` di uno stesso (o di un altro) corso. Interpretazione nostra. |
| Corsi scaduti ancora in catalogo | AVVISO | `scadenza` prima di oggi |
| Corsi che scadono entro 30 giorni | AVVISO | `scadenza` tra oggi e oggi+30 |
| `scadenzaIscrizione` passata | AVVISO | prima di oggi |
| `verificatoIl` più vecchio di 180 giorni | AVVISO | |
| `verificatoIl` assente | AVVISO | il controllo non usa `controllato` al posto della data del corso |
| Corsi `iscrivibile`: badge | informazione | colonne per la regola a 30 giorni e per la soglia app a 90 |
| Matrice di copertura per professione | AVVISO se sotto soglia | vedi sotto |

**Link da aprire a mano:** il report elenca i link dei corsi aperti oggi. La pipeline non sa se un link è vivo: questa verifica è sempre manuale.

**Matrice di copertura.** Per ogni professione dell'elenco di `valida.mjs`: corsi aperti (già iniziati e non scaduti), di cui `iscrivibile`, quanti con scadenza oltre 60 giorni, somma dei crediti dei corsi aperti. Soglie scelte da noi, da confermare:
- minimo: **8** corsi aperti e iscrivibili;
- obiettivo: **12** corsi iscrivibili;
- minimo crediti: **50** (somma dei crediti dei corsi aperti).

"Sotto soglia" = meno di 8 iscrivibili o meno di 50 crediti. Il report scrive `SOTTO SOGLIA`, oppure `sotto obiettivo (12)` se il minimo è raggiunto ma non l'obiettivo.

**Stato al 11/12/2026:** 0 corsi `iscrivibile` su 32. Tutte le 22 professioni risultano sotto soglia. È il risultato corretto, non un errore del controllo: il catalogo è al livello `provider`.

**Scelte fatte dove le regole non erano esplicite**
- "Corso aperto" = `apertura` (se c'è) già passata e `scadenza` non passata.
- Per la somma dei crediti si contano solo i corsi aperti. Se Yuri intende "elencati" in senso largo (anche gli scaduti o non ancora aperti), va cambiato.
- Le soglie 8, 12, 50, 180 e 30 sono scelte nostre. Il file le tiene in `SOGLIE` in `pipeline/controlla.mjs`.

## 10. Revisione umana e pubblicazione

Nessun merge automatico. Nessuna pubblicazione dalla pipeline. Il processo:

1. **Yuri guarda solo le eccezioni.** Non rilegge tutto il catalogo. Le eccezioni sono: corsi nuovi, corsi cambiati (crediti, date), link da aprire, corsi sospetti (coda di revisione della pipeline), corsi in scadenza entro 30 giorni, avvisi di `controlla.mjs`.
2. **Ogni modifica passa da `valida.mjs`.** Se la validazione fallisce, non si pubblica: l'app resta sull'ultimo catalogo buono che ha già, come dice `README.md` per il formato 2. La stessa verifica gira in GitHub Actions a ogni modifica.
3. **Il branch e la PR li fa Yuri.** La pipeline produce `pipeline/proposta/` e il report. Yuri copia a mano il catalogo, aggiorna `controllato` e apre la PR.
4. **I controlli periodici** (`controlla.mjs`) si lanciano a mano, quando Yuri vuole. Il workflow `.github/workflows/catalogo.yml` li esegue solo con `workflow_dispatch`.
5. **Un corso può restare nel catalogo solo se è gratuito.** Chi scopre che costa, lo toglie (sezione 8.3).

Il formato 2 non va attivato in pubblicazione finché l'app che lo legge non è uscita (vedi `README.md`).

## 11. Semina iniziale

Obiettivo: prima il **nucleo multi-professione** (40-60 corsi, cioè corsi con `perTutti: true` o con più professioni), poi le **professioni di lancio**.

Fonti istituzionali da inserire **a mano** (nessuna fonte viene interrogata dalla pipeline):

- **EDUISS / ISS** (eduiss.it): corsi FAD dell'Istituto Superiore di Sanità.
- **FadInMed / FNOMCeO** (portale FNOMCeO e piattaforma FadInMed): corsi per medici e odontoiatri.
- **FOFI** (fadfofi.com): corsi per farmacisti, da segnalare tramite le circolari degli Ordini.

Regole della semina:
- ogni corso entra con `livelloVerifica: "provider"` (aperta la pagina del corso), oppure `agenas` se la scheda è solo quella di Agenas;
- `iscrivibile` solo dopo la verifica a mano dell'iscrizione, con `verificatoIl` alla data;
- niente corsi senza link https o senza scadenza;
- nessun testo copiato dal programma del provider: solo dati di fatto.

**Professioni di lancio: da decidere da Yuri.** Non sono definite nel repository. La matrice di `controlla.mjs` mostra per ogni professione quanti corsi aperti e iscrivibili ci sono, e può guidare la scelta.

## 12. Punti che richiedono la decisione di Yuri (task 2.4)

- Allineare la soglia del badge: 30 giorni (regola scritta) o 90 giorni (app oggi).
- Declassamento e costo: confermare che un corso a pagamento esce dal catalogo, oppure introdurre un livello "escluso".
- Soglie della matrice (8, 12, 50 crediti) e la scelta "corso aperto" per i crediti.
- Quali professioni sono "di lancio" per la semina.
- Se `fonteUrl` deve essere obbligatorio per i corsi `iscrivibile`.
- Il corso `migranti` è scaduto il 09/12/2026 ma è ancora nel catalogo: da togliere (segnalato da `valida.mjs` e `controlla.mjs`).
