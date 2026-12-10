# core/population

Decisioni di progettazione per persone, arrivi e censimento; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Persone

- Nel dominio ogni persona ha il proprio stato: turno di arrivo, tipo (nata, risvegliata, clone), istruzione, sana o malata. Come il modulo le conserva (una per una o come conteggi per generazione) è un dettaglio interno, nascosto dall'interfaccia.
- La fase di vita non si memorizza: si calcola da età e istruzione con una sola funzione.
- Quando l'istruzione non basta per tutti gli studenti, imparano prima i più avanti.
- Il modulo le conserva dividendo ogni Generazione in insiemi di persone uguali (stesso tipo e istruzione; quanti malati, quanti in tutto) in `state.population.cohorts`; un insieme cala quando qualcuno muore e si divide quando solo una parte impara.
- Accanto alle persone lo stato tiene sussistenza, benessere e felicità dell'ultimo turno e gli interruttori di colonia degli arrivi.
- Chi esce da una capsula ha `awakenedAge` anni (25) e l'istruzione completa: è subito un Lavoratore.
- Morti e malati si scelgono con il generatore casuale della partita; l'ordine di chi muore di fame o soffocato è una regola del modulo: Pensionati, cloni, Lavoratori, Universitari, Studenti, per ultimi i Bambini. Nella stessa fase muoiono prima i malati, poi a caso, pesando ogni insieme per quante persone ha.

## Sussistenza

- **Qualità dell'aria** = habitat prodotto / habitat che serve agli edifici completati e collegati (`operation.habitat`: 1 per condotto, di solito 2 per un edificio con personale, 10 per il Parco), al massimo 1; senza edifici che ne chiedono è piena.
- Il fabbisogno di cibo del censimento si mangia dalle scorte, che comprendono la produzione del turno.
- **Sussistenza** = la più bassa fra cibo mangiato / fabbisogno di cibo e la Qualità dell'aria.
- Muoiono `max(0, floor(persone × (1 − resilience − sussistenza)))` persone: di fame (`starvationDeaths`) se manca di più il cibo, altrimenti soffocate (`suffocationDeaths`).
- Ogni Pensionato muore di vecchiaia con probabilità `retireeDeathRate` × (1 − `medicalDeathReduction` × copertura delle cure mediche) (`retireeDeaths`).
- I cloni all'età della pensione muoiono tutti insieme (`clonesExpired`); il turno prima arriva l'avviso `clonesExpiring`. Nel loro ultimo turno danno ancora manodopera, perché la Manodopera si conta a inizio turno.
- Se il cibo cala e le scorte bastano per meno di `rules.warnings.foodTurns` turni, l'avviso `foodShortage`.
- Gli alloggi non entrano nella sussistenza: limitano gli arrivi e contano nel Benessere.

## Condizioni di vita

Il passo della Popolazione, in ordine: istruzione, cure, decorso dei malati e nuovi malati, sussistenza, vecchiaia e fine dei cloni, felicità. Usa ciò che è stato prodotto nel turno. Il benessere si misura prima delle cure, perché decide chi si ammala: quello salvato e mostrato è quindi delle persone di inizio passo; la felicità invece si misura alla fine, sui sopravvissuti.

- **Istruzione**: ogni turno uno Studente sano consuma 1 `educationUnit` e un Universitario sano 1 `highEducationUnit`, e sale di un livello. Se non bastano imparano prima i più avanti; chi non impara resta dov'è e non lavora.
- **Benessere** = 1 − il più grande fra sovraffollamento (1 `residentialUnit` per persona, cloni compresi) e cure mancanti (1 `medicalUnit` per colono).
- **Malattie** (`illness`): ogni malato muore con probabilità `death` (`retireeDeath` se Pensionato, fatto `illnessDeaths`) o guarisce da solo con `recovery`; ogni colono sano si ammala con `rate` × (1 − benessere) (`colonistsSick`). I malati non lavorano e non studiano; i cloni non si ammalano.
- **Cure**: ogni Struttura Medica accesa che lavora cura `cures` × rendimento malati, per difetto, un Kit Medico a cura; prima i Lavoratori, poi Universitari, Studenti, Bambini e per ultimi i Pensionati.
- **Felicità** = 1 − il più grande fra istruzione mancante, università mancante e svago mancante (1 `recreationalUnit` per persona); i beni ne consumano uno ogni `goods.peoplePerGood` persone dalle scorte e aggiungono fino a `goods.happinessBonus`. È un bonus: la Manodopera dei coloni è moltiplicata per (1 + `happinessLaborBonus` × felicità), quella dei cloni no. A inizio partita vale 0.

## `data/population.json`

Età e durate in turni (un turno è un anno), età di chi esce dalle capsule, livelli di istruzione, punti lavoro per fase e per tipo, cibo per persona e per clone, alloggi (`residentialUnit`) per persona, resilienza, adulti per bambino, bonus di manodopera della felicità e le costanti di beni, felicità, malattie e mortalità. Il valore vero è nel file; questo è un estratto:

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
  "happinessLaborBonus": 0.5,
  "goods": { "peoplePerGood": 10, "happinessBonus": 0.25 },
  "happyThreshold": 0.75,
  "retireeDeathRate": 0.05,
  "illness": { "rate": 0.1, "recovery": 0.1, "death": 0.05, "retireeDeath": 0.1 },
  "medicalDeathReduction": 0.5
}
```

## Arrivi

Una sezione `arrivals` negli edifici che fanno arrivare persone:

```json
"arrivals": { "kind": "awakened", "size": 5, "work": 8, "perPerson": { "cryoCapsule": 1 } }
```

- Ogni turno in cui lavora l'edificio accumula `workPerTurn` punti per il suo rendimento, fino a `work`: con meno personale o energia si accumula meno, quindi serve più tempo. Un edificio completato nel turno comincia dal turno dopo. La preparazione sta nell'edificio (`preparation`).
- A preparazione finita arrivano quante più persone possibile fino a `size`, limitate da ciò che consumano (`perPerson`), alloggi liberi, cibo prodotto nel turno oltre il fabbisogno (senza le scorte) e, per le nascite, un bambino ogni `adultsPerBirth` adulti di inizio passo (non contano quelli arrivati nel turno), contando tutti gli Asili. Serve la Qualità dell'aria piena, e per le nascite la piena sussistenza. Ne basta una (fatti `colonistsArrived`, `clonesArrived`, `childrenBorn`); poi la preparazione riparte, altrimenti l'arrivo aspetta pronto.
- Coloni dalle capsule e cloni arrivano a `awakenedAge` anni già istruiti; i bambini a 0 anni senza istruzione.
- Ogni tipo di arrivo ha un interruttore per tutta la colonia (`turnOn` / `turnOff` con il tipo): capsule e cloni partono spenti, le nascite accese. Con l'interruttore spento i suoi edifici non lavorano (motivo `suspended`) e non arriva nessuno, nemmeno se la preparazione era già finita.
- Se più edifici sono pronti nello stesso turno: prima i coloni dalle capsule, poi i cloni, per ultimi i bambini.

## Censimento

Un solo modulo conta le persone; gli altri moduli non le contano mai da soli. Ogni conteggio ha un nome nel glossario:

| Conteggio | Chi |
|---|---|
| Manodopera | Lavoratori e Pensionati sani, cloni, in punti lavoro; aumentata dalla felicità per i coloni |
| Adulti | Lavoratori e cloni, anche malati |
| Lavoratori potenziali | Lavoratori, Pensionati e cloni anche malati, e i giovani |
| Lavoratori attivi | Lavoratori sani, senza cloni |
| Coloni contenti | coloni vivi di ogni età, con piena sussistenza e felicità almeno `happyThreshold` |

Il censimento dà anche il fabbisogno di cibo, usato dal turno, dagli arrivi e dalla Barra della colonia: 1 per colono e 0,5 per clone, arrotondato in su sul totale.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `lifePhase(age, education, rules)` | `infant`, `student`, `universityStudent`, `worker` o `retiree` (Bambini, Studenti, Universitari, Lavoratori, Pensionati) | l'unica funzione che calcola la fase di vita |
| `missingShare(need)` / `coveredShare(need)` | number | quanto manca o è coperto di un bisogno `{ needed, available }`, fra 0 e 1 (`needs.js`) |
| `isHappy(happiness, data)` | boolean | se la felicità basta per i Coloni contenti (`happyThreshold`); usata dal censimento e dalla Barra |
| `census(state, data)` | `{ colonists, clones, people, phases, sick, labor, adults, potentialWorkers, activeWorkers, happyColonists, foodNeed }` | i conteggi della tabella sopra e il fabbisogno di cibo; `phases` conta i coloni per fase |
| `laborStep(state, context)` | | passo del turno: in `report.labor` `{ people, robots }`, la Manodopera delle persone di inizio turno e quella dei RoboWorker |
| `populationStep(state, context)` | | passo del turno: condizioni di vita, sussistenza e mortalità; in `report.population` `{ foodNeed, foodEaten, habitat, airQuality, subsistence, wellness, happiness, needs, cured, illness, deaths }` |
| `arrivalsStep(state, context)` | | passo del turno: preparazione e arrivi |
