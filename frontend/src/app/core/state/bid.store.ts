import { Injectable, inject, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, timeout } from 'rxjs/operators';
import { HttpErrorResponse } from '@angular/common/http';
import { BidApiService } from '../api/bid-api.service';
import { NotificationService } from '../notification.service';
import { BidState, BidStatus, MyBidRecord, PendingBid } from './store.types';

const MY_BIDS_STORAGE_KEY = 'bidblitz_my_bids';
const BIDDER_NAME_KEY = 'bidblitz_bidder_name';

const initialState: BidState = {
  pendingBids: new Map<string, PendingBid>(),
  myBids: []
};

@Injectable({
  providedIn: 'root'
})
export class BidStore implements OnDestroy {
  private readonly bidApi = inject(BidApiService);
  private readonly notificationService = inject(NotificationService);

  private readonly state$ = new BehaviorSubject<BidState>(this.loadInitialState());

  readonly myBids$: Observable<MyBidRecord[]> = this.state$.pipe(
    map(state => state.myBids)
  );

  private clearTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private loadInitialState(): BidState {
    try {
      const stored = localStorage.getItem(MY_BIDS_STORAGE_KEY);
      const myBids: MyBidRecord[] = stored ? JSON.parse(stored) : [];
      return {
        pendingBids: new Map<string, PendingBid>(),
        myBids
      };
    } catch {
      return { ...initialState, pendingBids: new Map() };
    }
  }

  pendingBid$(auctionId: string): Observable<PendingBid> {
    return this.state$.pipe(
      map(state => state.pendingBids.get(auctionId) ?? { status: 'idle' as BidStatus })
    );
  }

  getBidderName(): string {
    return localStorage.getItem(BIDDER_NAME_KEY) ?? '';
  }

  saveBidderName(name: string): void {
    localStorage.setItem(BIDDER_NAME_KEY, name);
  }

  placeBid(auctionId: string, bidder: string, amount: number, auctionTitle: string): void {
    // Cancel any existing clear timer — prevents double-submit race where
    // a previous accepted state auto-clears mid-flight and resets to idle
    const existingTimer = this.clearTimers.get(auctionId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.clearTimers.delete(auctionId);
    }

    this.setPendingBid(auctionId, { status: 'submitting', amount, bidder });
    this.saveBidderName(bidder);

    this.bidApi.placeBid({ auctionId, bidder, amount }).pipe(
      timeout(15000)
    ).subscribe({
      next: (response) => {
        const bid: MyBidRecord = {
          auctionId,
          auctionTitle,
          amount: response.currentBid,
          bidder,
          timestamp: Date.now(),
          bid_id: response.bid_id
        };
        this.setPendingBid(auctionId, { status: 'accepted', amount: response.currentBid, bidder });
        this.addMyBid(bid);
        this.scheduleIdleReset(auctionId, 3000);
      },
      error: (err: HttpErrorResponse | Error) => {
        if ('name' in err && err.name === 'TimeoutError') {
          this.setPendingBid(auctionId, { status: 'error', errorMessage: 'Request timed out' });
        } else if (err instanceof HttpErrorResponse) {
          if (err.status === 409) {
            this.setPendingBid(auctionId, { status: 'ended_during_bid' });
          } else if (err.status === 400) {
            const errorBody = err.error as { error?: string; currentBid?: number };
            // If server returns currentBid, someone outbid us during the delay
            if (errorBody?.currentBid !== undefined) {
              this.setPendingBid(auctionId, {
                status: 'outbid',
                outbidAmount: errorBody.currentBid
              });
              const hasBid = this.state$.value.myBids.some(b => b.auctionId === auctionId);
              if (hasBid) {
                this.notificationService.playOutbidSound();
                this.notificationService.flashTitle('❗ Outbid! — BidBlitz');
              }
            } else {
              this.setPendingBid(auctionId, {
                status: 'error',
                errorMessage: errorBody?.error ?? 'Bid was rejected'
              });
            }
          } else {
            this.setPendingBid(auctionId, {
              status: 'error',
              errorMessage: 'An unexpected error occurred'
            });
          }
        } else {
          this.setPendingBid(auctionId, {
            status: 'error',
            errorMessage: 'An unexpected error occurred'
          });
        }
      }
    });
  }

  markOutbid(auctionId: string, newAmount: number): void {
    const state = this.state$.value;
    const pending = state.pendingBids.get(auctionId);
    if (pending && (pending.status === 'submitting' || pending.status === 'accepted')) {
      this.setPendingBid(auctionId, { ...pending, status: 'outbid', outbidAmount: newAmount });
      const hasBid = state.myBids.some(b => b.auctionId === auctionId);
      if (hasBid) {
        this.notificationService.playOutbidSound();
        this.notificationService.flashTitle('❗ Outbid! — BidBlitz');
      }
    }
  }

  clearPending(auctionId: string): void {
    this.setPendingBid(auctionId, { status: 'idle' });
    const timer = this.clearTimers.get(auctionId);
    if (timer) {
      clearTimeout(timer);
      this.clearTimers.delete(auctionId);
    }
  }

  private scheduleIdleReset(auctionId: string, delay: number): void {
    const timer = setTimeout(() => {
      this.clearTimers.delete(auctionId);
      this.setPendingBid(auctionId, { status: 'idle' });
    }, delay);
    this.clearTimers.set(auctionId, timer);
  }

  private setPendingBid(auctionId: string, pending: PendingBid): void {
    const state = this.state$.value;
    const pendingBids = new Map(state.pendingBids);
    pendingBids.set(auctionId, pending);
    this.state$.next({ ...state, pendingBids });
  }

  private addMyBid(bid: MyBidRecord): void {
    const state = this.state$.value;
    const myBids = [bid, ...state.myBids];
    try {
      localStorage.setItem(MY_BIDS_STORAGE_KEY, JSON.stringify(myBids));
    } catch {
      // localStorage may be unavailable
    }
    this.state$.next({ ...state, myBids });
  }

  ngOnDestroy(): void {
    this.clearTimers.forEach(timer => clearTimeout(timer));
    this.clearTimers.clear();
    this.state$.complete();
  }
}
