# editor

Decisioni di progettazione sugli editor; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Due pagine

- **`editor/editor.html`**: l'editor di missioni e campagne, per chi crea contenuti. Si apre dal menù del gioco.
- **`editor/sites.html`**: lo strumento dei siti, per lo sviluppo. Non si apre né dal gioco né dall'editor delle missioni, perché i siti nuovi li aggiunge solo chi sviluppa il gioco.

Le due pagine condividono `editor/core` e `editor/ui`. L'editor delle missioni entra nel core solo da `core/editor.js` e dal caricamento dei dati ([ADR 0004](../adr/0004-core-indipendente-dalla-pagina.md)); lo strumento dei siti usa il generatore direttamente. La Mappa dell'editor mostra il sito come la minimappa della partita (`ui/shared/site-map.js`).

## File

- "Apri cartella" sceglie la cartella `data/` del progetto (deve avere `missions/`); l'editor legge e salva lì (Chrome, Edge).
- Finché non si apre la cartella, e negli altri browser, l'editor legge i file dal gioco in sola lettura: Esporta scarica il JSON della missione o di `campaigns.json`, Importa carica un JSON nella bozza (un passo da annullare), se è una missione o l'elenco delle campagne, secondo la vista aperta.
- Gli indici li aggiorna l'editor: salvare una missione nuova la mette in fondo a `missions/index.json`; cambiarne l'id rinomina il file e la cambia nell'elenco e nelle campagne; eliminarla (con conferma) la toglie dal file, dall'elenco e dalle campagne, e una campagna che resta vuota sparisce. Due missioni non possono avere lo stesso id: è un errore della missione. Le campagne in modifica restano anche quando si salva una missione; si rileggono dai file solo se non hanno modifiche.
- Le missioni si creano (una missione nuova passa già il controllo), si duplicano e si eliminano.

## Editor delle missioni

| Scheda | Contenuto |
|---|---|
| Generale | id, titolo, presentazione, pianeta (sceglierlo prende il suo primo sito), sito, limite di turni |
| Tappe | tappe con titolo, testo e obiettivi, riordinabili; obiettivi "sempre" |
| Studi | l'albero degli studi (vedi [ui.md](../ui/ui.md)): per ogni studio lo stato iniziale (dai dati, completato, disponibile, rimosso) e lo stato che ne viene, irraggiungibile se richiede uno studio rimosso; edifici e ricette rimossi |
| Eventi | eventi standard accesi o spenti; Modifica copia uno standard fra quelli della missione, che lo sostituisce; gli eventi della missione si scrivono in JSON, controllato dal core |
| Ambiente | modificatori ambientali della missione, con il valore del pianeta e del sito accanto |
| Mappa | la foto del sito dall'alto con le risorse generate in superficie e, in giallo, quelle della missione; un clic sceglie una casella e accanto c'è il suo modulo: la risorsa della missione (tipo, conosciuta fin dall'inizio) o il punto di interesse (aspetto, nome, testo, contenuto in JSON), con Togli, oppure i pulsanti per aggiungerne uno. Sotto, i posti per orbita, con quelli del pianeta accanto |
| Carico | per categoria se il giocatore la sceglie e una tabella delle voci: carico fisso, disponibile, minimo, massimo e proposta della missione, con i valori dei dati in grigio quando sono vuoti; il peso del carico proposto per categoria, calcolato dal core |

Le missioni scritte prima delle regole del Carico (con `choosableCargo`) si convertono aprendole, dall'archivio, da un file o dalla bozza non salvata (`withCargoRules`); il file cambia al primo salvataggio.

- **Obiettivi:** misure e parametri vengono dalle misure del core (`core/mission/measures/`), con i loro valori predefiniti. L'editor non ha un elenco scritto a mano.
- **Controllo:** l'editor usa lo stesso controllo del core (`validateMission`) a ogni modifica e mostra l'elenco degli errori "dove: problema"; un clic apre la scheda del campo (`tabOfError`), e le schede dicono quanti errori hanno. Una missione con errori non si salva e non si prova; si esporta, per mettere al sicuro il lavoro.
- **Prova missione:** scrive la missione nell'archivio del browser (`editor.test`) e apre in un'altra scheda `index.html?test`: il gioco la fa partire (dal Carico, se si sceglie) senza storage, nemmeno nella schermata di gioco, quindi senza salvataggi, e senza campagna, quindi senza avanzamento. Menù riporta al menù normale (`ui/shared/test-mission.js`).

## Editor delle campagne

Id, titolo, presentazione, immagine (quella di un pianeta) e l'elenco ordinato delle missioni, che si riordina trascinando; le missioni si aggiungono dall'elenco. Le missioni si sbloccano una dopo l'altra. Il controllo è quello del core (`validateCampaigns`). Il menù del gioco mostra immagine e presentazione.

## Strumento dei siti

Un sito è un seme più i parametri del generatore (vedi [sites.md](../data/sites.md)). Lo strumento non ha pennelli:

- mostra la mappa del sito dall'alto, strato per strato, con risorse e zona d'atterraggio;
- permette di cambiare seme e parametri e vedere subito il risultato, con le statistiche (terreno per tipo, risorse per tipo, regole dei siti giocabili rispettate);
- salva i parametri nel file del sito.

Se un giorno servisse un ritocco a mano, si aggiungerà al file un campo `overrides` con le poche caselle cambiate.

## Codice

- **`editor/core`:** la logica propria dell'editor, pura e testata: la bozza (`draft.js`), i file e gli indici (`library.js`, con un archivio passato da fuori), missioni nuove e scheda degli errori (`missions.js`).
- **`editor/ui`:** i costruttori di vista puri e testati (`editor-view.js`), le schede (`mission-tabs.js`), le campagne, i campi, gli archivi del browser (`files.js`: cartella o gioco in sola lettura). `editor/editor.js` tiene lo stato della pagina e ridisegna.
- Le regole del gioco restano in `core/`.
- **Annulla e ripeti:** Ctrl+Z e Ctrl+Y (anche Ctrl+Maiusc+Z), per missioni e campagne, fino a 100 passi; dentro un campo di testo valgono quelli del campo, che si applica quando lo si lascia. Un evento in JSON non valido resta nel suo campo, segnato, senza entrare nella bozza. Ogni modifica salva una copia della bozza nell'archivio del browser (`editor.draft`); riaprendo l'editor si riprende o si scarta.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Modulo | Funzione | Restituisce |
|---|---|---|
| `editor/core` | `createDraft(file)` | una bozza `{ file, past, future }` |
| `editor/core` | `applyChange(draft, { path, value })` | la nuova bozza; `undefined` toglie il campo |
| `editor/core` | `undo(draft)` / `redo(draft)` | la bozza |
| `editor/core` | `savedMission(library, mission, previous)` / `deletedMission(library, id)` / `savedCampaigns(library, campaigns)` | `{ library, writes, removes }`; `commit(storage, change)` li scrive |
| `editor/core` | `tabOfError(error)` | la scheda dove si corregge l'errore |
| `editor/ui` | `missionEditorView(draft, tab, data, { writable })` / `campaignsEditorView(draft, library, data, { writable })` | errori, schede, contenuto e cosa si può fare |
| `core/map/site-stats.js` | `siteStats(site, playableSite)` | `{ seed, terrain, resources, playable }` |
| `editor/ui` | `toScreen(x, y, size)` | la cella della griglia del sito, sdraiata come la minimappa |
| `editor/ui` | `mount` / `update` / `unmount` | come le viste del gioco |

Il controllo di missioni, campagne e dati è quello del core (`validateMission`, `validateCampaigns`, `validateData`), da `core/editor.js`.
