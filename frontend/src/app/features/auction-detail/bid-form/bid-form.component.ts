import {
  Component,
  Input,
  OnInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { Auction } from '../../../core/api/api.types';
import { BidStore } from '../../../core/state/bid.store';
import { PendingBid } from '../../../core/state/store.types';

@Component({
  selector: 'app-bid-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatIconModule
  ],
  templateUrl: './bid-form.component.html',
  styleUrl: './bid-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BidFormComponent implements OnInit, OnChanges, OnDestroy {
  @Input() auction!: Auction;

  private readonly bidStore = inject(BidStore);
  private readonly cdr = inject(ChangeDetectorRef);

  bidAmount: number | null = null;
  bidderName = '';
  showBidderInput = false;
  amountStaleWarning = false;
  pendingBid: PendingBid = { status: 'idle' };
  validationError = '';

  private pendingSubscription?: Subscription;

  ngOnInit(): void {
    this.bidderName = this.bidStore.getBidderName();
    this.showBidderInput = !this.bidderName;
    this.subscribeToPendingBid();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['auction'] && !changes['auction'].firstChange) {
      const prev = changes['auction'].previousValue as Auction | null;
      const curr = changes['auction'].currentValue as Auction;
      if (prev && prev.currentBid !== curr.currentBid) {
        // Check if typed amount is now stale
        if (this.bidAmount !== null && this.bidAmount <= curr.currentBid) {
          this.amountStaleWarning = true;
        }
      }
    }
  }

  private subscribeToPendingBid(): void {
    this.pendingSubscription?.unsubscribe();
    this.pendingSubscription = this.bidStore.pendingBid$(this.auction.id).subscribe(pending => {
      this.pendingBid = pending;
      if (pending.status === 'accepted') {
        this.bidAmount = null;
        this.amountStaleWarning = false;
      }
      this.cdr.markForCheck();
    });
  }

  get minBid(): number {
    return this.auction.currentBid + 1;
  }

  get isSubmitting(): boolean {
    return this.pendingBid.status === 'submitting';
  }

  get canBid(): boolean {
    return (
      this.auction.status === 'active' &&
      this.pendingBid.status !== 'submitting' &&
      this.pendingBid.status !== 'ended_during_bid' &&
      !this.amountStaleWarning
    );
  }

  onAmountChange(): void {
    this.amountStaleWarning = false;
    this.validationError = '';
    if (this.bidAmount !== null && this.bidAmount <= this.auction.currentBid) {
      this.amountStaleWarning = false;
    }
  }

  placeBid(): void {
    this.validationError = '';

    if (!this.bidderName.trim()) {
      this.validationError = 'Please enter your name.';
      return;
    }

    if (this.bidAmount === null || this.bidAmount === undefined) {
      this.validationError = 'Please enter a bid amount.';
      return;
    }

    if (this.bidAmount <= this.auction.currentBid) {
      this.validationError = `Bid must be higher than current bid of ${this.auction.currentBid}.`;
      return;
    }

    this.amountStaleWarning = false;
    this.bidStore.placeBid(
      this.auction.id,
      this.bidderName.trim(),
      this.bidAmount,
      this.auction.title
    );
  }

  clearStatus(): void {
    this.bidStore.clearPending(this.auction.id);
  }

  ngOnDestroy(): void {
    this.pendingSubscription?.unsubscribe();
  }
}
