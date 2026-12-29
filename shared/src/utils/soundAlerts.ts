/**
 * Sound Alerts Utility using Web Audio API
 * Generates continuous alarms, chimes, and notification sounds without external audio dependencies.
 */

class SoundAlertService {
  private audioCtx: AudioContext | null = null;
  private alarmInterval: any = null;
  private isAlarmPlaying = false;

  private getAudioContext(): AudioContext | null {
    try {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    } catch (e) {
      console.warn('Web Audio API not supported or blocked:', e);
      return null;
    }
  }

  /**
   * Play a single soft, pleasant chime note with smooth fade-in and fade-out
   */
  public playBeep(freq = 659.25, type: OscillatorType = 'sine', duration = 0.45, volume = 0.15) {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type === 'sawtooth' || type === 'square' ? 'sine' : type;
      osc.frequency.setValueAtTime(freq, now);

      const safeVol = Math.min(Math.max(volume, 0.01), 0.25);
      const attack = Math.min(0.06, duration * 0.25);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(safeVol, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (err) {
      console.warn('Failed to play beep:', err);
    }
  }

  /**
   * Play a gentle, slow multi-tone chime
   */
  public playChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, index) => {
      setTimeout(() => {
        this.playBeep(freq, 'sine', 0.65, 0.14);
      }, index * 220);
    });
  }

  /**
   * Play a gentle, sweet chime for up to `durationSeconds` (default 5s)
   */
  public playSweetBreakSound(durationSeconds = 5) {
    this.playChime();
    if (durationSeconds >= 3) {
      setTimeout(() => {
        this.playChime();
      }, 2400);
    }
  }

  /**
   * Start a gentle, slow continuous chime loop (rings until stopAlarm is called)
   */
  public startContinuousAlarm(pattern: 'timer' | 'checkin' | 'lunch' = 'timer') {
    if (this.isAlarmPlaying) return;
    this.isAlarmPlaying = true;

    const ring = () => {
      if (!this.isAlarmPlaying) return;
      if (pattern === 'timer') {
        // Gentle slow 2-note chime (D5 -> A5)
        this.playBeep(587.33, 'sine', 0.55, 0.15);
        setTimeout(() => {
          if (this.isAlarmPlaying) this.playBeep(880, 'sine', 0.75, 0.15);
        }, 280);
      } else if (pattern === 'lunch') {
        // Soft, slow warm lunch chime (C5 -> E5 -> G5 -> C6)
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          setTimeout(() => {
            if (this.isAlarmPlaying) this.playBeep(freq, 'sine', 0.7, 0.14);
          }, i * 260);
        });
      } else {
        // Gentle 3-tone check-in chime (C5 -> E5 -> G5)
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, i) => {
          setTimeout(() => {
            if (this.isAlarmPlaying) this.playBeep(freq, 'sine', 0.6, 0.14);
          }, i * 240);
        });
      }
    };

    ring();
    const intervalMs = pattern === 'timer' ? 2800 : pattern === 'lunch' ? 3500 : 3200;
    this.alarmInterval = setInterval(ring, intervalMs);
  }

  /**
   * Stop any actively playing continuous alarm
   */
  public stopAlarm() {
    this.isAlarmPlaying = false;
    if (this.alarmInterval) {
      clearInterval(this.alarmInterval);
      this.alarmInterval = null;
    }
  }

  /**
   * Play a gentle, slow 3-note studio chime (replaces the old siren)
   * Used for break start/end and shift end alerts.
   */
  public playSiren(duration = 2.4, volume = 0.16) {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const safeVol = Math.min(Math.max(volume, 0.05), 0.22);
      const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
      const step = Math.max(0.28, Math.min(0.45, duration / 5));

      notes.forEach((freq, i) => {
        const start = now + i * step;
        const noteDur = i === notes.length - 1 ? 1.1 : 0.75;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(safeVol, start + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + noteDur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + noteDur + 0.02);
      });
    } catch (err) {
      console.warn('Failed to play gentle alert:', err);
    }
  }

  /**
   * Play a soft, minimal 2-tone notification chime
   */
  public playNotificationSound(volume = 0.15) {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const safeVol = Math.min(Math.max(volume, 0.05), 0.2);

      const notes = [
        { freq: 659.25, delay: 0, dur: 0.45, vol: safeVol }, // E5
        { freq: 987.77, delay: 0.16, dur: 0.65, vol: safeVol * 0.85 }, // B5
      ];

      notes.forEach(({ freq, delay, dur, vol }) => {
        const start = now + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(vol, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    } catch (err) {
      console.warn('Failed to play notification sound:', err);
    }
  }

  public isPlaying(): boolean {
    return this.isAlarmPlaying;
  }
}

export const soundAlerts = new SoundAlertService();
