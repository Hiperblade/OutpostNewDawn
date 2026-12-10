# OutpostTLH

Gestionale a turni di una colonia spaziale: si sceglie un pianeta e un sito, si atterra, i robot preparano il sito, si risvegliano i coloni, si fa crescere la colonia e si raggiungono gli obiettivi finali.

## Linguaggio

### Partita

**Turno**:
L'unità di tempo della partita: vale un anno. Età, durate e scadenze si contano in turni.
_Evitare_: round, ciclo

**Passo del turno**:
Uno dei momenti, sempre nello stesso ordine, in cui si svolge un turno: eventi in corso, manodopera, lavoro, manutenzione, orbite, robot, popolazione, arrivi, nuovi eventi, avvisi, esito.
_Evitare_: fase del turno (fase è riservato alle fasi della partita e alle fasi di vita)

**Partita giocabile**:
Una partita completa, dalla creazione della partita a una condizione di vittoria o di sconfitta, che si può salvare e riprendere.
_Evitare_: demo

**Partita libera**:
Una partita in cui il giocatore sceglie pianeta, sito e obiettivi; può anche non averne nessuno, e allora non si vince ma si gioca finché si vuole.
_Evitare_: sandbox, partita rapida

**Missione**:
Una partita preparata, con nome e presentazione: pianeta e sito fissati, condizioni iniziali, studi ed edifici esclusi, obiettivi ed eventuale limite di turni.
_Evitare_: scenario, livello

**Condizioni iniziali**:
Con cosa parte la colonia di una missione: carico iniziale, scorte aggiuntive e studi già completati.
_Evitare_: setup, dotazione

**Limite di turni**:
Il numero massimo di turni di una missione: è una condizione di sconfitta sempre attiva, che scatta se alla fine dell'ultimo turno concesso la partita non è vinta. I turni rimasti sono il limite meno i turni giocati.
_Evitare_: timer, scadenza

**Campagna**:
Una sequenza ordinata di missioni, con nome e presentazione: la prima è subito disponibile, ognuna delle successive si sblocca vincendo la precedente. Le missioni restano indipendenti: ciascuna parte dalle proprie condizioni iniziali.
_Evitare_: storia, carriera

**Avanzamento della campagna**:
Le missioni di una campagna già vinte giocandole dalla campagna; resta anche iniziando altre partite.
_Evitare_: progressi, salvataggio della campagna

**Obiettivo**:
Una condizione sulla colonia: una misura confrontata con un valore (almeno o al massimo), eventualmente per un certo numero di turni consecutivi, con un esito. Sta in una tappa, oppure fra gli obiettivi sempre attivi della missione. Una volta raggiunto resta raggiunto. Può mostrare i suoi passi.
_Evitare_: traguardo

**Misura**:
Ciò che un obiettivo conta: edifici (di un tipo, costruiti, attivi o fermi), uno studio completato, la quantità di un materiale, la popolazione (tutti, coloni, nati o cloni), i coloni contenti, i punti di interesse esplorati, il turno, le navicelle lanciate, i punti di terraformazione.
_Evitare_: tipo di obiettivo, metrica

**Esito**:
Cosa succede quando un obiettivo è raggiunto: niente (conta per completare la tappa), vittoria immediata o sconfitta immediata. Gli obiettivi con esito vittoria o sconfitta non servono a completare la tappa.
_Evitare_: risultato, ricompensa

**Condizione di sconfitta**:
Un obiettivo con esito sconfitta: qualcosa che il giocatore deve evitare, come troppi edifici fermi o un turno da non superare. Il limite di turni è una condizione di sconfitta sempre attiva.
_Evitare_: obiettivo negativo, minaccia

**Obiettivo finale**:
Un obiettivo preimpostato con esito vittoria e i passi esplicitati: popolazione felice, lancio della navicella, superintelligenza, terraformazione. Sono quelli che si scelgono nella partita libera; una missione può usarli o partire da zero.
_Evitare_: obiettivo complesso, condizione di vittoria

**Obiettivo semplice**:
Qualunque obiettivo che non è una preimpostazione finale; serve soprattutto a guidare il giocatore o a variare le missioni.
_Evitare_: obiettivo guida, sotto-obiettivo

**Requisito** (di un obiettivo):
Uno dei passi in cui si segue l'avanzamento di un obiettivo che li mostra, ricavati dalla misura e dai dati del gioco: la catena di studi, gli edifici che producono ciò che serve, le produzioni, le condizioni dei coloni contenti. Si calcola dallo stato della colonia, serve solo a mostrare l'avanzamento e può tornare indietro.
_Evitare_: passaggio, sotto-obiettivo, tappa

**Tappa**:
Un blocco di obiettivi di una missione, con un titolo e un testo di guida; la tappa successiva si apre quando tutti i suoi obiettivi con esito "niente" sono raggiunti, e completare l'ultima dà la vittoria; gli obiettivi con esito vittoria o sconfitta valgono solo mentre la tappa è in corso. La partita libera non ha tappe: i suoi obiettivi finali sono sempre attivi.
_Evitare_: fase (riservato alle fasi della partita), livello, step

**Tutorial**:
La missione che guida il nuovo giocatore, tappa per tappa, dall'atterraggio alle prime nascite; si avvia dal pulsante dedicato della schermata iniziale.
_Evitare_: missione di addestramento

**Creazione della partita**:
La procedura iniziale in cui il giocatore sceglie il tipo di pianeta e il sito di atterraggio.
_Evitare_: setup, nuova mappa

**Fase di preparazione**:
La prima fase della partita (le fasi descrivono l'andamento del gioco, non sono stati distinti): senza abitanti, i robot esplorano, trovano le risorse e costruiscono ciò che serve ad accogliere i coloni.

**Fase della colonia**:
La seconda fase, dall'arrivo dei primi abitanti: si gestiscono coloni, produzione, cure mediche, istruzione e svago.

**Fase degli obiettivi**:
La terza fase, in cui la colonia lavora ai suoi obiettivi.
_Evitare_: endgame

**Tipo di pianeta**:
Una delle sette categorie di pianeta (vulcanico, asteroide, ghiacciato, desertico, giungla, roccioso, pietroso) che determina l'aspetto dei terreni e l'abbondanza di ciascuna risorsa.
_Evitare_: tipologia, typology

**Pianeta**:
Un pianeta del catalogo, appartenente a un tipo di pianeta, con i propri siti.

**Sito**:
La regione del pianeta scelta per l'atterraggio, dove si svolge l'intera partita. È un seme più i parametri del terreno: alla creazione della partita il generatore ne ricava la morfologia dei tre strati e le risorse.
_Evitare_: mappa, zona

**Parametri del terreno**:
Per ogni strato del sito: le quote di terreno accidentato, impervio e inaccessibile, la grandezza delle zone e la forma d'insieme (macchie, creste, conca, isole).
_Evitare_: mappa del terreno

**Sito giocabile**:
Un sito generato che rispetta le regole minime: una zona dove atterrare, un giacimento di metallo abbastanza vicino, nessuna risorsa sul bordo. Se un seme non le rispetta, il generatore prova il seme successivo.

**Zona di atterraggio consigliata**:
Una delle quattro zone del sito, mostrate sulla minimappa mentre si piazza un Modulo d'Atterraggio, dove un giacimento di metallo e uno di minerali visibili sono più vicini fra loro; radioattivi e fumarole visibili nelle vicinanze la migliorano.
_Evitare_: zona migliore, punto di atterraggio

**Morfologia**:
Quanto è praticabile una casella: spianata, sgombra, accidentata, impervia, inaccessibile.
_Evitare_: detriti, difficoltà del terreno

**Spianatura**:
I turni di Ruspa che mancano per rendere spianata una casella, da 0 a 8; la morfologia è il nome della fascia in cui cade (0 spianata, 1 sgombra, 2 accidentata, 3-4 impervia, 5-8 inaccessibile). Quasi tutti gli edifici richiedono una casella spianata; i Moduli d'Atterraggio e le miniere no. Una casella con una risorsa non è spianata di per sé.
_Evitare_: detriti, livellamento

**Vittoria**:
La colonia completa l'ultima tappa della partita, oppure raggiunge un obiettivo con esito vittoria. Il giocatore può fermarsi o continuare a giocare: la colonia prosegue senza obiettivi né limite di turni, non può più vincere ma può ancora essere sconfitta.

**Area di gioco**:
La porzione quadrata della mappa mostrata in prospettiva: N×N caselle, con N dispari e almeno 9, la più grande che la finestra contiene; si adatta quando la finestra cambia, tenendo ferma la casella al centro. Sulla minimappa è il riquadro della posizione corrente.
_Evitare_: vista, schermata, viewport

**Resoconto del turno**:
L'elenco di ciò che è successo in un turno (nascite, edifici completati, eventi, avvisi...), come fatti e non come frasi. Il giocatore lo vede come notifiche.
_Evitare_: log, messaggi del turno

**Notifica**:
Un fatto del resoconto del turno come lo vede il giocatore, con il suo testo, nel pannello delle notifiche.
_Evitare_: messaggio, popup

**Previsione**:
I valori che la colonia avrà alla fine del turno in corso se il giocatore lo conclude adesso, ottenuti giocando il turno per finta; cambia a ogni comando del giocatore. Da qui vengono l'andamento, il margine di energia e la copertura della manutenzione.
_Evitare_: proiezione, stima

**Barra della colonia**:
La barra sopra la mappa, fino alla minimappa, con il turno e i valori principali della colonia, ognuno con il suo andamento; i dettagli si leggono passandoci sopra il mouse.
_Evitare_: riepilogo, pannello di stato

**Andamento**:
La freccia accanto a un valore della Barra della colonia. Per cibo, energia e manutenzione confronta la produzione con il fabbisogno del turno in corso, senza contare le scorte; per gli altri valori confronta con il turno precedente. Verde in su se avanza o cresce, rossa in giù se non basta o cala, assente se è pari.
_Evitare_: trend, tendenza

**Margine di energia**:
L'energia prodotta meno quella consumata e meno quella che manca agli edifici che lavorano a rendimento ridotto o sono fermi per mancanza di energia; la carica dei Condensatori non conta. Sotto zero la produzione non basta a far funzionare tutto.
_Evitare_: surplus di energia

**Copertura della manutenzione**:
Quanta parte delle riparazioni necessarie in un turno è disponibile, al massimo il 100%; sotto l'80% gli edifici si danneggiano, tanto più quanto meno è coperta, e solo al 100% si riparano.

**Riquadro degli obiettivi**:
Il riquadro a sinistra, sotto la Barra della colonia, che mostra la tappa in corso, l'avanzamento dei suoi obiettivi e i turni rimasti della missione; non c'è quando non ha nulla da mostrare né dopo la vittoria.
_Evitare_: pannello missione, tracker

**Sconfitta**:
Non resta in piedi nessun Headquarter; oppure non c'è manodopera né modo di averne (robot, persone che lavorano, giovani che cresceranno, o un edificio attivo e acceso che può far arrivare persone); oppure, dopo l'arrivo dei primi abitanti, non resta nessuno e non si può più far arrivare nessuno, perché mancano le scorte o lo studio non è più possibile; oppure si raggiunge una condizione di sconfitta, come il limite di turni.

**Nuova partita**:
Il comando che lascia la partita in corso e torna alla schermata iniziale per sceglierne un'altra. La partita lasciata, se non è persa, si può riprendere solo finché quella nuova non aggiorna il salvataggio automatico.

**Ricomincia la partita**:
Il comando che riparte dal turno 0, prima dell'atterraggio, con lo stesso sito, gli stessi giacimenti e Nidi alieni, lo stesso carico iniziale e le stesse condizioni (missione e campagna, oppure obiettivi ed eventi scelti). Ciò che è casuale durante la partita può cambiare. La partita lasciata segue le stesse regole di Nuova partita.
_Evitare_: riprova, riavvia

**Musica di sottofondo**:
I brani che accompagnano la schermata iniziale e la partita, in ordine casuale. Volume e pausa sono scelte del giocatore, non della partita.

**Musica del pericolo**:
Il brano che prende il posto della musica di sottofondo quando scoppia un evento della colonia e finché è in corso; se finisce nello stesso turno in cui è cominciato, suona fino al turno dopo. Volume e pausa sono gli stessi.

**Salvataggio automatico**:
La copia della partita in corso che il gioco tiene nel browser e aggiorna a ogni turno; è quella che riprende "Riprendi la partita salvata".
_Evitare_: autosave

**Salvataggio manuale**:
Una copia della partita che il giocatore salva quando vuole in uno dei 5 slot numerati del browser, e che può ricaricare in seguito; caricata, diventa la partita in corso.
_Evitare_: salvataggio rapido, checkpoint

**Salvataggio su file**:
Una copia della partita scaricata come file, da ricaricare anche su un altro computer; non occupa spazio nel browser.
_Evitare_: esportazione

### Coloni

**Carico iniziale**:
Ciò che si sceglie di portare sul pianeta, in quattro categorie con pesi massimi separati: popolazione (capsule criogeniche e unità genetiche), satelliti, materiali (minerali metallici e cristalli) e robot (Lavoratori Robotici e macchinari). Ogni voce ha un peso, uguale in tutte le partite, e quantità minime e massime. In una missione limiti, quantità e voci disponibili li stabilisce chi la crea, che decide anche in quali categorie il giocatore può scegliere.
_Evitare_: navicella (riservato all'obiettivo finale), equipaggiamento

**Kit di atterraggio**:
Ciò che la colonia riceve atterrando: i moduli di base, che non pesano, e il carico iniziale. I satelliti del carico sono già in orbita prima dell'atterraggio; niente cibo.

**Macchinario**:
Una Ruspa, una Scavatrice o una Trivella del carico iniziale.

**Colono**:
Chiunque viva nella colonia e non sia un clone: nato sul pianeta o uscito da una capsula criogenica.

**Colono nato**:
Un colono nato sul pianeta, nell'Asilo.

**Capsula criogenica**:
Un colono adulto ibernato: arriva solo con il carico iniziale, non consuma risorse e non lavora finché il Centro Criogenico non lo risveglia.
_Evitare_: ibernato

**Unità genetica**:
Il materiale da cui l'Impianto di clonazione ottiene un clone; arriva solo con il carico iniziale.
_Evitare_: embrione, DNA

**Clone**:
Un abitante adulto e già istruito ottenuto da un'unità genetica: lavora con un quarto del rendimento di un Lavoratore (1 punto lavoro contro 4), non si ammala, non risente della felicità, mangia la metà di un colono, a fine vita lavorativa muore invece di diventare Pensionato e non conta per la vittoria.
_Evitare_: replicante, colono artificiale

**Centro Criogenico**:
Edificio sotterraneo automatico che, se acceso, fa arrivare fino a 5 coloni adulti ogni 2 turni, una capsula criogenica per colono.
_Evitare_: crio-centro, centro di risveglio

**Impianto di clonazione**:
Edificio sotterraneo automatico che, se acceso, fa arrivare fino a 5 cloni ogni 2 turni, un'unità genetica per clone.
_Evitare_: laboratorio genetico, clonatore

**Arrivo**:
Il momento in cui una o più persone dello stesso tipo (bambini, coloni dalle capsule, cloni) entrano nella colonia da uno stesso edificio. Ogni edificio che fa arrivare persone ne prepara fino a un massimo suo (5 per Asilo, Centro Criogenico e Impianto di clonazione) con il lavoro del suo personale; a preparazione finita arrivano quante più persone possibile: servono capsule o unità genetiche, alloggi, habitat e cibo prodotto ogni turno anche per loro (senza contare le scorte), e per le nascite gli adulti. Ne basta una perché l'arrivo avvenga, poi la preparazione riparte. Se più edifici sono pronti, il posto va prima ai coloni dalle capsule, poi ai cloni, per ultimi ai bambini, che non lavorano. Centro Criogenico, Impianto di clonazione e Asilo hanno ciascuno un interruttore che vale per tutta la colonia: i primi due partono spenti.
_Evitare_: gruppo, arrivo di un gruppo, risveglio (solo per le capsule), spawn

**Generazione**:
Le persone arrivate nello stesso turno: nate, risvegliate dalle capsule o clonate. Invecchiano insieme, ma ognuna procede nell'istruzione per conto suo. I cloni di una generazione muoiono tutti nello stesso turno, alla fine della vita lavorativa; il turno prima la colonia riceve l'avviso di scadenza.
_Evitare_: lotto di cloni, gruppo

**Bambini**, **Studenti**, **Universitari**, **Lavoratori**, **Pensionati**:
Le fasi di vita di una persona, decise dall'età e dall'istruzione; i Lavoratori forniscono manodopera e i Pensionati ne forniscono metà, Studenti e Universitari consumano istruzione.
_Evitare_: Infants, Students, Researchers, Scientists, Retirees; Scienziati, Ricercatori

**Felicità**:
Il grado di soddisfazione dei coloni (istruzione, svago, beni); è un bonus: più è alta, più manodopera forniscono i coloni.
_Evitare_: happiness, morale

**Sussistenza**:
Quanto cibo e aria bastano alla colonia: la più bassa fra la parte del fabbisogno di cibo mangiata e la Qualità dell'aria. Quando scende sotto il pieno di più della Resilienza, i coloni muoiono di fame o soffocati, prima i Pensionati e per ultimi i Bambini; sotto il pieno non nascono bambini.
_Evitare_: sopravvivenza, subsistence, inospitalità

**Qualità dell'aria**:
Quanto l'habitat prodotto basta a riempire d'aria respirabile gli edifici completati e collegati: ne chiedono i condotti e gli edifici con personale, di più quelli grandi come il Parco. Dipende dall'estensione della colonia, non dalle persone; senza aria piena non arriva nessuno.
_Evitare_: atmosfera, ossigeno

**Resilienza**:
La parte della sussistenza che può mancare senza che nessuno muoia: le morti contano solo la mancanza oltre questa soglia.
_Evitare_: tolleranza

**Benessere**:
Quanto alloggi e cure mediche bastano ai coloni; è basso se manca anche solo uno dei due. Per gli alloggi contano anche i cloni, per le cure mediche no. Più è basso, più coloni si ammalano.
_Evitare_: wellness, salute

**Colono malato**:
Un colono che non lavora, non studia e rischia di morire finché non guarisce, da solo o con una cura. I cloni non si ammalano.
_Evitare_: infortunato, invalido

**Cura**:
La guarigione di un colono malato fatta da una Struttura Medica, consumando un Kit Medico: ogni turno ogni Struttura Medica accesa e attiva cura da sola tanti malati quanti ne permette. Il giocatore decide se curare accendendo o spegnendo le singole Strutture Mediche.
_Evitare_: guarigione (che può anche avvenire da sola)

**Popolazione felice**:
L'obiettivo finale di mantenere una popolazione minima di coloni contenti per un numero stabilito di turni consecutivi; i cloni non contano.

**Lancio della navicella**:
L'obiettivo finale di costruire la navicella e lanciarla. Lo Spazioporto produce scafo e motori; il carburante si produce con il propellente. Ogni componente si porta in orbita con un lancio e si piazza sul suo posto della mappa orbitale; quando tutti i posti sono pieni il giocatore assembla e lancia la navicella in un colpo solo, i posti si svuotano e il conto delle navicelle lanciate sale di uno.

**Superintelligenza**:
L'obiettivo finale di completare lo studio Superintelligenza; i suoi passi mostrano la catena di studi e il Mainframe, che produce le unità di calcolo necessarie.

**Terraformazione**:
L'obiettivo finale di accumulare punti di terraformazione con i Terraformatori attivi; i punti non si perdono.
_Evitare_: processore atmosferico

**Coloni contenti**:
I coloni vivi di ogni età, quando la colonia è in piena sussistenza e la felicità è alta; cloni e capsule non contano.

**Nascita**:
L'arrivo di bambini dall'Asilo: ogni Asilo a pieno personale ne prepara fino a 5 ogni 2 turni. Serve la piena sussistenza, e in un turno nasce al massimo un bambino ogni 2 adulti, contando tutti gli Asili.

**Adulti**:
Lavoratori e cloni, anche malati: il conteggio che decide se l'Asilo può far nascere bambini.
_Evitare_: popolazione adulta (comprende i Pensionati)

**Lavoratori attivi**:
I Lavoratori sani, senza cloni: il numero mostrato nella Barra della colonia.
_Evitare_: forza lavoro, occupati

**Lavoratori potenziali**:
Chi lavora o potrà lavorare senza nuovi arrivi: Lavoratori, Pensionati e cloni anche malati, e i giovani che cresceranno. Senza lavoratori potenziali né robot né modo di far arrivare persone, la partita è persa.
_Evitare_: riserva di manodopera

**Mortalità naturale**:
La morte per vecchiaia dei Pensionati, rallentata dalle cure mediche.

### Lavoro

**Manodopera**:
Il lavoro disponibile in un turno, in punti lavoro: 4 per Lavoratore, 4 per RoboWorker, 2 per Pensionato, 1 per clone; la felicità aumenta solo quella di Lavoratori e Pensionati. Cantieri e produzione usano prima quella dei robot, gli edifici con personale solo quella di Lavoratori, Pensionati e cloni. Non si accumula tra un turno e l'altro.
_Evitare_: workforce, work unit, forza lavoro

**Punti lavoro**:
L'unità di misura della manodopera e della durata di costruzioni e produzioni. Un cantiere riceve al massimo 4 punti a turno (un Lavoratore a tempo pieno); il suo costo è indicato per 4 punti e si paga in proporzione ai punti ricevuti. Una produzione invece avanza come uno studio: di un punto ogni volta che il suo costo per punto, manodopera compresa, si può pagare.
_Evitare_: turni di lavoro, ore uomo

**RoboWorker**:
Robot lavoratore che fornisce manodopera robotica e occupa spazio nel magazzino robotico.
_Evitare_: roboticsWorker, worker, Robo-Worker

**Deterioramento dei robot**:
L'usura che ogni robot accumula lavorando, fino alla fine della sua durata, quando va fuori uso e va sostituito; è una delle sfide della fase di preparazione.
_Evitare_: degrado, rottura

### Costruzione e ricerca

**Edificio automatico**:
Edificio che funziona con la sola energia, senza personale; è ciò che si costruisce nella fase di preparazione.

**Edificio con personale**:
Edificio che a ogni turno richiede manodopera di Lavoratori o cloni per funzionare (laboratori, istruzione, cure mediche, svago, industrie specializzate): 4 punti per ogni addetto; con meno punti il suo rendimento scende in proporzione, senza nessun punto è fermo. I robot non possono farne il personale.
_Evitare_: edificio presidiato

**Edificio a riposo**:
Laboratorio o industria che in questo turno non lavora perché ciò che produce non serve né agli studi e alle produzioni in coda né agli edifici accesi e collegati: non consuma energia né personale.
_Evitare_: edificio spento, in pausa

**Casella rivelata**:
Una casella di cui la colonia vede morfologia e risorse. In superficie lo sono tutte fin dall'inizio; nel sottosuolo e in profondità una casella resta nascosta finché la Scavatrice Robotica o un condotto verticale completato non la rivelano. Rivelare mostra ciò che c'era già dalla creazione della partita. Su una casella nascosta non si piazza nulla, tranne la parte di sotto di un condotto verticale, che è ciò che la rivela.
_Evitare_: casella scoperta, casella visibile, nebbia

**Risorsa**:
Un elemento speciale di una casella del sito, in uno strato: un giacimento (metallo, minerali, radioattivi), una fumarola, un punto di interesse, un Nido alieno o una risorsa speciale. Una casella ha al massimo una risorsa, contando tutti gli strati. Alcuni edifici vanno piazzati su una risorsa di un certo tipo.
_Evitare_: elemento della mappa

**Risorsa speciale**:
Risorsa che non nasce con il sito: la piazza chi crea una missione, su una casella scelta, visibile fin dall'inizio o da scoprire come un giacimento. Serve come requisito per costruire un edificio specifico, che senza di essa non si può piazzare. Non esiste nella partita libera.
_Evitare_: risorsa unica, risorsa di missione

**Scalo orbitale**:
Il gruppo di posti della mappa orbitale dove si piazzano i componenti della navicella. Ha coordinate fisse nei dati della mappa orbitale e si apre quando si completa il primo Spazioporto.
_Evitare_: cantiere spaziale (cantiere è l'edificio in costruzione)

**Risorsa segnaposto**:
Risorsa della mappa orbitale che segna un posto: un posto di un'orbita o il posto di un componente della navicella. Satelliti e componenti la richiedono per essere piazzati, come un edificio richiede una fumarola.
_Evitare_: slot, cella orbitale

**Strato**:
Uno dei tre piani del sito, dall'alto in basso: superficie, sottosuolo, profondità. Ogni casella esiste in tutti e tre.
_Evitare_: livello, layer, piano

**Parte** (di un edificio):
Una casella occupata da un edificio, con la sua immagine e la sua posizione rispetto al punto di piazzamento, anche in uno strato diverso. Ogni edificio ha almeno una parte.
_Evitare_: pezzo, tile

**Edificio esteso**:
Edificio con più parti, su più caselle, su più strati o entrambe le cose (per esempio lo Spazioporto o un condotto che scende di strato). È un solo edificio: si costruisce, lavora e viene distrutto tutto insieme.
_Evitare_: edificio multiplo, edificio composto

**Condotto verticale**:
Edificio esteso con una parte in uno strato e una nello strato sotto, che collega i due strati. È l'unico edificio da cui si passa all'altro strato cliccandolo: dalla parte di sopra si scende, da quella di sotto si sale. Completato, rivela le caselle intorno alla parte di sotto.
_Evitare_: condotto di discesa, condotto di salita (sono le sue due parti), ascensore

**Dispiegamento**:
Gli edifici che un edificio piazza quando viene completato, ciascuno in una posizione fissata rispetto a esso: il Modulo d'Atterraggio dispiega i moduli di base e i loro condotti. Gli edifici dispiegati nascono come cantieri e poi sono edifici indipendenti. Lo spazio per tutti si controlla quando si piazza l'edificio che li dispiega.
_Evitare_: generazione, spawn

**Edificio indistruttibile**:
Edificio che non si danneggia, non invecchia, non viene distrutto dagli eventi e non risulta mai scollegato: il Centro di Comando e il Modulo Cargo.
_Evitare_: edificio bloccato, congelato

**Punto di piazzamento**:
La casella scelta dal giocatore per piazzare un edificio. Se l'edificio richiede una risorsa, deve trovarsi lì, anche se l'edificio è esteso; tutte le altre parti devono essere libere da ostacoli (altri edifici, risorse), e quelle nello strato più alto dell'edificio richiedono terreno spianato quando l'edificio lo richiede.
_Evitare_: origine, ancora

**Macerie**:
Ciò che resta di un edificio distrutto, sulle sue caselle: non lavorano, non si riparano e non ci si costruisce sopra finché una Ruspa non le toglie, lasciando il terreno spianato. Diverse dalle rovine di un punto di interesse.
_Evitare_: rovine, detriti

**Ciclo di vita dell'edificio**:
I passaggi di un edificio: piazzamento (si apre il cantiere), completamento, distruzione. Alcuni edifici fanno qualcosa in uno di questi passaggi, come il Modulo d'Atterraggio al completamento.
_Evitare_: eventi dell'edificio (gli eventi sono imprevisti)

**Unità di ricerca**:
Ciò che i laboratori producono per far avanzare gli studi, di un tipo legato al laboratorio (superficie, sottosuolo, profondità, automatica, medica, e le versioni avanzate). Ogni punto di uno studio costa una certa quantità di unità di uno o più tipi; il tipo decide quali laboratori possono far avanzare quello studio.
_Evitare_: punti ricerca, unità di struttura

**Avanzamento delle code**:
A ogni turno gli elementi della coda di ricerca e della coda di produzione avanzano in ordine, ciascuno di tanti punti quante volte riesce a pagare il suo costo per punto con ciò che resta, senza limite per turno: con un solo studio in coda e quattro laboratori adatti, lo studio avanza quattro volte tanto.
_Evitare_: punti per turno (vale solo per i cantieri)

**Lista di produzione**:
La coda di produzione: tutte le ricette sbloccate, nell'ordine scelto dal giocatore, ciascuna con la quantità di pezzi da produrre. Una ricetta a quantità zero resta nella lista ma non lavora; una ricetta appena sbloccata entra in fondo.
_Evitare_: coda di costruzione, ordini

**Ricetta**:
Ciò che la colonia sa produrre in un'industria: un robot, un satellite, un materiale o un bene, con i punti e il costo per punto di un pezzo. La sblocca uno studio.
_Evitare_: progetto, schema

**Pezzo**:
Ciò che una ricetta dà quando arriva ai suoi punti: il prodotto con i suoi scarti. Un pezzo finito che non trova posto, nemmeno per i soli scarti, resta fermo nella lista finché il posto non c'è.
_Evitare_: lotto, unità (le unità sono dei laboratori e delle industrie)

**Unità di produzione**:
Ciò che le industrie producono per far avanzare le ricette: unità standard dall'Industria, unità chimiche dall'Industria chimica, unità di scalo dallo Spazioporto. Ogni ricetta chiede quelle del suo tipo; non c'è un'unità di produzione generica.
_Evitare_: punti produzione

**Studio completato**:
Uno studio terminato; è ciò che sblocca edifici e produzioni ed è requisito di altri studi. Con le scoperte forma tutta la conoscenza della colonia.
_Evitare_: teoria, tecnologia

**Scoperta**:
Un fatto che la colonia conosce senza averlo studiato: un tipo di risorsa visto per la prima volta, un Nido alieno trovato, una voce del carico iniziale, una conoscenza data all'atterraggio. Può essere requisito di uno studio.
_Evitare_: teoria, conoscenza di base

**Rendimento**:
Quanto lavora un edificio in un turno, da 0 a 1: il valore più basso fra la parte di personale che ha e la parte disponibile di ogni materiale che consuma, energia compresa. Consumo, produzione e scarti sono moltiplicati per il rendimento; a 0 l'edificio è fermo.
_Evitare_: efficienza, resa, percentuale di lavoro

**Edificio scollegato**:
Edificio o cantiere che non è collegato da condotti a nessun Headquarter: non lavora, non avanza e si danneggia a ogni turno finché non viene ricollegato o distrutto.
_Evitare_: edificio isolato, orfano

**Priorità**:
Un numero fisso per ogni tipo di edificio, deciso nei dati, che ordina gli edifici solo quando precedenza e ordine fra produttori e consumatori non bastano (pari merito e cicli).
_Evitare_: precedenza (che sceglie il giocatore)

**Precedenza**:
L'ordine in cui edifici, cantieri, coda di produzione e coda di ricerca ricevono ciò che serve per lavorare (personale, robot, manodopera, energia, materiali), in un solo passaggio: prima Alta, poi Normale (predefinita), poi Bassa; a pari precedenza chi produce un materiale lavora prima di chi lo consuma, e ciò che produce è subito disponibile per chi viene dopo. Un edificio che rifornisce qualcuno con precedenza più alta lavora con quella precedenza. Il giocatore la sceglie per ogni edificio, cantiere e coda.
_Evitare_: priorità (riservato all'ordine fisso dei tipi di edificio), precedenza del personale

**Costo per turno di cantiere**:
I materiali che un cantiere consuma a ogni turno di lavoro; se mancano, il cantiere resta fermo quel turno.
_Evitare_: costo di costruzione (inteso come costo una tantum)

**Impianto a Microonde**:
Centrale che riceve energia da un Satellite a Microonde in orbita: ogni impianto in funzione ne usa uno, e quelli senza satellite restano fermi.
_Evitare_: centrale solare, ripetitore

**Satellite**:
Oggetto prodotto dalla colonia e lanciato in orbita piazzandolo sulla mappa orbitale, su un posto della sua orbita; in orbita ha una durata in turni, poi si esaurisce, sparisce e libera il posto, con un avviso qualche turno prima. Tipi: a microonde, minerario, minerario avanzato, termico avanzato.
_Evitare_: sonda

**Orbita**:
Gli spazi limitati in cui stanno i satelliti, ciascuna con il suo anello sulla mappa orbitale: l'orbita a microonde, per i satelliti a microonde, con un numero di posti che decide la partita; l'orbita di osservazione, con due posti fissi, il posto minerario e il posto termico.

**Posto minerario**:
Il posto fisso dell'orbita di osservazione per un satellite minerario: uno solo alla volta, il minerario o il minerario avanzato, quindi si sceglie se rilevare metallo e minerale o i giacimenti radioattivi.
_Evitare_: slot minerario

**Posto termico**:
Il posto fisso dell'orbita di osservazione per il satellite termico avanzato, che rileva le fumarole.
_Evitare_: slot termico

**Mappa orbitale**:
La seconda mappa della partita, con lo spazio intorno al pianeta: il pianeta al centro, le stelle intorno e i posti dove si piazzano satelliti e componenti della navicella. Si guarda e si usa come il sito, ma non ha strati, spianatura né caselle nascoste.
_Evitare_: strato spaziale, mappa dello spazio

**Lancio**:
Il flusso prodotto dai Silos di Lancio attivi, uno a turno ciascuno: piazzare qualcosa sulla mappa orbitale, o un Modulo d'Atterraggio Automatizzato sul sito, ne consuma uno, insieme al propellente necessario.
_Evitare_: slot di lancio

**Propellente**:
Il materiale che ogni lancio consuma; serve anche a produrre il carburante della navicella.
_Evitare_: carburante (è il componente della navicella)

**Giacimento conosciuto**:
Un giacimento che la colonia ha scoperto da sé: nel sottosuolo e in profondità quando la sua casella è stata rivelata, in superficie quando è entro 10 caselle da un edificio della colonia. Resta sempre sulla minimappa.

**Giacimento rilevato**:
Un giacimento non ancora conosciuto che un satellite di osservazione in orbita mostra sulla minimappa; sparisce quando il satellite si esaurisce.

**Satellite a Microonde**:
Satellite che alimenta un Impianto a Microonde.

**Satellite di osservazione**:
Satellite minerario (giacimenti di metallo e minerali), minerario avanzato (radioattivi) o termico avanzato (fumarole): mostra i giacimenti del suo tipo sulla minimappa.
_Evitare_: satellite spia, sonda

**Silos di Lancio**:
Edificio di superficie che produce un lancio a turno, con cui si piazzano satelliti e componenti della navicella sulla mappa orbitale e il Modulo d'Atterraggio Automatizzato sul sito.
_Evitare_: rampa, base di lancio

**Modulo d'Atterraggio Automatizzato**:
Modulo prodotto dalla colonia e piazzato con un lancio su un altro punto del sito, dove fonda un avamposto.

**Avamposto**:
Una seconda base della stessa colonia, con un proprio Headquarter e una propria rete di condotti, che ne decide collegamento e manutenzione; condivide con la colonia energia, materiali, ricerca e popolazione.
_Evitare_: seconda colonia, colonia automatica

**Centro di ricerca automatico**:
Edificio di superficie che conduce senza coloni le ricerche necessarie a rendere la colonia abitabile.
_Evitare_: laboratorio robotico

**Centro di ricerca medico**:
Laboratorio di superficie con personale, l'unico che produce unità di ricerca mediche, necessarie agli studi medici (Virus, Triage, Patogeno alieno, Vaccino); produce anche unità di ricerca di superficie, utili agli altri studi.
_Evitare_: laboratorio medico, ospedale

**Nucleo di risposta epidemie**:
Edificio che, finché è attivo, dimezza la propagazione di un'epidemia: servono due contagiati per infettare un colono sano. Più nuclei non si sommano.

**Trivella**:
Edificio automatico delle profondità che estrae piccole quantità di metallo e minerali senza bisogno di una risorsa sotto di sé.
_Evitare_: miniera profonda, perforatrice

**Studio di base**:
Studio già completato a inizio partita, che sblocca gli edifici e le ricette disponibili dall'atterraggio (Ingegneria civile, Supporto vitale…). Una missione può renderlo solo disponibile o rimuoverlo.

**Stato iniziale dello studio**:
Come uno studio si trova a inizio partita: completato, disponibile o rimosso. I dati ne danno uno predefinito, la missione può cambiarlo. Un edificio che esiste solo in alcune missioni, come la Trivella, ha il suo studio rimosso di base.
_Evitare_: edificio a inclusione, edificio opzionale

### Robot di cantiere

**RoboMiner**:
Robot che avvia una miniera su una risorsa; si consuma aprendo la miniera, mentre RoboDozer e RoboDigger si riutilizzano finché non si usurano.
_Evitare_: miner, minatore

**Robot Esploratore**:
Veicolo che si manda a un punto di interesse: parte dall'Headquarter più vicino, viaggia 2 caselle a turno (1 sul terreno impervio o inaccessibile), resta 3 turni sul punto di interesse e torna indietro; al rientro il punto di interesse è esplorato e la colonia ne ottiene il contenuto. Si riutilizza.
_Evitare_: esploratore (da solo), rover, sonda

**Punto di interesse**:
Risorsa di superficie, visibile fin dall'inizio, che si esplora con il Robot Esploratore e dà materiali o studi completati. Le regole sono le stesse per tutti; cambia solo l'aspetto. Una missione può dargli nome, testo e contenuto propri e chiedere di esplorarne un certo numero.
_Evitare_: rovina, reperto, sito archeologico

**Aspetto del punto di interesse**:
Ciò che un punto di interesse sembra (rovine aliene, carcasse congelate, relitti di astronavi, meteoriti...): decide solo immagine e nome predefinito. Ogni tipo di pianeta ha il suo aspetto predefinito; una missione può sceglierne un altro.
_Evitare_: tipo di rovina

### Materiali

**Magazzino**:
Lo spazio comune per ciò che il giocatore crea esplicitamente in produzione (Kit Medici, Beni) e per gli scarti di quelle produzioni; robot e satelliti stanno nelle Rimesse, i materiali radioattivi nelle Aree di Stoccaggio.
_Evitare_: deposito, scorta

**Scorta interna**:
La piccola riserva che un edificio conserva di ciò che produce da solo (minerali, cibo, semilavorati); conta per tutta la colonia finché l'edificio esiste, anche se è fermo o a riposo. Ciò che non trova posto va perso.
_Evitare_: deposito interno, magazzino

**Rimessa**:
Lo spazio dei robot, dei satelliti non ancora lanciati e dei Moduli d'Atterraggio Automatizzati. Un robot occupa il suo posto anche mentre lavora, come un parcheggio riservato, e lo libera solo quando va fuori uso o si consuma; un satellite lo libera quando viene lanciato.
_Evitare_: garage, hangar, magazzino robotico

**Flusso**:
Un materiale che si produce e si consuma nello stesso turno e non si conserva mai: manodopera, unità di controllo, unità di riparazione e simili. L'energia non è un flusso: si conserva, ma solo nei Condensatori.
_Evitare_: risorsa temporanea, materiale non accumulabile

**Unità di controllo**:
Il flusso che permette ai robot di lavorare: ogni robot al lavoro ne usa una a ogni turno, e senza unità libere non si manda al lavoro un nuovo robot. Le producono gli edifici di comando.
_Evitare_: controller, punti comando

**Semilavorati**:
I materiali prodotti dagli edifici per altre lavorazioni: Barre di Ferro, unità farmaceutiche e unità per beni.
_Evitare_: intermedi, componenti

**Deposito**:
Edificio di profondità che aumenta la scorta interna di ogni semilavorato.
_Evitare_: magazzino profondo

**Scarti**:
Materiali di risulta delle produzioni (scarti di fusione, tossici, radioattivi) che occupano il magazzino o le Aree di Stoccaggio; quelli di fusione e tossici si smaltiscono, quelli radioattivi si possono solo stoccare.
_Evitare_: waste, rifiuti

### Eventi

**Evento**:
Un fatto imprevisto che colpisce la colonia: parte da un innesco, dura alcuni turni o avviene in un istante, e agisce con i suoi effetti.
_Evitare_: incidente generico, accadimento

**Evento duraturo**:
Un evento che resta in corso per alcuni turni e agisce a ogni turno (Disgelo, Terremoto, Tempesta di sabbia, Tempesta elettromagnetica, Brillamento solare, Epidemia, Epidemia aliena, Sciopero). Finché è in corso non può ripartire.

**Evento istantaneo**:
Un evento che avviene e finisce nello stesso turno (Fuga radioattiva, Fusione del nocciolo, Eruzione di profondità).

**Innesco**:
Ciò che fa partire un evento: una probabilità per turno, che vale finché alcune condizioni sono vere. Le condizioni sono misure confrontate con un valore, come negli obiettivi; possono essere nascoste o visibili, e quelle visibili il giocatore le segue come un conto alla rovescia. Un evento può essere previsto una sola volta per partita.
_Evitare_: trigger, causa

**Effetto** (di un evento):
Una delle azioni, da un elenco fisso, con cui un evento agisce: cambiare un modificatore ambientale, danneggiare edifici, fermarne alcuni, distruggere tutto in un raggio, cambiare la morfologia, uccidere persone, diffondere una malattia, avviare un altro evento alla fine.
_Evitare_: conseguenza, danno (che è solo uno degli effetti)

**Selettore**:
Il modo in cui un evento, una condizione o un obiettivo indica un gruppo di edifici o di risorse attraverso le loro caratteristiche (strato, personale, cosa consumano o producono, categoria, tipo di risorsa) invece che per nome. Solo gli obiettivi delle missioni possono indicare un edificio per nome.
_Evitare_: filtro, tag

**Rischio**:
Quanto un edificio è esposto agli eventi istantanei che lo prendono di mira, 1 se non indicato: la probabilità di questi eventi si moltiplica per la somma del rischio degli edifici selezionati, e il bersaglio si sceglie in proporzione al rischio. Un edificio ha un solo rischio, che vale per tutti gli eventi che lo prendono di mira; una versione avanzata può averlo più basso.
_Evitare_: pericolosità, instabilità

**Modificatore ambientale**:
Una caratteristica del pianeta da 0 a 100, dove 50 è normale: attività vulcanica, attività sismica, ionosfera, troposfera, criosfera, biosfera. Il tipo di pianeta ne dà i valori, che pianeta, sito o missione possono cambiare. Agisce in proporzione al suo valore su tre cose: l'abbondanza delle risorse legate a esso, la probabilità degli eventi legati a esso e la produzione degli edifici che ne dipendono. Gli eventi possono cambiarlo per alcuni turni.
_Evitare_: parametro del pianeta, clima

Nella partita libera ogni evento standard si può spegnere alla creazione; una missione può spegnere gli eventi standard, cambiarne i parametri o aggiungerne di propri.

**Nido alieno**:
Risorsa aliena nascosta nel sottosuolo, tanto più frequente quanto più alta è la biosfera; finché ce n'è uno conosciuto e non contenuto può scoppiare l'Epidemia aliena, e la sua scoperta rende possibili gli studi sul patogeno alieno.
_Evitare_: alveare, covo

**Struttura di contenimento**:
Edificio che richiede un Nido alieno come risorsa: un Nido con un edificio sopra è contenuto e non causa epidemie.
_Evitare_: gabbia, sigillo

**Epidemia**:
Malattia contagiosa che può scoppiare in una colonia numerosa con benessere basso: i malati ne contagiano altri a ogni turno finché dura; alla fine, per altrettanti turni, i malati guariscono più facilmente. I cloni sono immuni.
_Evitare_: pandemia, infezione

**Epidemia aliena**:
Come l'Epidemia, ma causata da un Nido alieno conosciuto e non contenuto, più probabile con biosfera alta; lo studio Vaccino ne ferma il contagio.
_Evitare_: patogeno alieno (che è il nome degli studi)

**Vaccino**:
Lo studio che ferma il contagio dell'Epidemia aliena; compare quando si scopre un Nido alieno e si completa in pochi turni.

**Triage**:
Lo studio che dimezza per sempre la probabilità che i coloni si ammalino.

**Disgelo**:
Evento duraturo: il ghiaccio si scioglie e allaga la profondità, e gli edifici di quello strato si fermano finché dura.
_Evitare_: alluvione, inondazione

**Terremoto**:
Evento duraturo: danneggia gli edifici di tutti gli strati in proporzione alla sua intensità e può distruggerne alcuni; più probabile con attività sismica alta.
_Evitare_: sisma, scossa

**Tempesta di sabbia**:
Evento duraturo: danneggia lievemente gli edifici di superficie e abbassa la ionosfera, disturbando le comunicazioni con i satelliti.
_Evitare_: tempesta, uragano

**Tempesta elettromagnetica**:
Evento duraturo: alza la troposfera, e gli edifici che ne dipendono, come le Bobine Elettrostatiche, producono di più.

**Brillamento solare**:
Evento duraturo: porta la ionosfera a 0, e la capacità di controllo dei centri robotici si azzera finché dura.
_Evitare_: tempesta solare

**Sciopero**:
Evento duraturo: una parte degli edifici con personale si ferma.
_Evitare_: protesta, ribellione

**Fuga radioattiva**:
Evento istantaneo: muore un certo numero di persone.

**Fusione del nocciolo**:
Evento istantaneo: un reattore esplode e distrugge gli edifici in un raggio intorno a sé.
_Evitare_: esplosione nucleare, meltdown

**Eruzione di profondità**:
Evento istantaneo: intorno a una fumarola gli edifici in un raggio vengono distrutti e il terreno diventa impervio; più probabile con attività vulcanica alta.
_Evitare_: eruzione vulcanica
