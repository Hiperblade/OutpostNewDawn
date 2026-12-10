# core/production

Decisioni di progettazione su come edifici, cantieri e code ricevono ciò che serve per lavorare; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Un solo passaggio in ordine

Tutti i richiedenti (edifici, cantieri, coda di produzione, coda di ricerca) ricevono personale, robot, manodopera, energia e materiali in **un solo passaggio**, senza secondo tentativo:

1. precedenza: Alta, Normale, Bassa. Il giocatore la sceglie per ogni edificio, cantiere e coda; chi rifornisce qualcuno con precedenza più alta la eredita;
2. a pari precedenza, chi produce un materiale prima di chi lo consuma;
3. nei pari merito e nei cicli, la priorità dell'edificio (dato fisso).

Ciò che un edificio produce è subito disponibile per chi viene dopo.

## Rendimento

- Rendimento = il valore più basso fra la parte di personale ottenuta e la parte disponibile di ogni materiale consumato, energia compresa.
- Consumo, produzione e scarti si moltiplicano per il rendimento. A 0 l'edificio è fermo.
- L'energia è una sola per tutta la colonia.

## Cantieri

- Al massimo 4 punti a turno ciascuno (`rules.constructionPointsPerTurn`), dalla manodopera che avanza dopo il personale, insieme a quella dei RoboWorker (ognuno `population.work.roboWorker` punti).
- Il personale: prima del passaggio ogni edificio completato con `staff`, nell'ordine del passaggio, prende `population.work.worker` punti per addetto dalla Manodopera dei coloni, finché basta. I robot non fanno da personale.
- I cantieri lavorano in ordine di priorità dei dati. Un cantiere senza i materiali del turno resta fermo (fatto `constructionStalled`) e la manodopera passa al successivo.
- Il costo per turno di cantiere è indicato per 4 punti e si paga in proporzione ai punti ricevuti; gli arrotondamenti si compensano, quindi il totale pagato è sempre quello indicato.

## Code di produzione e di ricerca

- Gli elementi avanzano in ordine di coda, ciascuno di un punto ogni volta che il suo costo per punto si può pagare con ciò che resta, senza limite per turno (vedi [research.md](research.md)).
- Nella produzione il costo per punto comprende la manodopera. Non c'è un'unità di produzione generica: l'Industria produce unità standard, l'Industria chimica unità chimiche, lo Spazioporto unità di scalo, e ogni ricetta chiede quelle del suo tipo.
- Una produzione finita che non trova posto resta in coda, ferma, e il resoconto lo segnala. Il posto serve a tutto il pezzo, scarti compresi, nello spazio libero di quel momento, che conta anche l'eccedenza del turno destinata a perdersi: chi produce scarti deve occuparsi di smaltirli. Un pezzo che trova posto arriva come un carico e a fine turno non si perde. Il pezzo fermo non consuma altro e ci riprova al turno dopo.
- Le code lavorano dopo tutti gli edifici, con le unità prodotte nel turno: prima la ricerca, poi la produzione con la manodopera rimasta dopo personale e cantieri. La precedenza delle code arriverà con il suo ticket.
- La coda di produzione è la lista di **tutte** le ricette sbloccate, in un ordine scelto dal giocatore, ciascuna con la quantità da produrre. Una ricetta con quantità 0 resta nella lista ma non lavora; una nuova ricetta sbloccata entra in fondo. Finito un pezzo, la quantità cala di uno e, se ne restano, il successivo riparte da zero punti.

## Smaltimento

Il Trattamento scarti toglie dalle scorte fino al suo `disposal` a turno, moltiplicato per il rendimento (in su, mai oltre ciò che c'è). Gli scarti non gli servono per lavorare: senza scarti non è fermo. Ciò che smaltisce compare nel suo consumo del resoconto. Nell'ordine del passaggio chi smaltisce viene dopo chi produce gli scarti, come un consumatore. Gli scarti radioattivi non hanno smaltimento: restano nelle Aree di Stoccaggio.

## Arrotondamenti

Il rendimento è una frazione da 0 a 1. Il consumo si arrotonda in su, ma mai oltre il disponibile; produzione e scarti si arrotondano in giù. Le quantità restano intere e niente si crea dal nulla.

## Chi non lavora

- **Scollegato** (fuori dalle reti con un Headquarter): non lavora, non avanza, si danneggia. Un cantiere scollegato non riceve punti e non paga.
- **A riposo**: un laboratorio o un'industria, cioè un edificio che produce solo materiali delle categorie `research` e `production`, quando ciò che produce non serve né agli altri richiedenti che lavorano (accesi, collegati e non a riposo) né agli elementi delle code. Non consuma energia né personale, ma la sua capacità conta.
- **Spento**: il giocatore lo spegne con l'interruttore; non lavora e non consuma. Un cantiere non si spegne.
- Un Impianto a Microonde occupa un satellite solo se lavora davvero.

Il resoconto del turno registra, per ogni edificio, **tutti** i motivi per cui non ha lavorato o ha lavorato meno; quale mostrare per primo lo decide l'interfaccia.

## Manutenzione

Viene dopo il lavoro: conta le riparazioni prodotte nel turno, che sono un flusso.

- Ogni edificio e cantiere collegato della mappa del sito (non quelli della mappa orbitale) chiede `rules.maintenance.repairPerBuilding` riparazioni; le risorse non pagano, gli scollegati nemmeno. La copertura è il disponibile sul necessario, al massimo 1; senza edifici è piena.
- Con la copertura piena ogni edificio e cantiere collegato recupera `repairAmount` di integrità, fino a `maxIntegrity`.
- Fra `damageBelowCoverage` e la copertura piena non succede niente.
- Sotto `damageBelowCoverage` ognuno perde lo stesso danno, in proporzione a quanto manca alla soglia: `disconnectedDamage × (1 − copertura / damageBelowCoverage)`, arrotondato. Niente di casuale: la previsione coincide col turno.
- Ogni squadra di emergenza toglie `emergencyTeamReduction` del danno; si consumano solo quelle che servono ad annullarlo, le altre si perdono a fine turno come ogni flusso.
- Uno scollegato perde `disconnectedDamage`. Gli edifici indistruttibili non perdono integrità; a 0 un edificio è distrutto.
- Il Modulo d'Atterraggio produce qualche riparazione: basta alla base finché non c'è il Centro di Comando. Nel turno dell'atterraggio non ripara ancora nessuno.

## Cosa cambia rispetto a OutpostTLH

| Prima | Ora |
|---|---|
| secondo tentativo con gli avanzi, motivo del primo perso | un solo passaggio |
| code sempre dopo edifici e cantieri | code con la loro precedenza |
| materiali tutto o niente; personale ridotto consuma tutto | rendimento unico, tutto proporzionale |
| produzioni con costi pieni anche per passi parziali | produzioni a costo per punto, come gli studi |
| cantieri che pagano tutto il costo anche con 1 punto | cantieri a costo proporzionale ai punti |
| scollegati che producono; cantieri scollegati che pagano senza avanzare | scollegato = fermo |
| riposo calcolato anche su consumatori spenti o fermi | solo chi lavorerà davvero |
| un solo motivo per edificio | tutti i motivi |

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Note |
|---|---|
| `workStep(state, context)` | passo del turno: il passaggio unico per edifici, cantieri, coda di produzione e coda di ricerca. Per ogni edificio e cantiere il resoconto ha in `work[id]` `{ efficiency, production, consumption, reasons }`; i motivi sono `disconnected`, `off`, `idle`, `missingStaff`, `missingLabor` e `missingMaterial` con il materiale. Un cantiere scollegato non lavora: il fatto `disconnected`, con il danno, lo registra `maintenanceStep`. I laboratori e le industrie lavorano se uno studio in coda o una ricetta della lista di produzione (quantità sopra zero, pezzo non fermo) usa le loro unità. Dopo gli edifici avanzano la coda di ricerca (`report.research`, [research.md](research.md)) e la lista di produzione (`report.production`, vedi sotto); le ricette sbloccate nel turno entrano in fondo alla lista prima che avanzi. A `labor` (dal passo della Manodopera) aggiunge `staff`, `available` e `used`. I satelliti in orbita producono a inizio passo (il raggio del Satellite a Microonde) |
| `advanceProduction(state, data, labor, turn)` | in `production.js`: l'avanzamento della lista di produzione, `{ advanced, completed, used, blocked, labor }` (per ricetta punti fatti, pezzi finiti e spazio che manca; unità e materiali usati; manodopera usata); fatti `productionCompleted` `{ recipe, count }` e `productionBlocked` `{ recipe, space }` |
| `initialProduction` / `addUnlockedRecipes` / `checkSetQuantity` / `setQuantity` / `productionDemand` / `productionList` | in `production.js`: lo stato `production` `{ order, quantities, progress }` (i punti del pezzo in corso restano anche a quantità 0), il comando `setQuantity` (motivi `unknownRecipe`, `recipeLocked`, `invalidQuantity`), le unità chieste dalle ricette che lavorano, la lista come la vede il giocatore |
| `checkReorder` / `reorder`, `payPoints` | in `queues.js`: ciò che è uguale per le due code (`RESEARCH_QUEUE`, `PRODUCTION_QUEUE`), il riordino (motivi `unknownQueue`, `invalidOrder`) e il pagamento dei punti con scorte e manodopera (`LABOR`) |
| `facilitiesSummary(state, data, report, category, used)` | in `facilities.js`: il riepilogo di laboratori (`research`) o industrie (`production`) `{ units: [{ unit, produced, used, active, stopped, idle }], buildings: [{ building, active, stopped, idle }] }` |
| `missingFor(state, data, costPerPoint, category)` | in `facilities.js`: che cosa manca per un punto, `[{ material, reason }]`: `facility` se nessun edificio completato produce un'unità della categoria (uno fermo o a riposo conta), `stock` se un materiale conservato non basta; la manodopera non conta |
| `needsOf(data, building)` | ciò che un richiedente consuma, produce e smaltisce a pieno rendimento, `{ consumption, production, disposal }`: per un cantiere il costo per turno; la produzione comprende gli scarti |
| `energyBalance(state, data, work)` | il bilancio dell'energia (`core/production/energy.js`): prodotta, fabbisogno (la consumata più quella che manca a chi lavora meno solo per l'energia, come il margine di energia del glossario), riserve e capacità dei Condensatori a fine turno, chi produce e chi consuma |
| `maintenanceStep(state, context)` | passo del turno: riparazioni, danni, edifici scollegati, distruzioni (vedi Manutenzione). Il resoconto ha in `maintenance` `{ needed, available, coverage, percent, damaging, damage, teams: { used, available } }`: `percent` è la copertura arrotondata in giù (100 solo se piena), `damaging` se è sotto la soglia, `damage` il danno di ogni edificio collegato; i fatti sono `maintenanceDamage` `{ percent, damage, teams }` e `disconnected` per ogni scollegato |
