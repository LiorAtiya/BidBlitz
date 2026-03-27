import { Auction } from '../api/api.types';

export interface AuctionState {
  auctions: Map<string, Auction>;
  loadingList: boolean;
  listError: string | null;
  loadingDetail: boolean;
  detailError: string | null;
  processedEventIds: string[]; // FIFO array capped at 500, used as Set
  snipeAlertAuctionIds: Set<string>;
}

export type BidStatus = 'idle' | 'submitting' | 'accepted' | 'outbid' | 'ended_during_bid' | 'error';

export interface PendingBid {
  status: BidStatus;
  amount?: number;
  bidder?: string;
  errorMessage?: string;
  outbidAmount?: number;
}

export interface MyBidRecord {
  auctionId: string;
  auctionTitle: string;
  amount: number;
  bidder: string;
  timestamp: number;
  bid_id: string;
}

export interface BidState {
  pendingBids: Map<string, PendingBid>;
  myBids: MyBidRecord[];
}
