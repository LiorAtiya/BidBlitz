import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { Auction } from '../../../core/api/api.types';
import { CountdownTimerComponent } from '../../../shared/components/countdown-timer/countdown-timer.component';
import { BidBadgeComponent, BadgeStatus } from '../../../shared/components/bid-badge/bid-badge.component';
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
    CurrencyIlsPipe,
    PulseOnChangeDirective
  ],
  templateUrl: './auction-card.component.html',
  styleUrl: './auction-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuctionCardComponent implements OnChanges {
  @Input() auction!: Auction;
  @Output() selected = new EventEmitter<string>();

  isUrgent = false;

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
}
