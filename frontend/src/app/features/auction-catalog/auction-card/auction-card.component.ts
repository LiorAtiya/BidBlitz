import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  OnInit,
  OnDestroy,
  SimpleChanges,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { Subscription } from 'rxjs';
import { Auction } from '../../../core/api/api.types';
import { AuctionStore } from '../../../core/state/auction.store';
import { CountdownTimerComponent } from '../../../shared/components/countdown-timer/countdown-timer.component';
import { BidBadgeComponent, BadgeStatus } from '../../../shared/components/bid-badge/bid-badge.component';
import { SnipeShieldComponent } from '../../../shared/components/snipe-shield/snipe-shield.component';
import { CurrencyIlsPipe } from '../../../shared/pipes/currency-ils.pipe';
import { PulseOnChangeDirective } from '../../../shared/directives/pulse-on-change.directive';

@Component({
  selector: 'app-auction-card',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatRippleModule,
    CountdownTimerComponent,
    BidBadgeComponent,
    SnipeShieldComponent,
    CurrencyIlsPipe,
    PulseOnChangeDirective
  ],
  templateUrl: './auction-card.component.html',
  styleUrl: './auction-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuctionCardComponent implements OnInit, OnChanges, OnDestroy {
  @Input() auction!: Auction;
  @Output() selected = new EventEmitter<string>();

  private readonly auctionStore = inject(AuctionStore);
  private readonly cdr = inject(ChangeDetectorRef);

  isUrgent = false;
  isSnipeAlert = false;
  snipeDisabled = false;

  private snipeAlertSubscription?: Subscription;
  private snipeDisabledTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.snipeAlertSubscription = this.auctionStore.snipeAlertAuctionIds$.subscribe(ids => {
      const wasAlert = this.isSnipeAlert;
      this.isSnipeAlert = ids.has(this.auction?.id);

      // When snipe alert activates, disable bid button for 2s
      if (!wasAlert && this.isSnipeAlert) {
        this.snipeDisabled = true;
        if (this.snipeDisabledTimer) {
          clearTimeout(this.snipeDisabledTimer);
        }
        this.snipeDisabledTimer = setTimeout(() => {
          this.snipeDisabled = false;
          this.cdr.markForCheck();
        }, 2000);
      }

      this.cdr.markForCheck();
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['auction']) {
      this.updateUrgency();
    }
  }

  private updateUrgency(): void {
    if (this.auction) {
      const remaining = this.auction.endsAt - Date.now();
      this.isUrgent = remaining > 0 && remaining < 30000;
    }
  }

  get badgeStatus(): BadgeStatus {
    if (this.auction.status === 'ended') return 'ended';
    if (this.isUrgent) return 'urgent';
    return 'active';
  }

  onCardClick(): void {
    this.selected.emit(this.auction.id);
  }

  onTimerExpired(): void {
    this.isUrgent = false;
  }

  onUrgencyChange(isUrgent: boolean): void {
    this.isUrgent = isUrgent;
  }

  ngOnDestroy(): void {
    this.snipeAlertSubscription?.unsubscribe();
    if (this.snipeDisabledTimer) {
      clearTimeout(this.snipeDisabledTimer);
    }
  }
}
