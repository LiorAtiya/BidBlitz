import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { combineLatest, Subscription } from 'rxjs';
import { BidStore } from '../../core/state/bid.store';
import { AuctionStore } from '../../core/state/auction.store';
import { MyBidRecord } from '../../core/state/store.types';
import { Auction } from '../../core/api/api.types';
import { CurrencyIlsPipe } from '../../shared/pipes/currency-ils.pipe';

export type BidStatusLabel = 'Winning' | 'Outbid' | 'Won' | 'Lost' | 'Unknown';

export interface MyBidRow {
  record: MyBidRecord;
  auction: Auction | undefined;
  statusLabel: BidStatusLabel;
  statusEmoji: string;
}

@Component({
  selector: 'app-my-bids',
  standalone: true,
  imports: [CommonModule, RouterModule, CurrencyIlsPipe],
  templateUrl: './my-bids.component.html',
  styleUrl: './my-bids.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyBidsComponent implements OnInit, OnDestroy {
  private readonly bidStore = inject(BidStore);
  private readonly auctionStore = inject(AuctionStore);
  private readonly cdr = inject(ChangeDetectorRef);

  rows: MyBidRow[] = [];
  private subscription?: Subscription;

  ngOnInit(): void {
    this.subscription = combineLatest([
      this.bidStore.myBids$,
      this.auctionStore.auctions$
    ]).subscribe(([myBids, auctions]) => {
      const auctionMap = new Map(auctions.map(a => [a.id, a]));

      // Deduplicate: keep only the highest bid per auction
      const latestBidMap = new Map<string, MyBidRecord>();
      for (const bid of myBids) {
        const existing = latestBidMap.get(bid.auctionId);
        if (!existing || bid.amount > existing.amount) {
          latestBidMap.set(bid.auctionId, bid);
        }
      }

      this.rows = Array.from(latestBidMap.values()).map(record => {
        const auction = auctionMap.get(record.auctionId);
        const statusLabel = this.computeStatus(record, auction);
        return {
          record,
          auction,
          statusLabel,
          statusEmoji: this.getEmoji(statusLabel)
        };
      });

      // Sort: active first, then by time descending
      this.rows.sort((a, b) => {
        const aActive = a.auction?.status === 'active' ? 0 : 1;
        const bActive = b.auction?.status === 'active' ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        return b.record.timestamp - a.record.timestamp;
      });

      this.cdr.markForCheck();
    });
  }

  private computeStatus(record: MyBidRecord, auction: Auction | undefined): BidStatusLabel {
    if (!auction) return 'Unknown';

    if (auction.status === 'active') {
      return record.amount >= auction.currentBid ? 'Winning' : 'Outbid';
    }

    // Ended
    const isWinner =
      auction.currentBidder === record.bidder ||
      record.amount >= auction.currentBid;
    return isWinner ? 'Won' : 'Lost';
  }

  private getEmoji(status: BidStatusLabel): string {
    switch (status) {
      case 'Winning': return '🟢';
      case 'Outbid':  return '🟠';
      case 'Won':     return '🏆';
      case 'Lost':    return '⚫';
      default:        return '❓';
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
    return `${Math.floor(diffHours / 24)}d ago`;
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }
}
