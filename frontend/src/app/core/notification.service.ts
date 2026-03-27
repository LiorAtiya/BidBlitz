import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private audioCtx: AudioContext | null = null;

  // Play a short beep using Web Audio API (no external files)
  playOutbidSound(): void {
    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext();
      }
      const oscillator = this.audioCtx.createOscillator();
      const gainNode = this.audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(this.audioCtx.destination);
      oscillator.frequency.setValueAtTime(440, this.audioCtx.currentTime);
      oscillator.frequency.setValueAtTime(330, this.audioCtx.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.3, this.audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.4);
      oscillator.start(this.audioCtx.currentTime);
      oscillator.stop(this.audioCtx.currentTime + 0.4);
    } catch (e) {
      // AudioContext not available
    }
  }

  // Flash document title when tab is not focused
  flashTitle(message: string): void {
    if (document.hasFocus()) return;
    let isOriginal = true;
    const original = document.title;
    const interval = setInterval(() => {
      document.title = isOriginal ? message : original;
      isOriginal = !isOriginal;
    }, 1000);
    // Stop flashing when tab regains focus
    const stop = () => {
      clearInterval(interval);
      document.title = original;
      window.removeEventListener('focus', stop);
    };
    window.addEventListener('focus', stop);
  }
}
