import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { OnlineService } from '../../core/network/online.service';

@Component({
  selector: 'lib-offline-banner',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!network.online()) {
      <p class="offline" role="status">{{ 'offline.banner' | transloco }}</p>
    }
  `,
  styles: `
    .offline {
      margin: 0;
      padding: var(--space-3) var(--space-4);
      background: var(--warning-soft);
      color: var(--warning);
      font-size: var(--text-sm);
      font-weight: 600;
      text-align: center;
    }
  `,
})
export class OfflineBanner {
  protected readonly network = inject(OnlineService);
}
