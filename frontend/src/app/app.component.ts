import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SseService, ConnectionStatus } from './core/sse/sse.service';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent implements OnInit {
  private readonly sseService = inject(SseService);

  readonly connectionStatus$: Observable<ConnectionStatus> = this.sseService.connectionStatus$;

  ngOnInit(): void {
    this.sseService.connect();
  }

  getStatusLabel(status: ConnectionStatus): string {
    switch (status) {
      case 'connected': return 'Live';
      case 'reconnecting': return 'Reconnecting...';
      case 'disconnected': return 'Disconnected';
    }
  }
}
