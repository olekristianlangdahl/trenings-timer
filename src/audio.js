let audioContext;
let isAudioReady = false;
let preferredVoice;
let isSpeechPrimed = false;

const activeUtterances = new Set();

const soundFiles = {
  ding: new URL('../ding.wav', import.meta.url).href,
  horn: new URL('../horn.wav', import.meta.url).href,
  gong: new URL('../gong.wav', import.meta.url).href,
};

const speechFiles = {
  halvveis: `${import.meta.env.BASE_URL}voice/halfway.wav`,
  '1': `${import.meta.env.BASE_URL}voice/count-1.wav`,
  '2': `${import.meta.env.BASE_URL}voice/count-2.wav`,
  '3': `${import.meta.env.BASE_URL}voice/count-3.wav`,
  '4': `${import.meta.env.BASE_URL}voice/count-4.wav`,
  '5': `${import.meta.env.BASE_URL}voice/count-5.wav`,
  'treningen fullført': `${import.meta.env.BASE_URL}voice/done.wav`,
};

const audioElements = new Map();

function getAudioContext() {
  if (!audioContext) {
    const Context = window.AudioContext || window.webkitAudioContext;
    audioContext = new Context();
  }
  return audioContext;
}

function tone({ frequency, startTime, duration, type = 'sine', gain = 0.18 }) {
  const context = getAudioContext();
  if (context.state === 'suspended') {
    context.resume().catch(() => {});
  }
  const oscillator = context.createOscillator();
  const envelope = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startTime);
  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.exponentialRampToValueAtTime(gain, startTime + 0.02);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  oscillator.connect(envelope);
  envelope.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.03);
}

export async function activateAudio() {
  const context = getAudioContext();
  isAudioReady = true;
  loadNorwegianVoice();
  preloadSoundFiles();
  preloadSpeechFiles();
  primeSpeechSynthesis();

  if (context.state === 'suspended') {
    await Promise.race([
      context.resume().catch(() => {}),
      new Promise((resolve) => {
        window.setTimeout(resolve, 350);
      }),
    ]);
  }

  playPling();
}

export function canPlayAudio() {
  return isAudioReady;
}

export function playPling() {
  if (!isAudioReady) return;

  playSoundFile('ding').then((didPlay) => {
    if (didPlay) return;

    const now = getAudioContext().currentTime;
    [0, 0.16, 0.32].forEach((offset) => {
      tone({
        frequency: 1046.5,
        startTime: now + offset,
        duration: 0.12,
        type: 'triangle',
        gain: 0.2,
      });
    });
  });
}

export function playTuut() {
  if (!isAudioReady) return;

  playSoundFile('horn').then((didPlay) => {
    if (didPlay) return;

    const now = getAudioContext().currentTime;
    tone({
      frequency: 220,
      startTime: now,
      duration: 0.45,
      type: 'square',
      gain: 0.13,
    });
  });
}

export function playGong() {
  if (!isAudioReady) return;

  playSoundFile('gong').then((didPlay) => {
    if (didPlay) return;

    const now = getAudioContext().currentTime;
    [196, 247, 392].forEach((frequency, index) => {
      tone({
        frequency,
        startTime: now + index * 0.16,
        duration: 1.8,
        type: 'sine',
        gain: 0.16 - index * 0.03,
      });
    });
  });
}

function preloadSoundFiles() {
  Object.entries(soundFiles).forEach(([name, src]) => {
    preloadAudioElement(name, src);
  });
}

function preloadSpeechFiles() {
  Object.entries(speechFiles).forEach(([name, src]) => {
    preloadAudioElement(`speech:${name}`, src);
  });
}

function preloadAudioElement(name, src) {
  if (audioElements.has(name)) return;

  const audio = new Audio(src);
  audio.preload = 'auto';
  audioElements.set(name, audio);
}

async function playSoundFile(name) {
  const audio = audioElements.get(name);
  if (!audio) return false;

  try {
    audio.currentTime = 0;
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

function getSpeechFileKey(text) {
  return text.trim().toLowerCase();
}

function loadNorwegianVoice() {
  if (!('speechSynthesis' in window)) return undefined;

  const voices = window.speechSynthesis.getVoices();
  const norwegianVoices = voices.filter((voice) => {
    const lang = voice.lang.toLowerCase();
    const name = voice.name.toLowerCase();
    return (
      lang === 'nb-no' ||
      lang === 'no-no' ||
      lang === 'nn-no' ||
      lang.startsWith('nb') ||
      lang.startsWith('no') ||
      lang.startsWith('nn') ||
      name.includes('norsk') ||
      name.includes('norwegian')
    );
  });

  preferredVoice =
    norwegianVoices.find((voice) => voice.lang.toLowerCase() === 'nb-no') ||
    norwegianVoices.find((voice) => voice.name.toLowerCase().includes('nora')) ||
    norwegianVoices.find((voice) => voice.name.toLowerCase().includes('norsk')) ||
    norwegianVoices[0] ||
    preferredVoice;

  return preferredVoice;
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = loadNorwegianVoice;
}

function createNorwegianUtterance(text, { volume = 1 } = {}) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = preferredVoice || loadNorwegianVoice();
  utterance.lang = utterance.voice?.lang || 'nb-NO';
  utterance.rate = 0.98;
  utterance.pitch = 1;
  utterance.volume = volume;
  utterance.onend = () => activeUtterances.delete(utterance);
  utterance.onerror = () => activeUtterances.delete(utterance);
  activeUtterances.add(utterance);

  return utterance;
}

function primeSpeechSynthesis() {
  if (isSpeechPrimed || !('speechSynthesis' in window)) return;

  const utterance = createNorwegianUtterance('klar', { volume: 0.01 });
  window.speechSynthesis.cancel();
  window.speechSynthesis.resume();
  window.speechSynthesis.speak(utterance);
  isSpeechPrimed = true;
}

export function speak(text) {
  if (!isAudioReady) return;

  const speechFileName = `speech:${getSpeechFileKey(text)}`;
  playSoundFile(speechFileName).then((didPlay) => {
    if (didPlay) return;
    if (!('speechSynthesis' in window)) return;

    speakWithSpeechSynthesis(text);
  });
}

function speakWithSpeechSynthesis(text) {
  const utterance = createNorwegianUtterance(text);
  window.speechSynthesis.cancel();
  window.speechSynthesis.resume();
  window.setTimeout(() => {
    window.speechSynthesis.resume();
  }, 80);
  window.speechSynthesis.speak(utterance);
}

export function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  activeUtterances.clear();
}
