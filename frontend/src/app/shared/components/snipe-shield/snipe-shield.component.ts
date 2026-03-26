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
    @if (isUrgent) {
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

    .shield-icon {
      font-size: 12px;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: scale(0.9); }
      to { opacity: 1; transform: scale(1); }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SnipeShieldComponent {
  @Input() isUrgent = false;
  @Input() timeRemaining = 0;

  readonly tooltipText = 'Last-minute bids may extend the auction by 30 seconds to prevent sniping.';
}
