import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { AuctionStore } from '../../core/state/auction.store';
import { Auction } from '../../core/api/api.types';
import { BidFormComponent } from './bid-form/bid-form.component';
import { BidHistoryComponent } from './bid-history/bid-history.component';
import { CountdownTimerComponent } from '../../shared/components/countdown-timer/countdown-timer.component';
import { BidBadgeComponent } from '../../shared/components/bid-badge/bid-badge.component';
import { SnipeShieldComponent } from '../../shared/components/snipe-shield/snipe-shield.component';
import { CurrencyIlsPipe } from '../../shared/pipes/currency-ils.pipe';
import { PulseOnChangeDirective } from '../../shared/directives/pulse-on-change.directive';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { BadgeStatus } from '../../shared/components/bid-badge/bid-badge.component';

@Component({
  selector: 'app-auction-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    BidFormComponent,
    BidHistoryComponent,
    CountdownTimerComponent,
    BidBadgeComponent,
    SnipeShieldComponent,
    CurrencyIlsPipe,
    PulseOnChangeDirective
  ],
  templateUrl: './auction-detail.component.html',
  styleUrl: './auction-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuctionDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auctionStore = inject(AuctionStore);

  readonly auction$: Observable<Auction | undefined> = this.route.params.pipe(
    switchMap(params => this.auctionStore.getAuction$(params['id']))
  );

  readonly loadingDetail$: Observable<boolean> = this.auctionStore.loadingDetail$;
  readonly detailError$: Observable<string | null> = this.auctionStore.detailError$;

  isUrgent = false;

  ngOnInit(): void {
    const id = this.route.snapshot.params['id'];
    this.auctionStore.loadAuctionDetail(id);
  }

  goBack(): void {
    this.router.navigate(['/auctions']);
  }

  getBadgeStatus(auction: Auction): BadgeStatus {
    if (auction.status === 'ended') return 'ended';
    const remaining = auction.endsAt - Date.now();
    if (remaining < 30000) return 'urgent';
    return 'active';
  }

  onTimerExpired(): void {
    this.isUrgent = false;
  }

  checkUrgency(auction: Auction): boolean {
    const remaining = auction.endsAt - Date.now();
    return remaining > 0 && remaining < 30000;
  }

  trackBid(_index: number, bid: { bidder: string; amount: number; timestamp: number }): number {
    return bid.timestamp;
  }
}
