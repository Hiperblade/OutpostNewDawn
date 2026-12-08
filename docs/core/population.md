# core/population

Decisioni di progettazione per persone, arrivi e censimento; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Persone

- Nel dominio ogni persona ha il proprio stato: turno di arrivo, tipo (nata, risvegliata, clone), istruzione, sana o malata. Come il modulo le conserva (una per una o come conteggi per generazione) è un dettaglio interno, nascosto dall'interfaccia.
- La fase di vita non si memorizza: si calcola da età e istruzione con una sola funzione.
- Quando l'istruzione non basta per tutti gli studenti, imparano prima i più avanti.
- Il modulo le conserva come gruppi di persone uguali (tipo, turno di nascita, istruzione, quanti malati, quanti in tutto) in `state.population.people`; un gruppo cala quando qualcuno muore.
- Chi esce da una capsula ha `awakenedAge` anni (25) e l'istruzione completa: è subito un Lavoratore.
- Morti e malati si scelgono con il generatore casuale della partita; l'ordine di chi muore di fame o soffocato è una regola del modulo: Pensionati, cloni, Lavoratori, Universitari, Studenti, per ultimi i Bambini. Nella stessa fase muoiono prima i malati, poi a caso, pesando ogni gruppo per quante persone ha.

## Sussistenza

- **Qualità dell'aria** = habitat prodotto / habitat che serve agli edifici completati e collegati (`operation.habitat`: 1 per condotto, di solito 2 per un edificio con personale, 10 per il Parco), al massimo 1; senza edifici che ne chiedono è piena.
- Il fabbisogno di cibo del censimento si mangia dalle scorte, che comprendono la produzione del turno.
- **Sussistenza** = la più bassa fra cibo mangiato / fabbisogno di cibo e la Qualità dell'aria.
- Muoiono `max(0, floor(persone × (1 − resilience − sussistenza)))` persone: di fame (`starvationDeaths`) se manca di più il cibo, altrimenti soffocate (`suffocationDeaths`).
- Ogni Pensionato muore di vecchiaia con probabilità `retireeDeathRate` (`retireeDeaths`); la riduzione delle cure mediche arriva con le condizioni di vita.
- Se il cibo cala e le scorte bastano per meno di `rules.warnings.foodTurns` turni, l'avviso `foodShortage`.
- Gli alloggi non entrano nella sussistenza: limitano gli arrivi e, con le condizioni di vita, il Benessere.

## `data/population.json`

Età e durate in turni (un turno è un anno), età di chi esce dalle capsule, livelli di istruzione, punti lavoro per fase e per tipo, cibo per persona e per clone, alloggi (`residentialUnit`) per persona, resilienza, adulti per bambino e le costanti di beni, felicità e mortalità. Il valore vero è nel file; questo è un estratto:

```json
{
  "infantsUntil": 6,
  "educationLevels": { "students": 13, "university": 5 },
  "retireAfter": 80,
  "awakenedAge": 25,
  "work": { "worker": 4, "retiree": 2, "clone": 1, "roboWorker": 4 },
  "food": { "colonist": 1, "clone": 0.5 },
  "housing": 1,
  "resilience": 0.1,
  "adultsPerBirth": 2,
  "goods": { "peoplePerGood": 10, "happinessBonus": 0.25 },
  "happyThreshold": 0.75,
  "retireeDeathRate": 0.05,
  "medicalDeathReduction": 0.5
}
```

## Arrivi

Una sezione `arrivals` negli edifici che fanno arrivare persone:

```json
"arrivals": { "kind": "awakened", "size": 5, "work": 8, "perPerson": { "cryoCapsule": 1 } }
```

- Ogni turno in cui lavora l'edificio accumula `workPerTurn` punti per il suo rendimento, fino a `work`: con meno personale o energia si accumula meno, quindi serve più tempo. Un edificio completato nel turno comincia dal turno dopo. La preparazione sta nell'edificio (`preparation`).
- A preparazione finita arrivano quante più persone possibile fino a `size`, limitate da ciò che consumano (`perPerson`), alloggi liberi, cibo prodotto nel turno oltre il fabbisogno (senza le scorte) e, per le nascite, un bambino ogni `adultsPerBirth` adulti nel turno, contando tutti gli Asili. Serve la Qualità dell'aria piena. Ne basta una (fatto `colonistsArrived`); poi la preparazione riparte, altrimenti l'arrivo aspetta pronto.
- Per ora arrivano solo i coloni dalle capsule; cloni, nascite e gli interruttori per tutta la colonia arrivano con le condizioni di vita.
- Se più edifici sono pronti nello stesso turno: prima i coloni dalle capsule, poi i cloni, per ultimi i bambini.

## Censimento

Un solo modulo conta le persone; gli altri moduli non le contano mai da soli. Ogni conteggio ha un nome nel glossario:

| Conteggio | Chi |
|---|---|
| Manodopera | Lavoratori e Pensionati sani, cloni, in punti lavoro; ridotta dalla felicità per i coloni |
| Adulti | Lavoratori e cloni, anche malati |
| Lavoratori potenziali | Lavoratori, Pensionati e cloni anche malati, e i giovani |
| Lavoratori attivi | Lavoratori sani, senza cloni |
| Coloni contenti | coloni vivi di ogni età, con piena sussistenza e felicità alta (arriva con la felicità) |

Il censimento dà anche il fabbisogno di cibo, usato dal turno, dagli arrivi e dalla Barra della colonia: 1 per colono e 0,5 per clone, arrotondato in su sul totale.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `lifePhase(age, education, rules)` | `infant`, `student`, `universityStudent`, `worker` o `retiree` (Bambini, Studenti, Universitari, Lavoratori, Pensionati) | l'unica funzione che calcola la fase di vita |
| `census(state, data)` | `{ colonists, clones, people, phases, sick, labor, adults, potentialWorkers, activeWorkers, foodNeed }` | i conteggi della tabella sopra e il fabbisogno di cibo; `phases` conta i coloni per fase |
| `laborStep(state, context)` | | passo del turno: in `report.labor` `{ people, robots }`, la Manodopera delle persone di inizio turno e quella dei RoboWorker |
| `populationStep(state, context)` | | passo del turno: sussistenza e mortalità; in `report.population` `{ foodNeed, foodEaten, habitat, airQuality, subsistence, deaths }` |
| `arrivalsStep(state, context)` | | passo del turno: preparazione e arrivi |
