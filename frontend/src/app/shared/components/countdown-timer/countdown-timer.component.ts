import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, timer } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-countdown-timer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="countdown" [class.urgent]="isUrgent" [class.ended]="isEnded">
      {{ displayTime }}
    </span>
  `,
  styles: [`
    .countdown {
      font-weight: 600;
      font-size: 14px;
      font-variant-numeric: tabular-nums;
      transition: color 0.3s ease;
    }

    .countdown.urgent {
      color: var(--color-urgent);
      animation: pulse 1s infinite;
    }

    .countdown.ended {
      color: var(--color-ended);
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.6; }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CountdownTimerComponent implements OnInit, OnDestroy, OnChanges {
  @Input() endTime: number = 0;
  @Output() expired = new EventEmitter<void>();

  displayTime = '';
  isUrgent = false;
  isEnded = false;

  private readonly cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();
  private hasEmittedExpired = false;

  ngOnInit(): void {
    this.startTimer();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['endTime'] && !changes['endTime'].firstChange) {
      this.destroy$.next();
      this.hasEmittedExpired = false;
      this.startTimer();
    }
  }

  private startTimer(): void {
    timer(0, 1000).pipe(
      takeUntil(this.destroy$)
    ).subscribe(() => {
      const remaining = this.endTime - Date.now();

      if (remaining <= 0) {
        this.displayTime = '00:00';
        this.isUrgent = false;
        this.isEnded = true;
        if (!this.hasEmittedExpired) {
          this.hasEmittedExpired = true;
          this.expired.emit();
        }
      } else {
        const totalSeconds = Math.floor(remaining / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        this.displayTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        this.isUrgent = remaining < 30000;
        this.isEnded = false;
      }

      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
