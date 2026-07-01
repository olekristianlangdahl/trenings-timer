import { useEffect, useMemo, useRef, useState } from 'react';
import { defaultTimerConfig, phaseLabels, timerPresets } from './config.js';
import { buildTimerPlan, getTotalDuration } from './timerPlan.js';
import {
  activateAudio,
  canPlayAudio,
  playGong,
  playPling,
  speak,
  stopSpeech,
} from './audio.js';
import { releaseScreenWakeLock, requestScreenWakeLock } from './wakeLock.js';

const SETTINGS_STORAGE_KEY = 'treningsTimerSettings';
const SETTINGS_VERSION = 3;

function formatTime(totalSeconds) {
  const seconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function getPhaseClass(phase) {
  return `app phase-${phase}`;
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || min));
}

function normalizeSettings(settings) {
  return {
    startupSeconds: clampNumber(settings.startupSeconds, 0, 600),
    blocks: clampNumber(settings.blocks, 1, 20),
    intervalsPerBlock: clampNumber(settings.intervalsPerBlock, 1, 50),
    workSeconds: clampNumber(settings.workSeconds, 1, 3600),
    pauseSeconds: clampNumber(settings.pauseSeconds, 0, 3600),
    drinkBreakSeconds: clampNumber(settings.drinkBreakSeconds, 0, 3600),
    relaxationSeconds: clampNumber(settings.relaxationSeconds, 0, 3600),
  };
}

function settingsToInputs(settings) {
  return Object.fromEntries(
    Object.entries(settings).map(([key, value]) => [key, String(value)]),
  );
}

function loadSettings() {
  try {
    const savedSettings = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!savedSettings) return defaultTimerConfig;
    const parsedSettings = JSON.parse(savedSettings);
    if (parsedSettings.__version !== SETTINGS_VERSION) return defaultTimerConfig;
    return normalizeSettings({ ...defaultTimerConfig, ...parsedSettings });
  } catch {
    return defaultTimerConfig;
  }
}

export default function App() {
  const initialSettings = useMemo(loadSettings, []);
  const [settings, setSettings] = useState(initialSettings);
  const [settingInputs, setSettingInputs] = useState(() => settingsToInputs(initialSettings));
  const [showSettings, setShowSettings] = useState(true);
  const plan = useMemo(() => buildTimerPlan(settings), [settings]);
  const totalDuration = useMemo(() => getTotalDuration(plan), [plan]);
  const [stepIndex, setStepIndex] = useState(0);
  const [remaining, setRemaining] = useState(plan[0].duration);
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState('idle');
  const [audioReady, setAudioReady] = useState(canPlayAudio());
  const [wakeLockStatus, setWakeLockStatus] = useState('idle');
  const spokenMarks = useRef(new Set());
  const hasSpokenDone = useRef(false);

  const doneStep = useMemo(
    () => ({
      id: 'done',
      phase: 'done',
      duration: 0,
      block: settings.blocks,
      interval: settings.intervalsPerBlock,
      index: Number.MAX_SAFE_INTEGER,
    }),
    [settings.blocks, settings.intervalsPerBlock],
  );
  const step = stepIndex >= plan.length ? doneStep : plan[stepIndex];
  const isDone = step.phase === 'done';
  const isRunning = status === 'running';
  const progress = Math.min(100, (elapsed / totalDuration) * 100);

  useEffect(() => {
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ __version: SETTINGS_VERSION, ...settings }),
    );
  }, [settings]);

  useEffect(() => {
    if (status !== 'idle') return;
    setStepIndex(0);
    setRemaining(plan[0].duration);
    setElapsed(0);
  }, [plan, status]);

  useEffect(() => {
    if (!isRunning) return undefined;

    const tick = window.setTimeout(() => {
      setElapsed((value) => Math.min(totalDuration, value + 1));

      if (remaining > 1) {
        setRemaining((current) => Math.max(0, current - 1));
        return;
      }

      setStepIndex((currentIndex) => {
        const nextIndex = currentIndex + 1;
        if (nextIndex >= plan.length) {
          setStatus('done');
          return plan.length;
        }

        setRemaining(plan[nextIndex].duration);
        return nextIndex;
      });
    }, 1000);

    return () => window.clearTimeout(tick);
  }, [isRunning, plan, remaining, totalDuration]);

  useEffect(() => {
    if (isDone) return;
    spokenMarks.current.clear();

    if (!isRunning) return;
    if (step.cue === 'workStart') playPling();
    if (step.cue === 'gong') playGong();
  }, [step.id, step.cue, isDone, isRunning]);

  useEffect(() => {
    if (!isRunning || step.phase !== 'work') return;

    const halfwayRemaining = Math.ceil(step.duration / 2);
    if (remaining === halfwayRemaining && !spokenMarks.current.has('halfway')) {
      spokenMarks.current.add('halfway');
      speak('Halvveis');
    }

    if (remaining <= 5 && remaining > 0 && !spokenMarks.current.has(`count-${remaining}`)) {
      spokenMarks.current.add(`count-${remaining}`);
      speak(String(remaining));
    }
  }, [isRunning, remaining, step.duration, step.phase]);

  useEffect(() => {
    if (status === 'done' && !hasSpokenDone.current) {
      hasSpokenDone.current = true;
      speak('Treningen fullført');
    }
  }, [status]);

  useEffect(() => {
    let isCancelled = false;

    async function syncWakeLock() {
      if (!isRunning) {
        await releaseScreenWakeLock();
        if (!isCancelled) setWakeLockStatus('idle');
        return;
      }

      const nextStatus = await requestScreenWakeLock();
      if (!isCancelled) setWakeLockStatus(nextStatus);
    }

    syncWakeLock();

    return () => {
      isCancelled = true;
    };
  }, [isRunning]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (!isRunning || document.visibilityState !== 'visible') return;

      requestScreenWakeLock().then(setWakeLockStatus);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isRunning]);

  function startTimer() {
    if (!audioReady) return;
    if (isDone) {
      resetTimer();
      window.setTimeout(() => setStatus('running'), 0);
      return;
    }
    setStatus('running');
  }

  function togglePause() {
    if (isDone || status === 'idle') return;
    setStatus((current) => (current === 'running' ? 'paused' : 'running'));
  }

  function resetTimer() {
    stopSpeech();
    releaseScreenWakeLock();
    setStatus('idle');
    setStepIndex(0);
    setRemaining(plan[0].duration);
    setElapsed(0);
    spokenMarks.current.clear();
    hasSpokenDone.current = false;
  }

  async function handleActivateAudio() {
    await activateAudio();
    setAudioReady(true);
  }

  function handleSettingChange(key, value) {
    setSettingInputs((current) => ({ ...current, [key]: value }));
    if (value.trim() === '') return;

    setSettings((current) => normalizeSettings({ ...current, [key]: value }));
  }

  function handleSettingBlur() {
    setSettingInputs(settingsToInputs(settings));
  }

  function applyPreset(preset) {
    const nextSettings = normalizeSettings(preset.settings);
    setSettings(nextSettings);
    setSettingInputs(settingsToInputs(nextSettings));
  }

  function requestFullscreen() {
    const root = document.documentElement;
    if (document.fullscreenElement) {
      document.exitFullscreen();
      return;
    }
    root.requestFullscreen?.();
  }

  return (
    <main className={getPhaseClass(step.phase)}>
      <section className="timer-shell" aria-live="polite">
        <div className="top-row">
          <div>
            <p className="eyebrow">Trenings-timer</p>
            <h1>{phaseLabels[step.phase]}</h1>
          </div>
          <button className="icon-button" type="button" onClick={requestFullscreen}>
            Fullskjerm
          </button>
        </div>

        <div className="time-display">{isDone ? 'Ferdig' : formatTime(remaining)}</div>

        <div className="stats-grid">
          <div className="stat">
            <span>Runde</span>
            <strong>{step.block || 1} av {settings.blocks}</strong>
          </div>
          <div className="stat">
            <span>Intervall</span>
            <strong>{step.interval || 1} av {settings.intervalsPerBlock}</strong>
          </div>
          <div className="stat">
            <span>Status</span>
            <strong>{status === 'running' ? 'Kjører' : status === 'paused' ? 'Pausemodus' : status === 'done' ? 'Fullført' : 'Klar'}</strong>
          </div>
        </div>

        <div className="progress-wrap" aria-label="Total fremdrift">
          <div className="progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <p className="progress-text">{Math.round(progress)}% total fremdrift</p>

        <div className="controls">
          <button className="primary" type="button" onClick={handleActivateAudio}>
            {audioReady ? 'Lyd aktivert' : 'Aktiver lyd'}
          </button>
          <button className="primary" type="button" onClick={startTimer} disabled={!audioReady || isRunning}>
            Start
          </button>
          <button type="button" onClick={togglePause} disabled={status === 'idle' || isDone}>
            {isRunning ? 'Pause' : 'Fortsett'}
          </button>
          <button type="button" onClick={resetTimer}>
            Reset
          </button>
          <button type="button" onClick={() => setShowSettings((value) => !value)}>
            Innstillinger
          </button>
          <span className="wake-lock-indicator">
            Skjerm: {wakeLockStatus === 'active' ? 'Våken' : wakeLockStatus === 'unsupported' ? 'Manuell' : 'Auto'}
          </span>
        </div>

        {showSettings && (
          <section className="settings-panel" aria-label="Innstillinger">
            <div className="settings-header">
              <h2>Innstillinger</h2>
            </div>
            <div className="preset-buttons" aria-label="Programvalg">
              {Object.entries(timerPresets).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  disabled={status !== 'idle'}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="settings-grid">
              <label>
                <span>Oppstart</span>
                <input
                  type="number"
                  min="0"
                  value={settingInputs.startupSeconds}
                  disabled={status !== 'idle'}
                  onChange={(event) => handleSettingChange('startupSeconds', event.target.value)}
                  onBlur={handleSettingBlur}
                />
              </label>
              <label>
                <span>Runder</span>
                <input
                  type="number"
                  min="1"
                  value={settingInputs.blocks}
                  disabled={status !== 'idle'}
                  onChange={(event) => handleSettingChange('blocks', event.target.value)}
                  onBlur={handleSettingBlur}
                />
              </label>
              <label>
                <span>Intervaller</span>
                <input
                  type="number"
                  min="1"
                  value={settingInputs.intervalsPerBlock}
                  disabled={status !== 'idle'}
                  onChange={(event) => handleSettingChange('intervalsPerBlock', event.target.value)}
                  onBlur={handleSettingBlur}
                />
              </label>
              <label>
                <span>Jobb</span>
                <input
                  type="number"
                  min="1"
                  value={settingInputs.workSeconds}
                  disabled={status !== 'idle'}
                  onChange={(event) => handleSettingChange('workSeconds', event.target.value)}
                  onBlur={handleSettingBlur}
                />
              </label>
              <label>
                <span>Pause</span>
                <input
                  type="number"
                  min="0"
                  value={settingInputs.pauseSeconds}
                  disabled={status !== 'idle'}
                  onChange={(event) => handleSettingChange('pauseSeconds', event.target.value)}
                  onBlur={handleSettingBlur}
                />
              </label>
              <label>
                <span>Ekstra pause</span>
                <input
                  type="number"
                  min="0"
                  value={settingInputs.drinkBreakSeconds}
                  disabled={status !== 'idle'}
                  onChange={(event) => handleSettingChange('drinkBreakSeconds', event.target.value)}
                  onBlur={handleSettingBlur}
                />
              </label>
              <label>
                <span>Avspenning</span>
                <input
                  type="number"
                  min="0"
                  value={settingInputs.relaxationSeconds}
                  disabled={status !== 'idle'}
                  onChange={(event) => handleSettingChange('relaxationSeconds', event.target.value)}
                  onBlur={handleSettingBlur}
                />
              </label>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
