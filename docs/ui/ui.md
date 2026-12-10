# ui

Decisioni di progettazione sull'interfaccia del gioco; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Cartelle

| Cartella | Contenuto |
|---|---|
| `ui/app.js` | ingresso: caricamento, passaggio fra schermate |
| `ui/start/` | menù iniziale, missioni, campagne, partita libera |
| `ui/cargo/` | il Carico iniziale (lo usa anche l'editor) |
| `ui/game/` | la schermata di gioco: tiene la Partita e collega le viste; la barra degli strumenti |
| `ui/isometric/` | la mappa (sito e mappa orbitale), la minimappa |
| `ui/reports/` | report, pannello degli studi, pannello della produzione |
| `ui/shared/` | dialoghi, Barra della colonia, avvisi, testi, immagini, suoni, albero degli studi |

## Viste

- DOM puro, niente jQuery né framework.
- Ogni vista è un modulo: `mount(element, context)` → `{ update(view), unmount() }`. L'HTML di un pannello lo crea la sua vista; `index.html` resta quasi vuoto.
- Un solo flusso:
  1. l'utente agisce;
  2. `ui/game` chiama un comando della Partita (o `advanceTurn()`);
  3. riceve stato, previsione e resoconto;
  4. calcola la **vista della partita** (`gameView`), cioè i dati pronti da mostrare;
  5. la passa a `update` di tutte le viste.
- Le viste non parlano fra loro e non chiamano il core: mandano a `ui/game` solo intenzioni ("piazza X qui", "sposta questo studio in cima"), con `context.send(intent)`.

## Mappa isometrica

Un canvas, in tre parti:

- **coordinate**: casella ↔ pixel, telecamera, zoom. Matematica pura, testata.
- **disegno** (`map-drawing.js`): riceve la vista e la telecamera e disegna, senza decidere niente. Anche le immagini del terreno arrivano pronte nella vista.
- **input** (`map-view.js`): trasforma clic e trascinamenti in intenzioni (seleziona casella, piazza, cambia strato).

La stessa mappa disegna il sito e la mappa orbitale. Il sito ha i bordi verdi di OutpostTLH lungo i due lati inferiori (`map.borders`: `tileBorder_left.gif` sulle caselle x = -1, `tileBorder_right.gif` su y = size.y), in tutti gli strati; la mappa orbitale no. Lo zoom arriva al massimo alle dimensioni reali delle immagini (`maxZoom`).

## Testi

- `getText(id, values)`: una sola funzione. Legge i modelli in `data/texts/it/*.json` e riempie i segnaposto con `values`, per esempio `"Mancano {amount} {material}"`. I nomi dei segnaposto sono in inglese, come il codice che li riempie.
- Quando un dato è un id del gioco (materiale, edificio, studio), al suo posto va il nome tradotto.
- I fatti del core (motivi dei comandi, voci del resoconto) hanno come id il loro tipo, quindi passano dalla stessa funzione.
- Un test controlla che ogni tipo di fatto e ogni id dei dati abbiano un testo.

## Immagini

- L'elenco si ricava dai dati (parti degli edifici, risorse, pianeti) più un piccolo elenco fisso per l'interfaccia. Non c'è più un elenco scritto a mano.
- Un test controlla che ogni file citato esista.

## Aspetto

Restano la disposizione e la grafica di OutpostTLH:

- mappa e minimappa;
- Barra della colonia e riquadro degli obiettivi;
- pannello dell'edificio;
- barra degli strumenti.

Si rifanno i pannelli delle code e i report.

La minimappa, e ogni vista del sito dall'alto (anche negli editor), mostra il sito sdraiato come in OutpostTLH. La y del sito corre in orizzontale e la x cresce verso l'alto: la casella (x, y) va nella colonna y e nella riga `size.x − 1 − x`. Così un sito 150×300 appare largo 300 e alto 150, come la sua foto.

### Pannello degli studi

- **In basso: l'albero degli studi**, calcolato da `studies.json` con una funzione pura (colonne per profondità dei requisiti, niente posizioni nei dati). Ogni studio è collegato ai suoi requisiti da una linea senza frecce. Ogni riquadro ha a sinistra l'illustrazione dello studio, alta quanto il riquadro (una provetta SVG se non ne ha), e accanto al nome le miniature degli edifici che sblocca. Doppio clic: mette lo studio in coda o lo toglie.
- **Studi che non possono avanzare**: uno studio disponibile o in coda a cui manca un laboratorio (un'unità del costo che nessun laboratorio completato produce; uno fermo o a riposo conta) ha il contorno rosso, nell'albero e nella coda, e il suggerimento dice che cosa manca (`missing` della Partita).
- **Comprimere**: uno studio con altri studi dopo di sé ha un pulsante −/+ che nasconde quelli che dipendono solo da studi compressi o nascosti (`collapseStudies` in `ui/shared/study-tree.js`); l'albero si ridispone senza di loro. Il pulsante diventa "+ (!)", giallo, se fra i nascosti c'è uno studio disponibile. Gli studi compressi stanno nel puntatore (`collapsedStudies`), non nel salvataggio.
- Nel gioco si vedono solo gli studi completati, in coda e disponibili. Completato uno studio, compaiono i successivi diventati disponibili, collegati a lui. Uno studio bloccato (requisiti mancanti) non si vede; uno rimosso non si vede mai.
- **Al centro: la coda**, che si riordina trascinando le righe. Ogni riga mostra l'illustrazione, il nome, la barra di avanzamento larga quanto la riga e i turni stimati dalla previsione.
- **A destra: le informazioni dello studio selezionato**: illustrazione (se lo studio ne ha una), testo, costo per punto, punti, turni stimati e cosa sblocca; i requisiti solo per uno studio bloccato (per gli altri sono già fatti), e si cliccano per passare a loro. Gli edifici sbloccati hanno l'immagine grande (64 px) con il nome centrato sotto.
- **A sinistra: il riepilogo dei laboratori.** Per ogni tipo di unità di ricerca una barra delle unità usate su quelle prodotte nel turno; sotto, per tipo di laboratorio, l'immagine, il nome e quanti sono attivi, fermi o a riposo (`facilitiesBox` di `ui/reports/page-parts.js`).
- L'albero sta in `ui/shared/` (`studyTree(studies, visible)`: colonne per profondità, poi colonne e righe vuote compattate; ogni studio sta sotto il suo primo requisito visibile: gli studi senza figli prendono una riga ciascuno e ogni padre sta a metà altezza fra il primo e l'ultimo dei suoi figli), perché lo usa anche l'editor (vedi sotto). Il pannello è `ui/reports/studies-page.js`, la sua vista `studies` di `buildGameView`.

### Pannello della produzione

- **A sinistra: una sola lista ordinabile** con tutti gli elementi producibili, cioè le ricette sbloccate. L'ordine della lista è l'ordine della coda; si cambia trascinando le righe. Ogni riga mostra immagine, nome, quantità posseduta, barra di avanzamento e quantità in coda, con i tasti + e −. Un elemento a 0 in coda resta nella lista, fermo.
- **A destra: le informazioni dell'elemento selezionato**, come per gli studi.
- **Sopra le informazioni: il riepilogo delle industrie**, come quello dei laboratori: una barra per tipo di unità (standard, chimica, scalo) e le industrie per tipo di edificio.
- I tasti − e + cambiano la quantità di uno, di dieci con Maiusc, senza scendere sotto zero. Una riga a 0 è sbiadita; una riga con il pezzo finito che non trova posto è bordata di rosso e dice quale spazio manca; una ricetta che non si può fare (un'unità che nessuna industria completata produce, o un materiale che in magazzino non basta per un punto) è bordata di rosso, con ciò che manca nel suggerimento. La barra di avanzamento è larga quanto la riga. Le ricette senza illustrazione lasciano il posto vuoto.
- Il pannello è `ui/reports/production-page.js`, la sua vista `production` di `buildGameView`; il trascinamento delle righe è `sortable` di `ui/shared/dom.js`, lo stesso della coda di ricerca. Intestazione, turni stimati, quantità e riepilogo di laboratori e industrie sono comuni alle pagine, in `ui/reports/page-parts.js`.

### Report

Una sola pagina con una sezione per argomento, una sotto l'altra. Ogni sezione è una fascia ad altezza fissa con immagine, nome, breve descrizione e il riepilogo; si espande in verticale per mostrare tutti i dettagli. L'informazione più importante, i totali, si legge senza espandere né scorrere.

- Il riepilogo usa indicatori grafici con i valori scritti. Esempio per l'energia: una barra dove la produzione è grigio chiaro e la differenza col consumo è verde (avanzo) o rossa (mancanza), in percentuale; accanto, le riserve.
- Ogni edificio citato si clicca: la mappa si centra su di lui, cambiando strato se serve, e si apre il suo pannello.
- Le sezioni sono in [reports.md](reports.md).

## Menù iniziale

- Voci:
  - **Continua**, che riprende il salvataggio automatico e c'è solo se esiste;
  - Partita libera, Missioni, Campagne, Tutorial;
  - Carica;
  - Editor, che apre `editor/editor.html`;
  - il pulsante della musica.
- `ui/start/menu.js`; le schermate si scambiano in `ui/app.js`, una alla volta (`mount` e `unmount`). All'avvio si apre il menù; Torna al menù e Menù della fine partita ci tornano senza ricaricare la pagina.
- Le missioni offerte sono in `data/missions/index.json`, le campagne in `data/campaigns.json`. Le viste delle schermate d'inizio sono funzioni pure in `ui/start/start-views.js`.
- **Missioni:** schede con l'immagine del pianeta, titolo, luogo, numero di tappe, limite di turni e presentazione. Avvia porta al Carico se la missione lascia sceglierlo, altrimenti la partita parte subito.
- **Campagne:** elenco con l'avanzamento salvato. Le missioni si sbloccano una dopo l'altra; quelle chiuse si vedono con il lucchetto, quelle vinte con il segno di spunta. Una missione avviata da una campagna porta con sé l'id della campagna. `ui/start/missions.js`, per Missioni e Campagne.
- **Tutorial:** una missione come le altre (`tutorial`).

### Partita libera

Una procedura in tre passi, con Indietro sempre possibile e il riepilogo delle scelte a lato:

1. **Pianeta e sito**: con un pulsante "a caso"; ogni pianeta ha il nome e sotto, più piccolo, il tipo, poi i modificatori ambientali, ciascuno con una piccola barra. Per il sito c'è la foto e, scelto il sito, il riepilogo generato dal seme: il terreno della superficie in percentuale, una riga rientrata per tipo, e quante vene di metallo ci sono in superficie.
2. **Obiettivi ed eventi imprevisti**: uno o più dei 4 obiettivi finali; un solo interruttore che accende o spegne tutti gli eventi standard.
3. **Carico**.

- Il giocatore non cambia i modificatori ambientali né gli studi, e non c'è limite di turni.
- Le scelte diventano una missione nel core, con `freeGameMission(data, choices)`, una funzione pura in `core/mission`.
- `ui/start/free-game.js`; il riepilogo viene dall'anteprima del sito (`sitePreview`), che si genera solo per il sito scelto (`summaryOf` di `ui/start/start-views.js`). Dal Carico, Indietro torna agli obiettivi con le scelte fatte.
- Il passo degli obiettivi permette anche nessun obiettivo: la partita non si vince mai.

### Carico

- `ui/cargo` è condiviso con l'editor.
- Una fascia per categoria con la barra del peso usato sul massimo; per ogni voce quantità e tasti + e − (la miniatura arriverà con le immagini dei materiali). Le categorie che la missione non lascia scegliere si vedono ma non si cambiano; Parti è spento finché il carico non va bene, con il motivo sotto. `ui/cargo/cargo-screen.js`.
- Nell'editor la stessa vista imposta per ogni voce disponibilità, minimo, massimo e quantità predefinita, e per ogni categoria se il giocatore può sceglierla.
- I conti del peso li fa il core: `cargoWeights`, `canStepCargo`, `checkCargo`.

### Salvataggi

- La finestra si apre dal menù e in partita: dal pulsante Salvataggi a destra della barra degli strumenti o con F4 (F5 ricarica il browser); Esc la chiude. `ui/shared/saves-window.js`, vista `saves` (`savesOpen` del puntatore).
- **Contenuto:** il salvataggio automatico, che si può solo caricare, e i 5 slot numerati, ciascuno con pianeta e sito, turno, data e ora, oppure "Vuoto".
- **Azioni:** Salva qui, Carica, Elimina, Salva su file, Carica da file. In partita anche Ricomincia la partita e Torna al menù. A partita persa non si salva. Dal menù (Carica) si carica ed elimina soltanto (`inGame` falso). Le azioni di caricamento comuni stanno in `ui/shared/saves-actions.js`; menù e partita le condividono.
- **Conferme ed errori:** in un riquadro in sovrimpressione sopra tutto (`ui/shared/dialog.js`, vista `dialog`), che Esc chiude. Chiedono conferma sovrascrivere uno slot pieno, caricare (anche da file), eliminare, ricominciare e tornare al menù; uno slot vuoto si scrive subito. Un caricamento fallito mostra il motivo dato dal core (dati mancanti, versione troppo nuova).
- Una partita caricata prende il posto di quella in corso, con il puntatore da capo; la finestra della sua tappa non si riapre.
- Il salvataggio automatico si riprende con Continua del menù. Il salvataggio su file scarica `outpost-<missione>-turno-<n>.json`.

### Fine della partita

- **Vittoria:** finestra con il resoconto finale e tre scelte: Continua a giocare (`continueAfterVictory`), Prossima missione (solo nelle campagne, se ce n'è un'altra), Menù.
- **Sconfitta:** finestra con il motivo e due scelte: Ricomincia la partita e Menù. Il salvataggio automatico l'ha già cancellato il core.

## Schermata di gioco

Disposizione di OutpostTLH:

- la mappa occupa tutta la finestra;
- in alto c'è la Barra della colonia, fino alla minimappa;
- in alto a destra la minimappa, con sotto il riquadro degli obiettivi;
- in basso a sinistra il pannello dell'edificio;
- in fondo la barra degli strumenti, con sopra il selettore degli edifici che si apre a scomparsa.

### Barra degli strumenti

- **A sinistra:** Ruspa (R), Scavatrice (S), RoboMiner (M), Esploratore (X), ciascuno con il numero dei robot liberi; un solo pulsante Condotto (la forma la decidono i vicini); Condotto verticale; Edifici. La Scavatrice lavora solo sotto, l'Esploratore solo in superficie. La Ruspa su un edificio lo demolisce.
- **A destra:** Fine turno (Invio), con le immagini `button_time*` normale, spenta e premuta: è spento mentre c'è una finestra aperta (la tappa o la fine della partita, i Salvataggi, una domanda), le stesse finestre che fermano la tastiera (`view.canEndTurn`); Studi, Produzione, Report; Aiuto, Salvataggi (`button_save.gif`), Musica (`button_music.gif`, `button_music_off.gif` con la musica ferma o senza brani). Il nome e il tasto di ogni pulsante stanno nel suggerimento.
- Il pulsante Cura non c'è più: curano le Strutture Mediche accese.

### Strati e mappa orbitale

- A destra della mappa ci sono i tasti Su e Giù (PageUp, PageDown). Sotto la minimappa, a sinistra, ci sono i pulsanti con icona di Orbita (un pianeta con l'anello), Superficie (un trattino), Sottosuolo (una freccia giù) e Profondità (due frecce giù), in quest'ordine, con il nome e il tasto (1-4) nel suggerimento; le icone sono SVG a un colore in `ui/isometric/layer-bar.js`. Si cambia strato anche cliccando un condotto verticale, quando non c'è niente da piazzare in quello strato: dalla parte di sopra si scende, da quella di sotto si sale. Cambiando strato la telecamera resta dov'è e lo strumento scelto pure.
- **Minimappa** (`ui/isometric/minimap.js`), in alto a destra, in un riquadro di 220 × 110 pixel: come in OutpostTLH, la foto del sito vista dall'alto (`ui/shared/site-map.js`), con sopra i segnalatori delle risorse visibili dello strato, uno per tipo con forma e colore propri (cerchio il metallo, rombo i minerali, triangolo il radioattivo, quadrato le fumarole, croce i nidi, stella i punti di interesse), e le caselle degli edifici dello strato come punti azzurri (`view.minimap`: `{ size, background, planet?, markers, buildings }`; la forma di un segnalatore è il `marker` della risorsa in `data/resources.json`). Sulla mappa orbitale, quadrata e al centro del riquadro, il pianeta sullo spazio nero (`planet`), i posti liberi come segnalatori e i satelliti come punti. Il rombo verde è la parte che la mappa isometrica mostra; un clic porta lì la vista.
- Per l'interfaccia la mappa orbitale è uno strato, `orbit`, sopra la superficie (`ui/shared/layers.js`: `LAYER_BUTTONS`, `stepLayer`, `canView`; dove si piazza un oggetto lo dice `placementLayer` del core). La vista `orbit` `{ open }` dice se si può guardare.
- La mappa orbitale ha il terreno stellato (`terrain_orbit.png`), il pianeta al centro con l'immagine del suo tipo, come una semisfera appoggiata sul piano (l'immagine resta rotonda; sotto il centro la taglia l'impronta ellittica delle sue caselle, senza schiacciarla), i posti liberi con le immagini `slot_*`, i satelliti e, aperto lo Scalo orbitale, i suoi posti e i componenti della navicella. Il selettore mostra i satelliti, e i componenti con lo Scalo aperto; l'anteprima di un lancio è la casella e l'immagine dell'oggetto. Il pannello di un componente ne dice il nome (`kind: "component"`). Sito e mappa orbitale hanno ciascuno la sua telecamera: la prima volta l'orbita è centrata sul pianeta.
- Nel sottosuolo e in profondità le caselle nascoste sono nere e si vedono le risorse delle caselle rivelate. In superficie si vedono i giacimenti rilevati dai satelliti. Di un edificio su più strati si vede la parte dello strato.
- Gli strumenti lavorano nello strato che si guarda: il Condotto piazza il condotto di quello strato, il Condotto verticale quello che scende dallo strato (in profondità è spento), la Ruspa spiana lì.
- Su dalla superficie porta alla mappa orbitale; Giù dalla mappa orbitale torna alla superficie.
- La mappa orbitale si apre con il primo Silos di Lancio completato. Prima il pulsante Orbita è spento e Su dalla superficie non fa niente.

### Selettore degli edifici

- Ha le schede per categoria (`category` dei dati) e mostra gli edifici sbloccati dello strato o della mappa che si sta guardando. Si apre con il pulsante Edifici della barra (tasto E), sopra la barra; scegliere un edificio lo chiude. Prima dell'atterraggio gli edifici si vedono già, grigi col motivo `notLanded`.
- Ogni miniatura mostra costo e limite. Se ora non si può piazzare è grigia, con il motivo nel suggerimento. Per ora la miniatura è l'immagine dell'edificio, con nome e motivo nel suggerimento; costo e limite arrivano con materiali e scorte.
- Gli edifici della mappa orbitale restano fuori finché non c'è la mappa orbitale.

### Piazzamento

- Sopra la mappa si vede l'anteprima di tutte le parti: verde dove si può, rossa dove no, con il motivo dato da `canPlace`. Un clic piazza; Esc o il tasto destro annullano.
- Gli edifici escono dalla modalità dopo un piazzamento. Condotti e robot restano in modalità finché non si annulla.
- I condotti si tracciano trascinando, in linea retta lungo l'asse dove il trascinamento è più lungo; al rilascio si piazzano le caselle verdi. In modalità Condotto il tasto sinistro traccia e la mappa si scorre col tasto centrale, che la scorre sempre.
- Gli edifici scollegati hanno sopra un segnale rosso.

### Pannello dell'edificio

- Immagine e nome. Anche una casella ha l'immagine: la risorsa o il punto di interesse com'è sulla mappa, altrimenti il terreno con la sua spianatura; una casella nascosta no. Un clic sull'immagine centra la mappa sulla casella (`view.selected`, con lo strato).
- Stato: cantiere con avanzamento, attivo, fermo con tutti i motivi, a riposo o spento.
- Rendimento %, integrità, produzione e consumo del turno rispetto ai valori pieni.
- Controlli, in cima al pannello, a icona con il nome nel suggerimento: Demolisci (l'icona della Ruspa), uno spazio, la precedenza (Alta `button_up.gif`, Normale un trattino SVG, Bassa `button_down.gif`) e l'interruttore (una Z SVG, premuta quando è spento). Per Centro Criogenico, Impianto di clonazione e Asilo l'interruttore è quello di colonia del loro tipo di arrivo, e vale per tutti gli edifici di quel tipo. Demolisci non c'è per gli indistruttibili; è spento, con il motivo nel suggerimento, se non ci sono Ruspe libere o è già in demolizione.
- Se serve: avanzamento dell'arrivo, vita residua del satellite, capacità. Sulla mappa orbitale il pannello mostra il satellite con la vita residua (`kind: "satellite"`) o il posto libero (`kind: "space"`).
- Le Macerie (`kind: "debris"`): l'immagine del loro strato (`ruin_surface.gif`, `ruin_underground.gif`, `ruin_deep.gif`, le stesse sulla mappa), di quale edificio erano e il pulsante Demolisci.
- Su una casella senza edificio mostra la casella: morfologia, spianatura, risorsa (giacimento conosciuto, punto di interesse esplorato o no).
- Si apre con un clic sulla mappa quando non c'è niente da piazzare. Per ora mostra immagine, nome, stato (cantiere, attivo, fermo, a riposo, spento, scollegato) con i motivi, avanzamento del cantiere, rendimento, produzione e consumo del turno previsto sui valori pieni, integrità, i pulsanti della precedenza e l'interruttore (non per i cantieri); di una casella la morfologia, i turni di Ruspa e la risorsa visibile sulla mappa, di una casella nascosta solo che lo è.

### Barra della colonia e obiettivi

- A colonne come in OutpostTLH (`ui/shared/colony-bar.js`): per ogni valore un'icona SVG a un colore e sotto il valore, nel colore del suo livello; il nome e il dettaglio stanno nel suggerimento. In gruppi: turno; coloni, lavoratori attivi, cloni, malati; robot; sussistenza, Qualità dell'aria, benessere, felicità; cibo (le scorte); energia (il margine del turno previsto, rosso se la produzione non basta; `colony.energy`); riparazioni (la copertura della manutenzione). Prima dell'atterraggio c'è solo il turno.
- Soglie: il cibo è rosso se le scorte durano meno di `rules.warnings.foodTurns` turni; sussistenza e Qualità dell'aria sono rosse sotto il pieno. L'andamento confronta il turno previsto con adesso.
- Ogni valore ha la freccia dell'andamento, il colore delle soglie e il dettaglio nel suggerimento. Un clic apre il Report sulla sezione collegata, già espansa.

### Riquadro degli obiettivi

- `ui/game/objectives-box.js`, vista `objectives`: la tappa, gli obiettivi con i requisiti e i turni rimasti; non c'è se la missione non ha niente da mostrare o la colonia prosegue dopo la vittoria. Sta sotto la minimappa e i pulsanti degli strati.
- Un clic apre il Report sulla sezione Obiettivi, già espansa (`reportSection` del puntatore).
- Le frasi di obiettivi, requisiti, tappa e turni rimasti sono in `ui/reports/objective-text.js`, un testo per misura; riquadro e Report le condividono. Quali requisiti sono fatti lo dice la Partita (`progress`), non la vista.
- Per ora ci sono il turno e, dopo l'atterraggio, coloni, Lavoratori attivi, cloni, robot, malati, cibo, manutenzione, sussistenza e Qualità dell'aria, dal turno previsto. La manutenzione è arrotondata in giù, quindi 100% solo se è piena; verde se è piena, gialla dalla soglia del danno in su, rossa sotto; il suggerimento ha le riparazioni disponibili e necessarie. Benessere rosso sotto il pieno, felicità gialla sotto `happyThreshold` (è un bonus). Coloni, lavoratori, cloni e malati hanno la freccia dell'andamento, il cibo quella del saldo; l'energia è il margine del turno, rossa se la produzione non basta. Il clic che apre il Report non c'è ancora.

### Fatti del turno

- **Finestra che blocca il gioco:** vittoria, sconfitta, nuova tappa (`ui/game/outcome-window.js`, vista `window`). Quella della tappa, con titolo e testo, si apre una volta per tappa finché il giocatore non preme Avanti (`seenStage` del puntatore); quelle di vittoria e sconfitta restano finché non sceglie. Mentre è aperta la tastiera non comanda il gioco. "Menù" torna al menù iniziale; "Prossima missione" c'è nelle campagne.
- **Avvisi brevi in un angolo, che spariscono da soli:** i pericoli dell'ultimo turno giocato (inizio di un evento, cibo in esaurimento, distruzioni, morti, satellite in scadenza), in basso a sinistra, per circa 6 secondi, una volta per turno. Un clic apre il Report sulle Notifiche. `ui/game/notices-box.js`, vista `notices` `{ turn, items }`.
- **Sezione Notifiche del Report:** tutti i fatti dell'ultimo turno giocato (non della previsione), i pericoli in rosso, gli avvisi in giallo, poi le informazioni.
- Quale fatto va dove lo decide una tabella in `ui/shared/notices.js` (`noticeLevel`, `noticesOf`, `noticeText`), non le viste. Un evento istantaneo ha il suo fatto, `eventHappened`.

### Tastiera

Una sola tabella in `ui/game/keys.js`, comando → tasto, più quella degli strumenti. Ogni pulsante mostra il suo tasto nel suggerimento. Invio fa avanzare il turno; R sceglie la Ruspa, C il Condotto, V il Condotto verticale, E apre e chiude il selettore degli edifici, F1 il pannello degli studi, F3 quello della produzione, F2 la pagina Report (se ne vede una alla volta: i pulsanti e i tasti stanno in `PAGES` di `ui/shared/tools.js`); 1-3 scelgono lo strato, PageUp e PageDown salgono e scendono. Esc, come il tasto destro sulla mappa, chiude la pagina aperta; poi annulla lo strumento o l'edificio scelto; se non c'è niente da annullare chiude il selettore, poi il pannello.

## Editor e albero degli studi

- Per ogni studio la missione sceglie lo stato iniziale: **completato**, **disponibile** (si potrà studiare quando i requisiti ci sono) o **rimosso**. Gli studi che dipendono da uno rimosso si vedono irraggiungibili.
- La missione può anche rimuovere singoli edifici, lasciando lo studio completato o disponibile.

## Suoni

- Per ora solo musica di sottofondo, niente musica legata agli eventi: `ui/shared/sound.js`, brani in `sounds/music/` elencati in `data/music.json`, in ordine casuale. Il pulsante Musica, nel menù e a destra della barra degli strumenti, la fa partire e la mette in pausa; senza brani è spento.
- Poi verranno effetti sonori per alcuni fatti del resoconto: vittoria, sconfitta, esplosione, lancio…
- Solo `ui/shared/sound` sceglie cosa suonare, leggendo il resoconto. Nessuna vista suona da sola.

## Test

Con `node --test` si testano le parti pure: la vista della partita, coordinate e clic della mappa, testi, immagini, e lo stato dell'albero degli studi. Il DOM e il disegno si verificano aprendo la pagina nel browser.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Modulo | Funzione | Restituisce |
|---|---|---|
| `ui/app.js` | `startApp(root, adapters)` | |
| ogni vista | `mount(element, context)` | `{ update(view), unmount() }` |
| `ui/game` | `buildGameView(game, data, { layer, hover, tool, building, lineStart, pickerOpen, selected, page, reportSection, study, recipe, seenStage, focus, savesOpen, dialog })` | la vista della partita (`gameView`) dello strato `layer`, da ciò che la Partita fa leggere (stato, previsione, resoconto, reti, risorse, zone di atterraggio…); con lo stato del puntatore anche l'anteprima del piazzamento |
| `ui/game` | `layerForKey(key, current)` | lo strato scelto con un tasto, o `undefined` |
| `ui/shared` | `LAYER_KEYS` / `STEP_BUTTONS` / `stepLayer(layer, step)` | `layers.js`, l'unica tabella degli strati per l'interfaccia: i tasti degli strati dalla superficie in giù / Su e Giù con passo, tasto, testo e immagini / lo strato `step` più giù (più su se negativo) |
| `ui/shared` | `TOOLS` / `toolsForLayer(layer)` | gli strumenti della barra, una sola tabella: che cosa piazzano in ogni strato, se a casella singola o a linea, tasto, icona e testo / quelli che lavorano in uno strato |
| `ui/isometric` | `toScreen(tile, camera)` / `toTile(point, camera)` | da casella a punto dello schermo e ritorno; `camera` è `{ x, y, zoom }` |
| `ui/isometric` | `visibleTiles(camera, viewport, size)` / `zoomAt(camera, pointer, zoom)` / `centerOn(tile, viewport, zoom)` | caselle da disegnare, zoom intorno al puntatore, telecamera centrata; più `TILE`, `tileToWorld`, `toWorld` |
| `ui/isometric` | `maxZoom(ratio)` | lo zoom massimo, `1 / devicePixelRatio`: le immagini non si ingrandiscono oltre le loro dimensioni reali |
| `ui/reports` | `report-page.js`: la vista della pagina Report, `mount(element, context)` | riceve `view.report`: `{ energy, stopped, maintenance, materials, spaces }`, oppure `null` a Report chiuso |
| `ui/reports` | `describeFact(fact)` | il testo di un fatto del resoconto, con `getText` |
| `ui/shared` | `useTexts(texts)` / `getText(id, values)` | |
| `ui/shared` | `imageList(data)` / `loadImages(paths)` | le immagini da precaricare / caricate nel browser |
| `ui/shared` | `terrainImage(planetType, layer, leveling)` / `buildingImage(image, sides)` / `robotImage(type)` / `resourceImage(image)` | l'immagine di una casella / di un edificio o cantiere, con la variante dei lati collegati / di un robot al lavoro / di un giacimento |
| `ui/game` | `COMMANDS` | i comandi della Partita che le viste possono chiedere |

Il `context` di una vista è `{ data, images, getText, send(intent), hover(tile), selectTool(tool), selectBuilding(item), togglePicker(), setLineStart(tile), selectLayer(layer), select(tile), cancel(), toggleReport(), focusBuilding(id) }`; un'intenzione è `{ command, args }` con il nome di uno dei `COMMANDS`. Le altre cambiano solo lo stato del puntatore nella schermata (`ui/game/pointer.js`, transizioni pure e provate), che la vista della partita usa: la casella sotto il puntatore (o `null`), lo strumento della barra o l'edificio scelto nel selettore (o `null`, mai tutti e due), la casella dove comincia la linea di condotti (o `null`), lo strato che si guarda, se il selettore è aperto, la casella selezionata per il pannello (o `null`), se il Report è aperto e la casella su cui centrare la mappa (`{ x, y, serial }` o `null`; `serial` cresce a ogni richiesta, così la mappa si ricentra anche sullo stesso edificio). `focusBuilding(id)` chiude il Report, va nello strato dell'edificio, lo seleziona e lo centra. Dopo un piazzamento riuscito l'edificio scelto torna `null`; cambiando strato pure, se l'edificio non va in quello strato. Un cantiere su più strati mostra su ogni parte l'immagine del cantiere: quella dei dati sulla parte di sopra, quella del suo strato (`site_underground.gif`, `site_deep.gif`) sulle altre; il pannello ha quella dello strato che si guarda.

Prima dell'atterraggio la mappa è in modalità di piazzamento del Modulo d'Atterraggio: sotto il puntatore l'anteprima del Modulo e delle parti che dispiega, ogni casella verde o rossa, con il motivo; un clic senza trascinare lo piazza, trascinare scorre la mappa.
