# Trenings-timer

En enkel React + Vite webapp for fullskjerm treningsintervaller med WAV-lyder og norsk tale.

## Kom i gang

```bash
npm install
npm run dev
```

Åpne adressen Vite viser i terminalen, vanligvis `http://localhost:5173`.

For å teste produksjonsbygg:

```bash
npm run build
npm run preview
```

## Bruk

1. Juster eventuelt `Innstillinger` før start. Valgene lagres i nettleseren.
2. Trykk `Aktiver lyd` først. Nettlesere krever vanligvis en brukerhandling før lyd og tale kan spille.
3. Trykk `Start`.
4. Bruk `Pause`, `Fortsett` og `Reset` etter behov.
5. Trykk `Fullskjerm` i appen for vanlig browser-fullskjerm.

Når timeren kjører, prøver appen å bruke Screen Wake Lock API for å holde skjermen våken. På enkelte telefoner kan strømsparing, lavt batteri eller nettleserbegrensninger likevel overstyre dette.

## Programmer

- `Onsdag`: 3 runder, 10 intervaller, 40 sekunder aktivitet og 20 sekunder pause mellom hver aktivitet. Etter hver runde kommer 40 sekunder ekstra pause. Til slutt kommer 180 sekunder avspenning.
- `Fredag`: 4 runder, 8 intervaller, 30 sekunder aktivitet og 20 sekunder pause mellom hver aktivitet. Etter hver runde kommer 70 sekunder ekstra pause. Til slutt kommer 180 sekunder avspenning.
- `Søndag`: 5 runder, 5 intervaller, ellers lik Onsdag.

Oppstart er 30 sekunder i alle programmer.

## Program

- 30 sekunder oppstart
- 3 runder
- 10 intervaller per blokk
- 40 sekunder aktivitet
- "Halvveis" når jobbeperioden faktisk er halvveis
- norsk talenedtelling: "5, 4, 3, 2, 1" de siste 5 sekundene av arbeid
- 20 sekunder pause
- 40 sekunder ekstra pause etter hver runde
- gong-gong før 180 sekunder avspenning
- ferdig-skjerm og norsk tale: "Treningen fullført"

## Endre timeren

Alle hovedverdier ligger i `src/config.js`:

```js
export const timerConfig = {
  startupSeconds: 30,
  blocks: 3,
  intervalsPerBlock: 10,
  workSeconds: 40,
  pauseSeconds: 20,
  drinkBreakSeconds: 40,
  relaxationSeconds: 180,
};
```

Lyd og norsk tekst-til-tale ligger i `src/audio.js`, og rekkefølgen på programmet bygges i `src/timerPlan.js`.

Appen bruker WAV-filene `ding.wav`, `horn.wav` og `gong.wav` fra prosjektroten. Foreløpig spilles `ding.wav` ved start av hver jobbeperiode og `gong.wav` når avslapning starter. `horn.wav` er lagt inn i lydmodulen, men brukes ikke i standardflyten akkurat nå.

På mobil er genererte talefiler mer stabilt enn nettleserens `SpeechSynthesis`. Disse norske talefilene ligger i prosjektet:

```text
public/voice/halfway.wav
public/voice/count-5.wav
public/voice/count-4.wav
public/voice/count-3.wav
public/voice/count-2.wav
public/voice/count-1.wav
public/voice/done.wav
```

Disse brukes for `Halvveis`, `5`, `4`, `3`, `2`, `1` og `Treningen fullført`. Hvis en fil mangler, faller appen tilbake til `SpeechSynthesis`.

## Publisering på GitHub Pages

Prosjektet har en ferdig GitHub Actions-workflow i `.github/workflows/pages.yml`.

Når repoet ligger på GitHub:

1. Gå til `Settings` -> `Pages`.
2. Under `Build and deployment`, velg `Source: GitHub Actions`.
3. Push til `main`.
4. GitHub bygger appen og publiserer `dist`.

Appen fungerer på GitHub Pages fordi Vite er satt opp med relativ `base` i `vite.config.js`.

## Fullskjerm og kioskmodus

Vanlig fullskjerm:

- Start appen med `npm run dev`.
- Åpne `http://localhost:5173` i Chrome.
- Trykk `Fullskjerm` i appen, eller bruk Chrome sin fullskjermmodus.

Chrome kioskmodus på macOS:

```bash
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --kiosk http://localhost:5173
```

Chrome kioskmodus på Raspberry Pi/Linux:

```bash
chromium-browser --kiosk --autoplay-policy=no-user-gesture-required http://localhost:5173
```

Hvis Raspberry Pi viser appen fra en annen maskin på nettverket, start Vite med `npm run dev` og bruk IP-adressen til maskinen som kjører appen, for eksempel:

```text
http://192.168.1.50:5173
```

Vite-konfigurasjonen bruker `--host 0.0.0.0`, slik at appen kan nås fra andre enheter på samme nettverk.
