import { timerConfig } from './config.js';

export function buildTimerPlan(config = timerConfig) {
  const steps = [
    {
      id: 'startup',
      phase: 'startup',
      duration: config.startupSeconds,
      block: 0,
      interval: 0,
      cue: 'startup',
    },
  ];

  for (let block = 1; block <= config.blocks; block += 1) {
    for (let interval = 1; interval <= config.intervalsPerBlock; interval += 1) {
      steps.push({
        id: `block-${block}-interval-${interval}-work`,
        phase: 'work',
        duration: config.workSeconds,
        block,
        interval,
        cue: 'workStart',
      });

      steps.push({
        id: `block-${block}-interval-${interval}-pause`,
        phase: 'pause',
        duration: config.pauseSeconds,
        block,
        interval,
        cue: 'pauseStart',
      });
    }

    if (block < config.blocks && config.drinkBreakSeconds > 0) {
      steps.push({
        id: `block-${block}-drink`,
        phase: 'drink',
        duration: config.drinkBreakSeconds,
        block,
        interval: config.intervalsPerBlock,
        cue: 'drinkStart',
      });
    }
  }

  steps.push({
    id: 'relaxation',
    phase: 'relaxation',
    duration: config.relaxationSeconds,
    block: config.blocks,
    interval: config.intervalsPerBlock,
    cue: 'gong',
  });

  return steps.map((step, index) => ({ ...step, index }));
}

export function getTotalDuration(plan) {
  return plan.reduce((sum, step) => sum + step.duration, 0);
}
