import {
  Component,
  Input,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-snipe-shield',
  standalone: true,
  imports: [CommonModule, MatTooltipModule],
  template: `
    @if (snipeAlert) {
      <div
        class="snipe-shield snipe-alert"
        [matTooltip]="snipeAlertTooltip"
        matTooltipPosition="above">
        <span class="shield-icon">⚡</span>
        <span class="shield-text">Snipe Alert!</span>
      </div>
    } @else if (isUrgent) {
      <div
        class="snipe-shield"
        [matTooltip]="tooltipText"
        matTooltipPosition="above">
        <span class="shield-icon">🛡️</span>
        <span class="shield-text">Snipe Shield Active</span>
      </div>
    }
  `,
  styles: [`
    .snipe-shield {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: linear-gradient(135deg, rgba(26, 35, 126, 0.1), rgba(57, 73, 171, 0.15));
      border: 1px solid rgba(26, 35, 126, 0.2);
      border-radius: 8px;
      padding: 4px 8px;
      font-size: 11px;
      font-weight: 500;
      color: var(--color-primary);
      cursor: help;
      animation: fadeIn 0.3s ease-out;
    }

    .snipe-shield.snipe-alert {
      background: linear-gradient(135deg, rgba(244, 67, 54, 0.15), rgba(229, 57, 53, 0.2));
      border: 1px solid rgba(244, 67, 54, 0.4);
      color: #c62828;
      animation: snipePulse 0.6s ease-in-out infinite alternate, fadeIn 0.3s ease-out;
    }

    .shield-icon {
      font-size: 12px;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: scale(0.9); }
      to { opacity: 1; transform: scale(1); }
    }

    @keyframes snipePulse {
      from {
        box-shadow: 0 0 0 0 rgba(244, 67, 54, 0.4);
        background: linear-gradient(135deg, rgba(244, 67, 54, 0.15), rgba(229, 57, 53, 0.2));
      }
      to {
        box-shadow: 0 0 8px 3px rgba(244, 67, 54, 0.3);
        background: linear-gradient(135deg, rgba(244, 67, 54, 0.3), rgba(229, 57, 53, 0.35));
      }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SnipeShieldComponent {
  @Input() isUrgent = false;
  @Input() timeRemaining = 0;
  @Input() snipeAlert = false;

  readonly tooltipText = 'Last-minute bids may extend the auction by 30 seconds to prevent sniping.';
  readonly snipeAlertTooltip = 'A bid was placed with less than 10 seconds remaining! Bidding temporarily paused.';
}
