import { Injectable, inject, OnDestroy } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { SseEvent } from './sse-event.types';
import { environment } from '../../../environments/environment';

export type ConnectionStatus = 'connected' | 'disconnected' | 'reconnecting';

@Injectable({
  providedIn: 'root'
})
export class SseService implements OnDestroy {
  readonly connectionStatus$ = new BehaviorSubject<ConnectionStatus>('disconnected');
  readonly events$ = new Subject<SseEvent>();

  private eventSource: EventSource | null = null;
  private reconnectAttempt = 0;
  private readonly backoffDelays = [1000, 2000, 4000, 8000, 16000, 30000];
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatWatchdog: ReturnType<typeof setTimeout> | null = null;
  private readonly heartbeatTimeout = 20000;
  private readonly streamUrl = `${environment.apiBaseUrl}/api/stream`;

  // Lazily injected to avoid circular dependency
  private _auctionStore: { loadAuctions(): void } | null = null;

  setAuctionStore(store: { loadAuctions(): void }): void {
    this._auctionStore = store;
  }

  connect(): void {
    this.cleanup();
    this.createEventSource();
  }

  disconnect(): void {
    this.cleanup();
    this.connectionStatus$.next('disconnected');
  }

  private createEventSource(): void {
    try {
      this.eventSource = new EventSource(this.streamUrl);

      this.eventSource.addEventListener('connected', (event: MessageEvent) => {
        this.reconnectAttempt = 0;
        this.connectionStatus$.next('connected');
        this.resetHeartbeatWatchdog();
        if (this._auctionStore) {
          this._auctionStore.loadAuctions();
        }
      });

      this.eventSource.addEventListener('new_bid', (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          this.events$.next({ type: 'new_bid', ...data });
        } catch (e) {
          console.error('Failed to parse new_bid event', e);
        }
      });

      this.eventSource.addEventListener('auction_ended', (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          this.events$.next({ type: 'auction_ended', ...data });
        } catch (e) {
          console.error('Failed to parse auction_ended event', e);
        }
      });

      this.eventSource.addEventListener('heartbeat', (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          this.events$.next({ type: 'heartbeat', ...data });
          this.resetHeartbeatWatchdog();
        } catch (e) {
          console.error('Failed to parse heartbeat event', e);
        }
      });

      this.eventSource.onerror = () => {
        this.connectionStatus$.next('reconnecting');
        this.scheduleReconnect();
      };

    } catch (e) {
      console.error('Failed to create EventSource', e);
      this.connectionStatus$.next('reconnecting');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      return;
    }
    this.cleanup(false);
    const delay = this.backoffDelays[Math.min(this.reconnectAttempt, this.backoffDelays.length - 1)];
    this.reconnectAttempt++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.createEventSource();
    }, delay);
  }

  private resetHeartbeatWatchdog(): void {
    if (this.heartbeatWatchdog) {
      clearTimeout(this.heartbeatWatchdog);
    }
    this.heartbeatWatchdog = setTimeout(() => {
      this.connectionStatus$.next('reconnecting');
      this.scheduleReconnect();
    }, this.heartbeatTimeout);
  }

  private cleanup(clearReconnectTimer = true): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    if (this.heartbeatWatchdog) {
      clearTimeout(this.heartbeatWatchdog);
      this.heartbeatWatchdog = null;
    }
    if (clearReconnectTimer && this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  ngOnDestroy(): void {
    this.cleanup();
    this.connectionStatus$.complete();
    this.events$.complete();
  }
}
