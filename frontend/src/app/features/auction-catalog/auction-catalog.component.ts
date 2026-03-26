import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { AuctionStore } from '../../core/state/auction.store';
import { Auction } from '../../core/api/api.types';
import { AuctionCardComponent } from './auction-card/auction-card.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-auction-catalog',
  standalone: true,
  imports: [CommonModule, AuctionCardComponent, MatProgressSpinnerModule],
  templateUrl: './auction-catalog.component.html',
  styleUrl: './auction-catalog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuctionCatalogComponent implements OnInit {
  private readonly auctionStore = inject(AuctionStore);
  private readonly router = inject(Router);

  readonly auctions$: Observable<Auction[]> = this.auctionStore.auctions$;
  readonly loadingList$: Observable<boolean> = this.auctionStore.loadingList$;
  readonly listError$: Observable<string | null> = this.auctionStore.listError$;

  readonly skeletonItems = Array(6).fill(null);

  ngOnInit(): void {
    this.auctionStore.loadAuctions();
  }

  trackByAuction(_index: number, auction: Auction): string {
    return auction.id;
  }

  onAuctionSelected(auctionId: string): void {
    this.router.navigate(['/auctions', auctionId]);
  }

  retry(): void {
    this.auctionStore.loadAuctions();
  }
}
