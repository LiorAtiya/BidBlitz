import { Injectable, inject, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';
import { map, timeout, retry } from 'rxjs/operators';
import { AuctionApiService } from '../api/auction-api.service';
import { SseService } from '../sse/sse.service';
import { SseBidEvent, SseAuctionEndedEvent } from '../sse/sse-event.types';
import { Auction } from '../api/api.types';
import { AuctionState } from './store.types';

const MAX_PROCESSED_IDS = 500;

const initialState: AuctionState = {
  auctions: new Map<string, Auction>(),
  loadingList: false,
  listError: null,
  loadingDetail: false,
  detailError: null,
  processedEventIds: [],
  snipeAlertAuctionIds: new Set<string>()
};

@Injectable({
  providedIn: 'root'
})
export class AuctionStore implements OnDestroy {
  private readonly auctionApi = inject(AuctionApiService);
  private readonly sseService = inject(SseService);

  private readonly state$ = new BehaviorSubject<AuctionState>({ ...initialState, auctions: new Map() });
  private readonly sseSubscription: Subscription;

  readonly auctions$: Observable<Auction[]> = this.state$.pipe(
    map(state => Array.from(state.auctions.values()).sort((a, b) => a.endsAt - b.endsAt))
  );

  readonly loadingList$: Observable<boolean> = this.state$.pipe(
    map(state => state.loadingList)
  );

  readonly listError$: Observable<string | null> = this.state$.pipe(
    map(state => state.listError)
  );

  readonly loadingDetail$: Observable<boolean> = this.state$.pipe(
    map(state => state.loadingDetail)
  );

  readonly detailError$: Observable<string | null> = this.state$.pipe(
    map(state => state.detailError)
  );

  readonly snipeAlertAuctionIds$: Observable<Set<string>> = this.state$.pipe(
    map(state => state.snipeAlertAuctionIds ?? new Set())
  );

  constructor() {
    // Register this store with SseService to avoid circular dependency
    this.sseService.setAuctionStore(this);

    this.sseSubscription = this.sseService.events$.subscribe(event => {
      if (event.type === 'new_bid') {
        this.applyBidEvent(event);
      } else if (event.type === 'auction_ended') {
        this.applyAuctionEndedEvent(event);
      }
      // heartbeat events are intentionally ignored here —
      // they are handled by SseService watchdog only
    });
  }

  getAuction$(id: string): Observable<Auction | undefined> {
    return this.state$.pipe(
      map(state => state.auctions.get(id))
    );
  }

  loadAuctions(): void {
    this.updateState({ loadingList: true, listError: null });

    this.auctionApi.getAuctions().pipe(
      timeout(10000),
      retry(1)
    ).subscribe({
      next: (auctions) => {
        const state = this.state$.value;
        const auctionsMap = new Map(state.auctions);
        auctions.forEach(auction => {
          const existing = auctionsMap.get(auction.id);
          if (existing) {
            // Merge - preserve bidHistory if detail was loaded
            auctionsMap.set(auction.id, {
              ...auction,
              bidHistory: existing.bidHistory,
              lastEventTimestamp: existing.lastEventTimestamp
            });
          } else {
            auctionsMap.set(auction.id, auction);
          }
        });
        this.updateState({ auctions: auctionsMap, loadingList: false, listError: null });
      },
      error: (err) => {
        const message = err?.name === 'TimeoutError' ? 'Request timed out' : (err?.message || 'Failed to load auctions');
        this.updateState({ loadingList: false, listError: message });
      }
    });
  }

  loadAuctionDetail(id: string): void {
    this.updateState({ loadingDetail: true, detailError: null });

    this.auctionApi.getAuctionById(id).pipe(
      timeout(10000),
      retry(1)
    ).subscribe({
      next: (auction) => {
        const state = this.state$.value;
        const auctionsMap = new Map(state.auctions);
        auctionsMap.set(auction.id, {
          ...auction,
          lastEventTimestamp: auction.bidHistory && auction.bidHistory.length > 0
            ? Math.max(...auction.bidHistory.map(b => b.timestamp))
            : 0
        });
        this.updateState({ auctions: auctionsMap, loadingDetail: false, detailError: null });
      },
      error: (err) => {
        const message = err?.name === 'TimeoutError' ? 'Request timed out' : (err?.message || 'Failed to load auction details');
        this.updateState({ loadingDetail: false, detailError: message });
      }
    });
  }

  applyBidEvent(event: SseBidEvent): void {
    const state = this.state$.value;

    // Deduplicate
    if (state.processedEventIds.includes(event.bid_id)) {
      return;
    }

    // Add to processed IDs (FIFO cap at 500)
    const newProcessedIds = [...state.processedEventIds, event.bid_id];
    if (newProcessedIds.length > MAX_PROCESSED_IDS) {
      newProcessedIds.splice(0, newProcessedIds.length - MAX_PROCESSED_IDS);
    }

    const auctionsMap = new Map(state.auctions);
    const auction = auctionsMap.get(event.auctionId);

    if (!auction) {
      this.updateState({ processedEventIds: newProcessedIds });
      return;
    }

    const lastEventTimestamp = auction.lastEventTimestamp ?? 0;
    const existingHistory = auction.bidHistory ?? [];

    const newBidRecord = {
      bidder: event.bidder,
      amount: event.amount,
      timestamp: event.timestamp
    };

    if (event.timestamp < lastEventTimestamp) {
      // Out-of-order: add to history only (sorted), don't update current bid
      const updatedHistory = [...existingHistory, newBidRecord]
        .sort((a, b) => b.timestamp - a.timestamp);
      auctionsMap.set(auction.id, {
        ...auction,
        bidHistory: updatedHistory
      });
    } else {
      // In-order: update current bid, prepend to history
      const updatedHistory = [newBidRecord, ...existingHistory];
      auctionsMap.set(auction.id, {
        ...auction,
        currentBid: event.amount,
        currentBidder: event.bidder,
        bidHistory: updatedHistory,
        bidCount: updatedHistory.length,
        lastEventTimestamp: event.timestamp
      });
    }

    this.updateState({ auctions: auctionsMap, processedEventIds: newProcessedIds });

    // Snipe alert: if new_bid arrives with < 10s remaining, trigger alert
    const updatedAuction = auctionsMap.get(event.auctionId);
    if (updatedAuction) {
      const timeRemaining = updatedAuction.endsAt - Date.now();
      if (timeRemaining > 0 && timeRemaining < 10000) {
        const snipeAlertIds = new Set(this.state$.value.snipeAlertAuctionIds ?? []);
        snipeAlertIds.add(event.auctionId);
        this.updateState({ snipeAlertAuctionIds: snipeAlertIds });
        setTimeout(() => {
          const current = this.state$.value;
          const ids = new Set(current.snipeAlertAuctionIds ?? []);
          ids.delete(event.auctionId);
          this.updateState({ snipeAlertAuctionIds: ids });
        }, 5000);
      }
    }
  }

  applyAuctionEndedEvent(event: SseAuctionEndedEvent): void {
    const state = this.state$.value;
    const auctionsMap = new Map(state.auctions);
    const auction = auctionsMap.get(event.auctionId);

    if (!auction) {
      return;
    }

    auctionsMap.set(event.auctionId, {
      ...auction,
      status: 'ended',
      currentBidder: event.winner,
      currentBid: event.finalPrice
    });

    this.updateState({ auctions: auctionsMap });
  }

  private updateState(partial: Partial<AuctionState>): void {
    this.state$.next({ ...this.state$.value, ...partial });
  }

  ngOnDestroy(): void {
    this.sseSubscription.unsubscribe();
  }
}
