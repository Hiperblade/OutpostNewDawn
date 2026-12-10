# La pagina Report

Una sola pagina, con le sezioni una sotto l'altra in ordine fisso (vedi [ui.md](ui.md)). Ogni sezione è una fascia ad altezza fissa con immagine, nome, breve descrizione e riepilogo. Si espande in verticale per mostrare i dettagli. Prima stesura.

Per ora ci sono le sezioni Edifici fermi, Energia, Manutenzione, Manodopera e robot, Materiali e Spazi, dal turno previsto: si apre col pulsante Report della barra (tasto F2) e si chiude con lo stesso pulsante, con Esc o col tasto destro. Edifici fermi elenca gli edifici completati con rendimento sotto 1, uno sotto ogni loro motivo. Materiali mostra i materiali che ci sono, si muovono o hanno una scorta interna: quelli del Magazzino che non ci sono stanno solo negli Spazi; il bordo è rosso se qualcosa andrà perso. Manutenzione ha nel riepilogo la barra delle riparazioni disponibili sulle necessarie, colorata come la copertura nella Barra della colonia, e le squadre di emergenza usate su disponibili; espansa elenca gli edifici e i cantieri danneggiati alla fine del turno con l'integrità; il bordo è rosso sotto la soglia del danno. Manodopera e robot ha nel riepilogo la barra della manodopera dei RoboWorker usata su disponibile, i robot al lavoro sui totali e le unità di controllo usate su disponibili; espansa, una riga per tipo di robot e i robot al lavoro con il compito, cliccabili (la mappa si centra sulla loro casella); il bordo è rosso se qualche robot sta fermo per le unità di controllo. Spazi ha nel riepilogo le tre barre di riempimento e gli scarti del turno; per ora il suo bordo non cambia.

## Regole

- Ogni fascia chiusa risponde a una sola domanda: "va tutto bene qui?". I totali si leggono senza espandere né scorrere.
- I riepiloghi usano indicatori grafici, sempre con i valori scritti accanto.
- **Barra di bilancio** (energia, cibo, materiali, bisogni): la produzione è grigio chiaro; la differenza col consumo è verde se avanza e rossa se manca, in percentuale; accanto ci sono le riserve.
- **Barra di riempimento** (spazi, manutenzione, orbite): occupato su capacità.
- Una sezione con un problema ha il bordo colorato: rosso per un pericolo, giallo per un avviso. Le soglie sono quelle della Barra della colonia.
- Ogni edificio citato si clicca: la mappa si centra su di lui, cambiando strato se serve, e si apre il suo pannello.

## Sezioni

| Sezione | Riepilogo da chiusa | Espansa |
|---|---|---|
| Eventi in corso (solo se ce ne sono, o ci sono conti alla rovescia visibili) | nomi degli eventi | per ciascuno turni rimasti ed effetti (la descrizione); i conti alla rovescia "fra N turni" |
| Obiettivi | tappa, requisiti fatti/totali, turni rimasti | requisiti |
| Notifiche | numero di pericoli, avvisi e informazioni dell'ultimo turno giocato | elenco, i pericoli per primi |
| Edifici fermi | numero, con le icone dei motivi (energia 3, personale 2…) | elenco per motivo |
| Energia | barra di bilancio, riserve | chi produce e chi consuma |
| Manutenzione | barra disponibile/necessaria, squadre di emergenza | edifici danneggiati |
| Cibo | barra di bilancio, scorte, turni di autonomia | produttori, consumi di coloni e cloni |
| Popolazione | totale, una barra divisa per fase (bambini, studenti, universitari, lavoratori, pensionati, cloni), malati | persone per fase, arrivi in preparazione, morti e nascite del turno |
| Condizioni di vita | una riga per bisogno (habitat, alloggi, cure, istruzione, università, svago, beni) con la barra disponibile/necessario; sussistenza, benessere, felicità | edifici che li producono |
| Manodopera e robot | manodopera usata/disponibile, robot al lavoro/totali, unità di controllo | dettaglio per tipo di robot |
| Materiali | una riga per materiale: barra di bilancio, scorta/capacità | produttori e consumatori |
| Spazi | tre barre: Magazzino, Rimesse, Aree di Stoccaggio; scarti prodotti/smaltiti | contenuto |
| Orbite e lanci (da quando la mappa orbitale è aperta, o c'è un satellite in orbita) | barra dei posti occupati per orbita (per l'orbita di osservazione, ogni posto fisso con il suo satellite e i turni che gli restano, o "vuoto"), lanci disponibili, satellite che scade per primo; rossa se un satellite è in scadenza | satelliti con vita residua, dal primo che scade; lo Scalo orbitale (riepilogo "Scalo orbitale: 2/3"): i suoi posti con il componente e il pulsante Lancia la navicella, spento con il motivo (`dockClosed`, `shipIncomplete`) finché non può partire. È l'unico posto del comando |

## Raggruppamenti

- Habitat, alloggi, cure, istruzione e svago stanno insieme in "Condizioni di vita": sono bisogni della colonia, con la stessa barra e la stessa domanda. L'habitat dipende dagli edifici (la Qualità dell'aria), gli altri dalle persone.
- Il cibo resta a parte, perché ha le scorte e può portare alla fame.
- Robot e unità di controllo stanno insieme, perché le unità di controllo servono solo ai robot.
- Rimesse, Magazzini, Aree di Stoccaggio e scarti stanno insieme in "Spazi".
- Le unità di ricerca e di produzione non sono qui: le riepilogano i pannelli degli studi e della produzione.
