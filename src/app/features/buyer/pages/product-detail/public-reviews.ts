import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, input, OnChanges, OnDestroy, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { PublicReviewsPage, PublicReviewsService } from '../../../../core/api/public-reviews.service';

@Component({ selector: 'app-public-reviews', standalone: true, imports: [DatePipe, DecimalPipe], template: `
<section class="panel card" aria-label="Customer reviews">
  <h2>Customer reviews</h2>
  @if (loading()) { <p role="status">Loading reviews...</p> }
  @else if (error()) { <p role="alert">{{ error() }} <button type="button" (click)="load(page())">Retry</button></p> }
  @else if (result(); as data) {
    @if (data.totalReviewCount > 0 && data.averageRating !== null) { <p>Average rating: {{ data.averageRating | number:'1.1-2' }} / 5 ({{ data.totalReviewCount }} reviews)</p> }
    @if (data.items.length) { <div class="reviews-list">@for (review of data.items; track review.id) {
      <article class="review-item"><div class="review-head"><strong>{{ review.reviewerDisplayName }}</strong><span>{{ review.createdAtUtc | date:'mediumDate' }}</span></div>
        <p>Rating: {{ review.rating }} / 5</p>@if (review.comment) { <p>{{ review.comment }}</p> }
      </article>
    }</div> } @else if (data.totalReviewCount === 0) { <p>No reviews yet for this product.</p> }
    @else { <p>No reviews on this page.</p> }
    @if (data.totalPages > 1) { <nav aria-label="Review pages"><button type="button" (click)="load(data.page - 1)" [disabled]="data.page <= 1">Previous</button> Page {{ data.page }} of {{ data.totalPages }} <button type="button" (click)="load(data.page + 1)" [disabled]="data.page >= data.totalPages">Next</button></nav> }
  }
</section>` })
export class PublicReviewsComponent implements OnChanges, OnDestroy {
  readonly productId = input.required<number>();
  private readonly api = inject(PublicReviewsService);
  private subscription?: Subscription;
  private generation = 0;
  protected readonly result = signal<PublicReviewsPage | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly page = signal(1);
  ngOnChanges(): void { this.load(1); }
  ngOnDestroy(): void { this.generation++; this.subscription?.unsubscribe(); }
  protected load(page: number): void {
    this.subscription?.unsubscribe();
    const generation = ++this.generation;
    this.page.set(page); this.result.set(null); this.error.set(''); this.loading.set(true);
    this.subscription = this.api.list(this.productId(), page).subscribe({
      next: data => { if (generation !== this.generation) return; this.result.set(data); this.loading.set(false); },
      error: e => { if (generation !== this.generation) return; this.loading.set(false); this.error.set(e?.status === 404 ? 'This product is no longer available.' : 'Reviews are unavailable.'); },
    });
  }
}
