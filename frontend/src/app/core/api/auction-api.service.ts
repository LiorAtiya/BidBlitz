import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Auction } from './api.types';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuctionApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  getAuctions(): Observable<Auction[]> {
    return this.http.get<Auction[]>(`${this.baseUrl}/api/auctions`);
  }

  getAuctionById(id: string): Observable<Auction> {
    return this.http.get<Auction>(`${this.baseUrl}/api/auctions/${id}`);
  }
}
