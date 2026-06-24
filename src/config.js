export const defaultTimerConfig = {
  startupSeconds: 30,
  blocks: 3,
  intervalsPerBlock: 10,
  workSeconds: 40,
  pauseSeconds: 20,
  drinkBreakSeconds: 40,
  relaxationSeconds: 180,
};

export const timerConfig = defaultTimerConfig;

export const timerPresets = {
  onsdag: {
    label: 'Onsdag',
    settings: defaultTimerConfig,
  },
  fredag: {
    label: 'Fredag',
    settings: {
      ...defaultTimerConfig,
      blocks: 4,
      intervalsPerBlock: 8,
      workSeconds: 30,
      pauseSeconds: 20,
      drinkBreakSeconds: 70,
    },
  },
  sondag: {
    label: 'Søndag',
    settings: {
      ...defaultTimerConfig,
      blocks: 5,
      intervalsPerBlock: 5,
    },
  },
};

export const phaseLabels = {
  startup: 'Oppstart',
  work: 'Jobba, jobba, jobba',
  pause: 'Pause',
  drink: 'Pause',
  relaxation: 'Avspenning',
  done: 'Ferdig',
};
