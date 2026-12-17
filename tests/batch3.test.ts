import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DAYS } from '../src/content';
import { SRS_INTERVALS, srsToday, useGame } from '../src/store/gameStore';
import { typedOk } from '../src/ui/Notebook';

describe('typed recall check', () => {
  it('accepts case, punctuation, spacing and one typo on long terms', () => {
    expect(typedOk('Deadline', 'deadline')).toBe(true);
    expect(typedOk('stand-up', 'stand up')).toBe(true);
    expect(typedOk('standup', 'stand-up')).toBe(true);
    expect(typedOk('deadlin', 'deadline')).toBe(true);
    expect(typedOk('deadlnie', 'deadline')).toBe(false);
    expect(typedOk('bgu', 'bug')).toBe(false);
    expect(typedOk('', 'bug')).toBe(false);
    expect(typedOk('rollback plan', 'rollback')).toBe(false);
  });
});

describe('SRS keeps going after the last day', () => {
  beforeEach(() => useGame.getState().resetAll());
  const last = Math.max(...DAYS.map((d) => d.day));

  it('does nothing while there are game days left', () => {
    useGame.getState().tickSrs();
    expect(useGame.getState().srsDate).toBeUndefined();
  });

  it('advances by real calendar days once the game is over', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 10, 12));
    useGame.setState({ day: last });
    useGame.getState().tickSrs();
    expect(srsToday(useGame.getState())).toBe(last);
    useGame.getState().reviewWord('x', true);
    expect(useGame.getState().srs.x.due).toBe(last + SRS_INTERVALS[1]);
    vi.setSystemTime(new Date(2026, 0, 13, 9));
    useGame.getState().tickSrs();
    expect(srsToday(useGame.getState())).toBe(last + 3);
    useGame.getState().tickSrs();
    expect(srsToday(useGame.getState())).toBe(last + 3);
    vi.useRealTimers();
  });
});
