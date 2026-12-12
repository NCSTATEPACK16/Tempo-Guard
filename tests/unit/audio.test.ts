import { describe, expect, it, vi } from 'vitest';
import { ChiptuneAudio } from '../../src/audio/chiptune';

/** Just enough of an AudioContext to exercise unlock/resume. */
function fakeCtx(state: string) {
  const param = () => ({ setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), value: 0 });
  const node = () => ({ connect: vi.fn(), gain: param() });
  return {
    state,
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    createGain: vi.fn(node),
    resume: vi.fn(async function (this: { state: string }) {
      this.state = 'running';
    }),
    close: vi.fn(async () => undefined),
  };
}

describe('AC-AUDIO-1', () => {
  for (const st of ['suspended', 'interrupted']) {
    it(`resumes a context that is '${st}' on unlock`, async () => {
      const ctx = fakeCtx(st);
      const a = new ChiptuneAudio(() => ctx as unknown as AudioContext, {});
      await a.unlock();
      expect(ctx.resume).toHaveBeenCalledTimes(1);
      expect(ctx.state).toBe('running');
    });
  }

  it('does not call resume when already running', async () => {
    const ctx = fakeCtx('running');
    const a = new ChiptuneAudio(() => ctx as unknown as AudioContext, {});
    await a.unlock();
    expect(ctx.resume).not.toHaveBeenCalled();
  });

  it('leaves audioSession.type unset unless "Sound in silent mode" is on', () => {
    const nav: { audioSession: { type: string } } = { audioSession: { type: 'auto' } };
    const a = new ChiptuneAudio(() => fakeCtx('running') as unknown as AudioContext, nav);
    a.setSoundInSilentMode(false);
    expect(nav.audioSession.type).toBe('auto');
    a.setSoundInSilentMode(true);
    expect(nav.audioSession.type).toBe('playback');
    a.setSoundInSilentMode(false);
    expect(nav.audioSession.type).toBe('auto');
  });

  it('is a no-op where audioSession is unsupported', () => {
    const a = new ChiptuneAudio(() => fakeCtx('running') as unknown as AudioContext, {});
    expect(() => a.setSoundInSilentMode(true)).not.toThrow();
  });
});
