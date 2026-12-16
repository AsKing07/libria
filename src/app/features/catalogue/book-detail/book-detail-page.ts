import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { OnlineService } from '../../../core/network/online.service';
import {
  BookCover,
  Button,
  EmptyState,
  ErrorState,
  LoadingCards,
  PageHeader,
  Icon,
} from '../../../shared/ui';
import type { BookDetail } from './book-detail.model';
import {
  ApiTimeoutError,
  BookDetailService,
  BookNotFoundError,
  InvalidBookDataError,
  InvalidBookIdentifierError,
} from './book-detail.service';

type DetailState =
  | { type: 'loading' }
  | { type: 'loaded'; book: BookDetail }
  | { type: 'invalid' }
  | { type: 'not-found' }
  | { type: 'network' }
  | { type: 'timeout' }
  | { type: 'invalid-data' }
  | { type: 'api' };

@Component({
  selector: 'lib-book-detail-page',
  imports: [
    TranslocoPipe,
    RouterLink,
    BookCover,
    Button,
    EmptyState,
    ErrorState,
    LoadingCards,
    PageHeader,
    Icon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-detail-page.html',
  styleUrl: './book-detail-page.scss',
})
export default class BookDetailPage {
  protected readonly state = signal<DetailState>({ type: 'loading' });
  readonly loadedBook = computed(() => {
    const state = this.state();
    return state.type === 'loaded' ? state.book : null;
  });
  private readonly network = inject(OnlineService);
  private readonly route = inject(ActivatedRoute);
  private readonly books = inject(BookDetailService);
  private readonly destroyRef = inject(DestroyRef);
  private requestSequence = 0;

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      void this.load(params.get('id'));
    });
  }

  protected retry(): void {
    void this.load(this.route.snapshot.paramMap.get('id'));
  }

  protected readUrl(book: BookDetail): string {
    return `https://openlibrary.org/works/${book.sourceId}`;
  }

  protected formatKey(status: 'available' | 'unavailable' | 'unverified'): string {
    return `bookDetail.formats.${status}`;
  }

  private async load(id: string | null): Promise<void> {
    const sequence = ++this.requestSequence;
    if (!id) {
      this.state.set({ type: 'invalid' });
      return;
    }
    if (!this.network.online()) {
      this.state.set({ type: 'network' });
      return;
    }
    this.state.set({ type: 'loading' });
    try {
      const book = await this.books.getBySourceId(id);
      if (sequence === this.requestSequence) this.state.set({ type: 'loaded', book });
    } catch (error) {
      if (sequence !== this.requestSequence) return;
      if (error instanceof InvalidBookIdentifierError) this.state.set({ type: 'invalid' });
      else if (error instanceof BookNotFoundError) this.state.set({ type: 'not-found' });
      else if (error instanceof InvalidBookDataError) this.state.set({ type: 'invalid-data' });
      else if (error instanceof ApiTimeoutError) this.state.set({ type: 'timeout' });
      else if (error instanceof HttpErrorResponse)
        this.state.set(error.status === 0 ? { type: 'network' } : { type: 'api' });
      else this.state.set({ type: 'api' });
    }
  }
}
