/**
 * I suoni (docs/ui/ui.md, "Suoni"): per ora solo la musica di sottofondo, nel menù e in partita, in ordine casuale.
 * Volume e pausa li decide il giocatore; questo è il solo modulo che decide cosa suona.
 * I brani sono in sounds/music/, elencati in data/music.json; senza brani il pulsante Musica è spento.
 */

/**
 * @param {string[]} tracks i file dei brani, in sounds/music/
 * @param {() => number} random un numero in [0, 1), per l'ordine
 */
export function createMusic(tracks, random = Math.random)
{
	const audio = typeof Audio === "undefined" ? null : new Audio();
	let playing = false;
	const listeners = new Set();
	const playNext = () =>
	{
		audio.src = `sounds/music/${tracks[Math.floor(random() * tracks.length)]}`;
		// Un browser che non lascia suonare prima di un clic del giocatore: si riprova al prossimo clic su Musica.
		audio.play().catch(() => { playing = false; listeners.forEach((listener) => listener()); });
	};
	audio?.addEventListener("ended", playNext);
	return {
		/** Se ci sono brani da suonare. */
		available: tracks.length > 0 && audio !== null,
		isPlaying: () => playing,
		/** Suona o mette in pausa. */
		toggle()
		{
			if(!this.available)
			{
				return;
			}
			playing = !playing;
			if(playing)
			{
				playNext();
			}
			else
			{
				audio.pause();
			}
			listeners.forEach((listener) => listener());
		},
		/** Chiama `listener` quando la musica parte o si ferma. @returns la funzione che smette di ascoltare */
		onChange(listener)
		{
			listeners.add(listener);
			return () => listeners.delete(listener);
		}
	};
}

/** Il pulsante Musica: acceso se la musica suona, spento se non ci sono brani. @returns {{ element: HTMLElement, remove: () => void }} */
export function musicButton(music, getText, className, icons = null)
{
	const button = document.createElement("button");
	button.className = className;
	const update = () =>
	{
		button.disabled = !music.available;
		button.classList.toggle("pressed", music.isPlaying());
		// Con le icone (la barra della partita) il nome resta nel suggerimento.
		if(icons)
		{
			button.style.backgroundImage = `url("${music.isPlaying() ? icons.on : icons.off}")`;
		}
		else
		{
			button.textContent = getText("music");
		}
		button.title = getText(music.available ? (music.isPlaying() ? "musicPause" : "musicPlay") : "musicNone");
	};
	button.addEventListener("click", () => music.toggle());
	const stop = music.onChange(update);
	update();
	return { element: button, remove: () => { stop(); button.remove(); } };
}
