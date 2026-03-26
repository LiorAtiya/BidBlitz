import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BidResponse } from './api.types';
import { environment } from '../../../environments/environment';

export interface PlaceBidRequest {
  auctionId: string;
  bidder: string;
  amount: number;
}

@Injectable({
  providedIn: 'root'
})
export class BidApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  placeBid(request: PlaceBidRequest): Observable<BidResponse> {
    return this.http.post<BidResponse>(`${this.baseUrl}/api/bid`, request);
  }
}
