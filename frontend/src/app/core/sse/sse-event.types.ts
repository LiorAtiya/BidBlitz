export interface SseBidEvent {
  type: 'new_bid';
  auctionId: string;
  bidder: string;
  amount: number;
  previousBid: number;
  timestamp: number;
  bid_id: string;
}

export interface SseAuctionEndedEvent {
  type: 'auction_ended';
  auctionId: string;
  title: string;
  winner: string | null;
  finalPrice: number;
  timestamp: number;
}

export interface SseHeartbeatEvent {
  type: 'heartbeat';
  timestamp: number;
}

export type SseEvent = SseBidEvent | SseAuctionEndedEvent | SseHeartbeatEvent;
