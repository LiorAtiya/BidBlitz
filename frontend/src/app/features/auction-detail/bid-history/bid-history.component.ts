import {
  Component,
  Input,
  ChangeDetectionStrategy,
  OnChanges,
  SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { BidRecord } from '../../../core/api/api.types';
import { CurrencyIlsPipe } from '../../../shared/pipes/currency-ils.pipe';
import { BidChartComponent } from '../../../shared/components/bid-chart/bid-chart.component';

@Component({
  selector: 'app-bid-history',
  standalone: true,
  imports: [CommonModule, CurrencyIlsPipe, BidChartComponent],
  templateUrl: './bid-history.component.html',
  styleUrl: './bid-history.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BidHistoryComponent implements OnChanges {
  @Input() bids: BidRecord[] = [];

  sortedBids: BidRecord[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['bids']) {
      // Sort newest first
      this.sortedBids = [...(this.bids ?? [])].sort((a, b) => b.timestamp - a.timestamp);
    }
  }

  getRelativeTime(timestamp: number): string {
    const diffMs = Date.now() - timestamp;
    const diffSeconds = Math.floor(diffMs / 1000);

    if (diffSeconds < 10) return 'just now';
    if (diffSeconds < 60) return `${diffSeconds}s ago`;

    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  }

  trackBid(_index: number, bid: BidRecord): number {
    return bid.timestamp;
  }
}
