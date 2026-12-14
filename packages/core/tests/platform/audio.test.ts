import { describe, expect, it, vi } from 'vitest';
import { SynthAudio } from '../../src/platform/audio/synth';

/** Just enough of an AudioContext to exercise unlock/resume and buses. */
function fakeCtx(state: string) {
  const param = () => ({ setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), value: 0 });
  const node = () => ({ connect: vi.fn(function (this: unknown, n: unknown) { return n; }), gain: param() });
  return {
    state,
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    createGain: vi.fn(node),
    createDynamicsCompressor: vi.fn(node),
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(4000) })),
    resume: vi.fn(async function (this: { state: string }) {
      this.state = 'running';
    }),
    suspend: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
  };
}

describe('SynthAudio unlock (iOS)', () => {
  for (const st of ['suspended', 'interrupted']) {
    it(`resumes a context that is '${st}'`, async () => {
      const ctx = fakeCtx(st);
      const a = new SynthAudio({ createContext: () => ctx as unknown as AudioContext, nav: {} });
      await a.unlock();
      expect(ctx.resume).toHaveBeenCalledTimes(1);
      expect(a.state).toBe('running');
    });
  }

  it('creates the context once and does not resume when running', async () => {
    const ctx = fakeCtx('running');
    const make = vi.fn(() => ctx as unknown as AudioContext);
    const a = new SynthAudio({ createContext: make, nav: {} });
    await a.unlock();
    await a.unlock();
    expect(make).toHaveBeenCalledTimes(1);
    expect(ctx.resume).not.toHaveBeenCalled();
  });

  it('sets audioSession.type only when sound-in-silent-mode is on', () => {
    const nav = { audioSession: { type: 'auto' } };
    const a = new SynthAudio({ createContext: () => fakeCtx('running') as unknown as AudioContext, nav });
    a.setSoundInSilentMode(true);
    expect(nav.audioSession.type).toBe('playback');
    a.setSoundInSilentMode(false);
    expect(nav.audioSession.type).toBe('auto');
    expect(() => new SynthAudio({ nav: {} }).setSoundInSilentMode(true)).not.toThrow();
  });

  it('is silent (no throw) before unlock', () => {
    const a = new SynthAudio({ createContext: () => fakeCtx('running') as unknown as AudioContext, nav: {} });
    expect(() => a.play([{ wave: 'sine', freq: 440, dur: 0.1 }])).not.toThrow();
    expect(a.state).toBe('locked');
  });
});
