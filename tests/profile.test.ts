// Hồ sơ nhân vật người chơi: nickname, giới tính → bảng màu sprite
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { cleanName, NAME_MAX } from '../src/ui/Screens';
import { PLAYER_PALETTE, playerPalette } from '../src/game/art';
import type { PlayerProfile } from '../src/content/types';

const base: PlayerProfile = { name: 'Mai', gender: 'female', skin: '#f1c27d', hair: '#1a1a1a', hairStyle: 'long', shirt: '#ff6f91', glasses: true };

describe('player profile', () => {
  it('cleanName trims, collapses spaces and caps length', () => {
    expect(cleanName('  Tony   Nguyen ')).toBe('Tony Nguyen');
    expect(cleanName('   ')).toBe('');
    fc.assert(
      fc.property(fc.string(), (s) => {
        const n = cleanName(s);
        expect(n.length).toBeLessThanOrEqual(NAME_MAX);
        expect(n).toBe(n.trim());
        expect(cleanName(n)).toBe(n);
      }),
    );
  });

  it('no profile falls back to the default palette', () => {
    expect(playerPalette(null)).toBe(PLAYER_PALETTE);
    expect(playerPalette(undefined)).toBe(PLAYER_PALETTE);
  });

  it('palette follows the chosen look; skirt only for female', () => {
    const f = playerPalette(base);
    expect(f).toMatchObject({ skin: base.skin, hair: base.hair, shirt: base.shirt, hairStyle: 'long', glasses: true, skirt: true });
    expect(playerPalette({ ...base, gender: 'male', hairStyle: 'short' }).skirt).toBe(false);
  });
});
