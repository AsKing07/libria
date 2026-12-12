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
      padding: 0.6rem 1rem;
      background: #fff4dc;
      color: #5a3d00;
      text-align: center;
    }
  `,
})
export class OfflineBanner {
  protected readonly network = inject(OnlineService);
}
