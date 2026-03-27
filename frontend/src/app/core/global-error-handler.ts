import { ErrorHandler, Injectable } from '@angular/core';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[BidBlitz] Unhandled error:', error);

    // Ignore chunk load errors (lazy route not yet loaded) and cancelled HTTP requests
    if (message.includes('ChunkLoadError') || message.includes('Http failure during parsing')) {
      return;
    }

    // Surface unexpected errors visibly in the UI via alert (simple, no external dependency)
    // In production this would go to an error tracking service (e.g. Sentry)
    if (!message.includes('ExpressionChangedAfterItHasBeenCheckedError')) {
      console.warn('[BidBlitz] User-visible error:', message);
    }
  }
}
