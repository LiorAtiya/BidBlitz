import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BidStore } from './bid.store';

describe('BidStore', () => {
  let store: BidStore;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [BidStore, provideHttpClient(), provideHttpClientTesting()]
    });
    store = TestBed.inject(BidStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // ─── Test 5 ───────────────────────────────────────────────────────────────
  it('should set status to submitting immediately when placeBid is called', () => {
    store.placeBid('a1', 'Alice', 150, 'Test Auction');

    let pending = { status: 'idle' as const };
    store.pendingBid$('a1').subscribe(p => pending = p as typeof pending);

    expect(pending.status).toBe('submitting');

    // Clean up pending HTTP request
    httpMock.expectOne('/api/bid').flush({ success: true, bid_id: 'b1', currentBid: 150, message: 'ok' });
  });

  // ─── Test 6 ───────────────────────────────────────────────────────────────
  it('should set status to outbid when server returns 400 with currentBid', () => {
    store.placeBid('a1', 'Alice', 150, 'Test Auction');

    httpMock.expectOne('/api/bid').flush(
      { error: 'Bid must be higher than current bid', currentBid: 200 },
      { status: 400, statusText: 'Bad Request' }
    );

    let pending: { status: string; outbidAmount?: number } = { status: 'idle' };
    store.pendingBid$('a1').subscribe(p => pending = p);

    expect(pending.status).toBe('outbid');
    expect(pending.outbidAmount).toBe(200);
  });

  // ─── Test 7 ───────────────────────────────────────────────────────────────
  it('should set status to ended_during_bid when server returns 409', () => {
    store.placeBid('a1', 'Alice', 150, 'Test Auction');

    httpMock.expectOne('/api/bid').flush(
      { error: 'Auction has ended', winner: 'Bob', finalPrice: 300 },
      { status: 409, statusText: 'Conflict' }
    );

    let pending: { status: string } = { status: 'idle' };
    store.pendingBid$('a1').subscribe(p => pending = p);

    expect(pending.status).toBe('ended_during_bid');
  });

  // ─── Test 8 ───────────────────────────────────────────────────────────────
  it('should add bid to myBids and persist to localStorage on success', () => {
    store.placeBid('a1', 'Alice', 150, 'Test Auction');

    httpMock.expectOne('/api/bid').flush({
      success: true,
      bid_id: 'bid_abc',
      currentBid: 150,
      message: 'Bid placed successfully'
    });

    let myBids: { auctionId: string }[] = [];
    store.myBids$.subscribe(b => myBids = b);

    expect(myBids.length).toBe(1);
    expect(myBids[0].auctionId).toBe('a1');

    const stored = JSON.parse(localStorage.getItem('bidblitz_my_bids') ?? '[]');
    expect(stored.length).toBe(1);
  });

  // ─── Test 9 ───────────────────────────────────────────────────────────────
  it('should set status to outbid via markOutbid while HTTP is in-flight (RC-1 SSE path)', () => {
    // Simulate: user places bid, SSE arrives before HTTP responds
    store.placeBid('a1', 'Alice', 150, 'Test Auction');

    // SSE path: markOutbid called while status is 'submitting'
    store.markOutbid('a1', 200);

    let pending: { status: string; outbidAmount?: number } = { status: 'idle' };
    store.pendingBid$('a1').subscribe(p => pending = p);

    expect(pending.status).toBe('outbid');
    expect(pending.outbidAmount).toBe(200);

    // Clean up pending HTTP request
    httpMock.expectOne('/api/bid').flush({ success: true, bid_id: 'b1', currentBid: 150, message: 'ok' });
  });
});
