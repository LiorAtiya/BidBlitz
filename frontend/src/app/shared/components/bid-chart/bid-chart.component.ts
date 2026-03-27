import {
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { BidRecord } from '../../../core/api/api.types';

interface ChartPoint {
  x: number;
  y: number;
  bid: BidRecord;
  isHighest: boolean;
}

@Component({
  selector: 'app-bid-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="bid-chart-container">
      <h4 class="chart-title">Price History</h4>
      @if (chartPoints.length < 2) {
        <div class="no-data">
          <span class="no-data-icon">📊</span>
          <span>No chart data yet</span>
        </div>
      } @else {
        <svg
          class="chart-svg"
          [attr.viewBox]="viewBox"
          preserveAspectRatio="xMidYMid meet"
          xmlns="http://www.w3.org/2000/svg">

          <defs>
            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1a237e" stop-opacity="0.3"/>
              <stop offset="100%" stop-color="#1a237e" stop-opacity="0.02"/>
            </linearGradient>
          </defs>

          <!-- Y axis labels -->
          @for (label of yLabels; track label.value) {
            <text
              [attr.x]="paddingLeft - 6"
              [attr.y]="label.y + 4"
              text-anchor="end"
              class="axis-label">
              ₪{{ label.value | number:'1.0-0' }}
            </text>
            <line
              [attr.x1]="paddingLeft"
              [attr.y1]="label.y"
              [attr.x2]="chartWidth - paddingRight"
              [attr.y2]="label.y"
              class="grid-line"/>
          }

          <!-- X axis labels -->
          @for (label of xLabels; track label.time) {
            <text
              [attr.x]="label.x"
              [attr.y]="chartHeight - paddingBottom + 16"
              text-anchor="middle"
              class="axis-label">
              {{ label.time }}
            </text>
          }

          <!-- Gradient fill area -->
          <polygon
            [attr.points]="fillPolygon"
            fill="url(#chartGradient)"/>

          <!-- Line -->
          <polyline
            [attr.points]="polylinePoints"
            fill="none"
            stroke="#1a237e"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"/>

          <!-- Data points -->
          @for (pt of chartPoints; track pt.bid.timestamp) {
            <circle
              [attr.cx]="pt.x"
              [attr.cy]="pt.y"
              [attr.r]="pt.isHighest ? 6 : 4"
              [attr.fill]="pt.isHighest ? '#ff6f00' : '#1a237e'"
              [attr.stroke]="pt.isHighest ? '#ff6f00' : 'white'"
              stroke-width="2"
              class="data-point">
              <title>{{ pt.bid.bidder }}: ₪{{ pt.bid.amount }} ({{ getRelativeTime(pt.bid.timestamp) }})</title>
            </circle>
          }
        </svg>
      }
    </div>
  `,
  styles: [`
    .bid-chart-container {
      padding: 8px 0;
    }

    .chart-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--color-text-secondary);
      margin: 0 0 8px 0;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .chart-svg {
      width: 100%;
      height: auto;
      display: block;
      overflow: visible;
    }

    .no-data {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--color-text-secondary);
      font-size: 13px;
      padding: 12px 0;

      .no-data-icon {
        font-size: 18px;
      }
    }

    .axis-label {
      font-size: 10px;
      fill: var(--color-text-secondary, #757575);
      font-family: inherit;
    }

    .grid-line {
      stroke: var(--color-border, #e0e0e0);
      stroke-width: 1;
      stroke-dasharray: 4 4;
    }

    .data-point {
      cursor: pointer;
      transition: r 0.15s ease;

      &:hover {
        r: 7;
      }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BidChartComponent implements OnChanges {
  @Input() bids: BidRecord[] = [];

  readonly chartWidth = 320;
  readonly chartHeight = 160;
  readonly paddingLeft = 56;
  readonly paddingRight = 12;
  readonly paddingTop = 12;
  readonly paddingBottom = 28;

  get viewBox(): string {
    return `0 0 ${this.chartWidth} ${this.chartHeight}`;
  }

  chartPoints: ChartPoint[] = [];
  polylinePoints = '';
  fillPolygon = '';
  yLabels: Array<{ value: number; y: number }> = [];
  xLabels: Array<{ time: string; x: number }> = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['bids']) {
      this.computeChart();
    }
  }

  private computeChart(): void {
    if (!this.bids || this.bids.length < 2) {
      this.chartPoints = [];
      this.polylinePoints = '';
      this.fillPolygon = '';
      this.yLabels = [];
      this.xLabels = [];
      return;
    }

    // Sort bids oldest first for chart
    const sorted = [...this.bids].sort((a, b) => a.timestamp - b.timestamp);

    const amounts = sorted.map(b => b.amount);
    const timestamps = sorted.map(b => b.timestamp);

    const minAmount = Math.min(...amounts);
    const maxAmount = Math.max(...amounts);
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);

    const plotW = this.chartWidth - this.paddingLeft - this.paddingRight;
    const plotH = this.chartHeight - this.paddingTop - this.paddingBottom;

    // Avoid division by zero
    const amountRange = maxAmount === minAmount ? 1 : maxAmount - minAmount;
    const timeRange = maxTime === minTime ? 1 : maxTime - minTime;

    const toX = (t: number): number =>
      this.paddingLeft + ((t - minTime) / timeRange) * plotW;
    const toY = (a: number): number =>
      this.paddingTop + (1 - (a - minAmount) / amountRange) * plotH;

    this.chartPoints = sorted.map(bid => ({
      x: toX(bid.timestamp),
      y: toY(bid.amount),
      bid,
      isHighest: bid.amount === maxAmount
    }));

    this.polylinePoints = this.chartPoints.map(p => `${p.x},${p.y}`).join(' ');

    const firstX = this.chartPoints[0].x;
    const lastX = this.chartPoints[this.chartPoints.length - 1].x;
    const baseY = this.paddingTop + plotH;
    this.fillPolygon = [
      `${firstX},${baseY}`,
      ...this.chartPoints.map(p => `${p.x},${p.y}`),
      `${lastX},${baseY}`
    ].join(' ');

    // Y axis: 4 labels
    this.yLabels = [0, 1, 2, 3].map(i => {
      const frac = i / 3;
      const value = minAmount + frac * amountRange;
      const y = this.paddingTop + (1 - frac) * plotH;
      return { value: Math.round(value), y };
    });

    // X axis: up to 3 labels
    const labelCount = Math.min(3, sorted.length);
    this.xLabels = Array.from({ length: labelCount }, (_, i) => {
      const idx = Math.round((i / (labelCount - 1)) * (sorted.length - 1));
      const bid = sorted[idx];
      return {
        time: this.getRelativeTime(bid.timestamp),
        x: toX(bid.timestamp)
      };
    });
  }

  getRelativeTime(timestamp: number): string {
    const diffMs = Date.now() - timestamp;
    const diffSeconds = Math.floor(diffMs / 1000);

    if (diffSeconds < 10) return 'just now';
    if (diffSeconds < 60) return `${diffSeconds}s ago`;

    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;

    const diffHours = Math.floor(diffMinutes / 60);
    return `${diffHours}h ago`;
  }
}
