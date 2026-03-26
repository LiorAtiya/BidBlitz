import {
  Component,
  Input,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';

export type BadgeStatus = 'active' | 'urgent' | 'ended';

@Component({
  selector: 'app-bid-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="badge" [class]="status">
      <span class="dot"></span>
      <span class="label">{{ label }}</span>
    </span>
  `,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 10px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .badge.active {
      background-color: rgba(76, 175, 80, 0.15);
      color: #2e7d32;
      .dot { background-color: #4caf50; }
    }

    .badge.urgent {
      background-color: rgba(244, 67, 54, 0.15);
      color: #c62828;
      .dot {
        background-color: #f44336;
        animation: pulse-dot 1s infinite;
      }
    }

    .badge.ended {
      background-color: rgba(158, 158, 158, 0.15);
      color: #616161;
      .dot { background-color: #9e9e9e; }
    }

    @keyframes pulse-dot {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.6; transform: scale(0.8); }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BidBadgeComponent {
  @Input() status: BadgeStatus = 'active';

  get label(): string {
    switch (this.status) {
      case 'active': return 'Live';
      case 'urgent': return 'Ending Soon';
      case 'ended': return 'Ended';
    }
  }
}
