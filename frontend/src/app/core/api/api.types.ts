export interface Auction {
  id: string;
  title: string;
  image: string;
  startPrice: number;
  currentBid: number;
  currentBidder: string | null;
  endsAt: number;
  status: 'active' | 'ended';
  bidCount?: number;
  bidHistory?: BidRecord[];
  lastEventTimestamp?: number;
}

export interface BidRecord {
  bidder: string;
  amount: number;
  timestamp: number;
}

export interface BidResponse {
  success: boolean;
  bid_id: string;
  currentBid: number;
  message: string;
}

export interface BidError {
  error: string;
  currentBid?: number;
  winner?: string;
  finalPrice?: number;
}
