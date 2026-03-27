import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuctionStore } from './auction.store';
import { SseService } from '../sse/sse.service';
import { Subject } from 'rxjs';
import { SseEvent } from '../sse/sse-event.types';
import { Auction } from '../api/api.types';

// Mock SseService — no real EventSource in tests
const mockSseEvents$ = new Subject<SseEvent>();
const mockSseService = {
  events$: mockSseEvents$.asObservable(),
  connectionStatus$: { subscribe: () => ({ unsubscribe: () => {} }) },
  setAuctionStore: () => {}
};

const mockAuction: Auction = {
  id: 'a1',
  title: 'Test Auction',
  image: '🎮',
  startPrice: 100,
  currentBid: 100,
  currentBidder: null,
  endsAt: Date.now() + 180000,
  status: 'active',
  bidCount: 0,
  bidHistory: []
};

describe('AuctionStore', () => {
  let store: AuctionStore;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuctionStore,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SseService, useValue: mockSseService }
      ]
    });
    store = TestBed.inject(AuctionStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  // ─── Test 1 ───────────────────────────────────────────────────────────────
  it('should deduplicate SSE events with the same bid_id', () => {
    // Seed the store with an auction
    store['updateState']({
      auctions: new Map([['a1', { ...mockAuction }]])
    });

    const event = {
      type: 'new_bid' as const,
      auctionId: 'a1',
      bidder: 'Alice',
      amount: 150,
      previousBid: 100,
      timestamp: Date.now(),
      bid_id: 'bid_unique_123'
    };

    // Apply the same event twice
    store.applyBidEvent(event);
    store.applyBidEvent(event);

    let auctions: Auction[] = [];
    store.auctions$.subscribe(a => auctions = a);

    const a1 = auctions.find(a => a.id === 'a1')!;
    // bidHistory should have exactly 1 entry, not 2
    expect(a1.bidHistory?.length).toBe(1);
    expect(a1.currentBid).toBe(150);
  });

  // ─── Test 2 ───────────────────────────────────────────────────────────────
  it('should NOT update currentBid for out-of-order SSE events (older timestamp)', () => {
    const now = Date.now();
    store['updateState']({
      auctions: new Map([['a1', {
        ...mockAuction,
        currentBid: 200,
        lastEventTimestamp: now
      }]])
    });

    // Stale event — timestamp is older than lastEventTimestamp
    store.applyBidEvent({
      type: 'new_bid',
      auctionId: 'a1',
      bidder: 'Bob',
      amount: 150,
      previousBid: 100,
      timestamp: now - 5000, // 5 seconds older
      bid_id: 'bid_stale_456'
    });

    let auctions: Auction[] = [];
    store.auctions$.subscribe(a => auctions = a);

    const a1 = auctions.find(a => a.id === 'a1')!;
    // currentBid must NOT be overwritten by stale event
    expect(a1.currentBid).toBe(200);
    // But the stale bid IS added to history
    expect(a1.bidHistory?.length).toBe(1);
  });

  // ─── Test 3 ───────────────────────────────────────────────────────────────
  it('should mark auction as ended when auction_ended event is received', () => {
    store['updateState']({
      auctions: new Map([['a1', { ...mockAuction }]])
    });

    store.applyAuctionEndedEvent({
      type: 'auction_ended',
      auctionId: 'a1',
      title: 'Test Auction',
      winner: 'Alice',
      finalPrice: 250,
      timestamp: Date.now()
    });

    let auctions: Auction[] = [];
    store.auctions$.subscribe(a => auctions = a);

    const a1 = auctions.find(a => a.id === 'a1')!;
    expect(a1.status).toBe('ended');
    expect(a1.currentBidder).toBe('Alice');
    expect(a1.currentBid).toBe(250);
  });

  // ─── Test 4 ───────────────────────────────────────────────────────────────
  it('should set listError when loadAuctions times out', fakeAsync(() => {
    store.loadAuctions();

    // Advance past the 10s timeout — triggers timeout on first attempt
    tick(11000);
    // retry(1) fires a second request — advance past that timeout too
    tick(11000);

    let error: string | null = null;
    store.listError$.subscribe(e => error = e);

    expect(error).toBeTruthy();
    expect(error).toContain('timed out');

    // timeout() cancels both requests — they are already cancelled, just drain them
    httpMock.match('/api/auctions');
  }));

  // ─── Test 5 ───────────────────────────────────────────────────────────────
  it('should update currentBid and bidder on valid in-order new_bid event', () => {
    store['updateState']({
      auctions: new Map([['a1', { ...mockAuction }]])
    });

    store.applyBidEvent({
      type: 'new_bid',
      auctionId: 'a1',
      bidder: 'Charlie',
      amount: 175,
      previousBid: 100,
      timestamp: Date.now(),
      bid_id: 'bid_valid_789'
    });

    let auctions: Auction[] = [];
    store.auctions$.subscribe(a => auctions = a);

    const a1 = auctions.find(a => a.id === 'a1')!;
    expect(a1.currentBid).toBe(175);
    expect(a1.currentBidder).toBe('Charlie');
    expect(a1.bidHistory?.[0].bidder).toBe('Charlie');
  });
});
