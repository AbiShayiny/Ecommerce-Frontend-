import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminReview, AdminReviewsApi, ReviewModerationHistory } from '../../../../core/api/admin-reviews-api';
import { RatingStarsComponent } from '../../../../shared/components/rating-stars/rating-stars';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-admin-reviews',
  standalone: true,
  imports: [FormsModule, DatePipe, RatingStarsComponent, StatusBadgeComponent],
  templateUrl: './reviews.html',
  styleUrl: './reviews.scss',
})
export class AdminReviewsComponent {
  private readonly api = inject(AdminReviewsApi);

  protected readonly search = signal('');
  protected readonly statusFilter = signal('all');
  protected readonly reviews = signal<AdminReview[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly reason = signal('');
  protected readonly history = signal<ReviewModerationHistory[] | null>(null);
  protected readonly historyReviewId = signal<number | null>(null);
  protected readonly saving = signal<number | null>(null);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);

  protected readonly filteredReviews = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    return this.reviews().filter((r) => {
      if (st !== 'all' && this.statusName(r.moderationStatus) !== st) return false;
      if (q && !`${r.reviewerDisplayName} ${r.comment ?? ''} ${r.productName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  });

  constructor() { this.load(); }

  protected load(page = this.page()): void {
    this.page.set(page);
    this.loading.set(true); this.error.set('');
    this.api.list({ page, pageSize: 100, ...(this.statusFilter() !== 'all' ? { status: this.statusFilter() } : {}), ...(this.search().trim() ? { search: this.search().trim() } : {}) }).subscribe({
      next: result => { this.reviews.set(result.items); this.totalPages.set(result.totalPages || 1); this.loading.set(false); },
      error: () => { this.loading.set(false); this.error.set('Reviews are unavailable.'); },
    });
  }

  protected previousPage(): void { if (this.page() > 1) this.load(this.page() - 1); }
  protected nextPage(): void { if (this.page() < this.totalPages()) this.load(this.page() + 1); }

  protected statusName(value: number | string): string {
    return ({ 1: 'Pending', 2: 'Approved', 3: 'Hidden', 4: 'Rejected' } as Record<string, string>)[String(value)] ?? String(value);
  }

  protected moderate(review: AdminReview, status: 'Approved' | 'Hidden' | 'Rejected'): void {
    if (this.saving()) return;
    this.saving.set(review.id); this.error.set('');
    this.api.moderate(review.id, status, this.reason().trim() || null, review.etag).subscribe({
      next: () => { this.reason.set(''); this.saving.set(null); this.load(); },
      error: error => { this.saving.set(null); this.error.set(error?.status === 409 ? 'This review changed. Reload and try again.' : 'The moderation action failed.'); },
    });
  }

  protected showHistory(review: AdminReview): void {
    this.historyReviewId.set(review.id); this.history.set(null);
    this.api.history(review.id).subscribe({ next: value => this.history.set(value), error: () => this.error.set('Moderation history is unavailable.') });
  }
}

