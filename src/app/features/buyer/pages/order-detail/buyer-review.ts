
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  effect,
  inject,
  Input,
  OnChanges,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BuyerOrderDetail, BuyerOrderItem, validOrderId } from '../../../../core/api/buyer-orders-api';
import {
  BuyerReviewsApi,
  ReviewResponse,
  ReviewWrite,
  VersionedReview,
  validReviewEtag
} from '../../../../core/api/buyer-reviews-api';
import { AuthService } from '../../../../core/services/auth.service';
import { finalize } from 'rxjs';

type Action = 'create' | 'update' | 'delete';

@Component({
  selector: 'app-buyer-review',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section aria-label="Review purchased product">
      <h3>Review {{ item.productName }}</h3>

      @if (!eligible()) {
        <p>Reviews require a paid, collected purchase.</p>
      } @else {
        @if (lookupLoading()) {
          <p role="status">Checking your review for this purchase...</p>
        }

        @if (!lookupComplete() && !lookupLoading() && !blocked()) {
          <button type="button" (click)="loadOwnedReview()">
            Check for an existing review
          </button>
        }

        @if (message()) {
          <p role="status">
            {{ message() }}
            <a [routerLink]="['/products', item.productId]">
              View product reviews
            </a>
          </p>
        }

        @if (error()) {
          <p role="alert">{{ error() }}</p>
        }

        @if (blocked() && eligible()) {
          <button
            type="button"
            [disabled]="lookupLoading()"
            (click)="verifyAfterUncertainOutcome()"
          >
            Check current review
          </button>
        }

        @if (owned(); as review) {
          <p>Your review: {{ review.rating }} / 5</p>
          @if (review.comment) {
            <p>{{ review.comment }}</p>
          }
          <p>Moderation status: {{ moderationStatusLabel(review.moderationStatus) }}</p>
          @if (review.moderationReason) {
            <p>Moderation reason: {{ review.moderationReason }}</p>
          }
        }

        @if (lookupComplete() && !blocked()) {
          <form (ngSubmit)="prepare(owned() ? 'update' : 'create')">
            <label>
              Rating
              <select
                name="rating"
                [(ngModel)]="rating"
                [disabled]="saving() || confirmation() !== null"
              >
                <option [ngValue]="0">Select rating</option>
                @for (n of ratings; track n) {
                  <option [ngValue]="n">{{ n }}</option>
                }
              </select>
            </label>

            <label>
              Comment (optional, maximum 1000 characters)
              <textarea
                name="comment"
                [(ngModel)]="comment"
                maxlength="1000"
                [disabled]="saving() || confirmation() !== null"
              ></textarea>
            </label>

            <button
              type="submit"
              [disabled]="saving() || confirmation() !== null"
            >
              {{ owned() ? 'Review changes' : 'Review submission' }}
            </button>
          </form>

          @if (owned()) {
            <button
              type="button"
              [disabled]="saving() || confirmation() !== null"
              (click)="prepare('delete')"
            >
              Delete review
            </button>
          }

          @if (confirmation(); as action) {
            <div role="group" aria-label="Confirm review action">
              <p>Confirm {{ action }} review?</p>

              <button type="button" [disabled]="saving()" (click)="submit()">
                {{ saving() ? 'Saving...' : 'Confirm review action' }}
              </button>

              <button
                type="button"
                [disabled]="saving()"
                (click)="confirmation.set(null)"
              >
                Cancel
              </button>
            </div>
          }
        }
      }
    </section>
  `
})
export class BuyerReviewComponent implements OnChanges {
  @Input({ required: true }) order!: BuyerOrderDetail;
  @Input({ required: true }) item!: BuyerOrderItem;

  private readonly api = inject(BuyerReviewsApi);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);

  private version = -1;
  private etag = '';
  private sessionKey: string | undefined;
  private generation = 0;
  private reviewLookup = 0;

  protected readonly ratings = [1, 2, 3, 4, 5];
  protected rating = 0;
  protected comment = '';

  protected readonly owned = signal<ReviewResponse | null>(null);
  protected readonly saving = signal(false);
  protected readonly blocked = signal(false);
  protected readonly confirmation = signal<Action | null>(null);
  protected readonly error = signal('');
  protected readonly message = signal('');

  protected readonly lookupComplete = signal(false);
  protected readonly lookupLoading = signal(false);

  constructor() {
    effect(() => {
      const session = this.auth.session();
      const version = this.auth.sessionVersion();

      const key = JSON.stringify([
        session.status,
        session.status === 'authenticated' ? session.userId : null,
        session.status === 'authenticated' ? session.role : null,
        version
      ]);

      if (this.sessionKey === key) return;

      const first = this.sessionKey === undefined;
      this.sessionKey = key;
      this.version = version;

      if (!first) {
        this.reset();
        this.version = -1;
      }
    });

    this.destroy.onDestroy(() => {
      this.generation++;
      this.owned.set(null);
      this.comment = '';
    });
  }

  ngOnChanges(): void {
    this.reset();
    this.version = this.auth.sessionVersion();

    if (this.eligible()) {
      const key = this.pendingKey();
      try {
        if (!key || localStorage.getItem(key) !== null) {
          this.blocked.set(true);
          this.error.set('A previous review outcome is uncertain. Contact support before submitting again.');
          return;
        }
      } catch {
        this.blocked.set(true);
        this.error.set('Review safety state is unavailable. Contact support before submitting.');
        return;
      }
      this.loadOwnedReview();
    }
  }

  private reset(): void {
    this.generation++;
    this.reviewLookup++;

    this.owned.set(null);
    this.etag = '';
    this.rating = 0;
    this.comment = '';

    this.saving.set(false);
    this.blocked.set(false);
    this.confirmation.set(null);
    this.error.set('');
    this.message.set('');

    this.lookupComplete.set(false);
    this.lookupLoading.set(false);
  }

  protected eligible(): boolean {
    const payment = this.order?.payment;
    const session = this.auth.session();

    return this.version === this.auth.sessionVersion() &&
      session.status === 'authenticated' &&
      session.role === 'Buyer' &&
      this.auth.isBuyerSignedIn() &&
      validOrderId(this.order?.orderId ?? '') &&
      Number.isSafeInteger(this.item?.productId) &&
      this.item.productId > 0 &&
      this.item.productId <= 2147483647 &&
      this.order.items.some(i => i.productId === this.item.productId) &&
      this.order.fulfillmentProgress === 'Collected' &&
      !!this.order.collectedAtUtc &&
      !!payment &&
      (payment.status === 3 || payment.status === 'Paid') &&
      (payment.method === 1 ||
        payment.method === 2 ||
        payment.method === 'OnlinePaymentAndCollect' ||
        payment.method === 'PayOnCollection') &&
      (this.order.orderPaymentState === 2 ||
        this.order.orderPaymentState === 'PaymentConfirmed') &&
      payment.amountDue === this.order.total &&
      /^[A-Z]{3}$/.test(this.order.currency);
  }

  protected moderationStatusLabel(status: number | string | null | undefined): string {
    if (typeof status === 'number') {
      return ['Unknown', 'Pending', 'Approved', 'Hidden', 'Rejected'][status] ?? String(status);
    }

    return typeof status === 'string' && status.length
      ? status.replace(/([a-z])([A-Z])/g, '$1 $2')
      : 'Unknown';
  }

  protected loadOwnedReview(): void {
    if (
      !this.eligible() ||
      this.lookupLoading() ||
      this.lookupComplete() ||
      this.blocked()
    ) {
      return;
    }

    this.lookup();
  }

  protected verifyAfterUncertainOutcome(): void {
    if (!this.eligible() || this.lookupLoading()) return;

    this.lookup();
  }

  private lookup(): void {
    const generation = this.generation;
    const version = this.version;
    const lookup = ++this.reviewLookup;
    const orderId = this.order.orderId;
    const productId = this.item.productId;

    this.lookupLoading.set(true);
    this.error.set('');

    this.api.getOwned(orderId, productId).subscribe({
      next: value => {
        if (
          !this.valid(generation, version, orderId, productId) ||
          lookup !== this.reviewLookup
        ) {
          return;
        }

        this.lookupLoading.set(false);

        if (value === null) {
          this.owned.set(null);
          this.etag = '';

          if (this.blocked()) {
            this.error.set(
              'No existing review was found, but the previous operation outcome cannot be confirmed. Contact support before submitting again.'
            );
            return;
          }

          this.lookupComplete.set(true);
          return;
        }

        const review = value.review;

        if (
          !this.validEtag(value.etag) ||
          !Number.isSafeInteger(review.id) ||
          review.id <= 0 ||
          !Number.isInteger(review.rating) ||
          review.rating < 1 ||
          review.rating > 5 ||
          (review.comment !== null && typeof review.comment !== 'string')
        ) {
          this.blocked.set(true);
          this.error.set('Your existing review could not be verified.');
          return;
        }

        this.etag = value.etag;
        this.owned.set(review);
        this.rating = review.rating;
        this.comment = review.comment ?? '';
        this.lookupComplete.set(true);

        if (this.blocked()) {
          const key = this.pendingKey();
          try {
            if (!key || localStorage.getItem(key) !== null) {
              this.error.set('Current review loaded, but the previous operation outcome remains uncertain. Contact support before submitting again.');
              return;
            }
          } catch { this.error.set('Review safety state is unavailable.'); return; }
          this.message.set('Current review loaded.');
          this.blocked.set(false);
        }
      },

      error: () => {
        if (
          !this.valid(generation, version, orderId, productId) ||
          lookup !== this.reviewLookup
        ) {
          return;
        }

        this.lookupLoading.set(false);
        this.blocked.set(true);
        this.error.set(
          'Your review could not be verified. Reload the order before trying again.'
        );
      }
    });
  }

  protected prepare(action: Action): void {
    if (
      !this.eligible() ||
      !this.lookupComplete() ||
      this.saving() ||
      this.blocked() ||
      this.confirmation()
    ) {
      return;
    }

    if (action !== 'create' && !this.owned()) return;
    if (action === 'create' && this.owned()) return;

    if (
      action !== 'delete' &&
      (
        !Number.isInteger(this.rating) ||
        this.rating < 1 ||
        this.rating > 5 ||
        this.comment.length > 1000
      )
    ) {
      this.error.set(
        'Select a rating from 1 to 5 and use at most 1000 characters.'
      );
      return;
    }

    this.error.set('');
    this.confirmation.set(action);
  }


protected submit(): void {
  if (!this.confirmation() || this.saving() || this.blocked()) return;
  const key = this.pendingKey();
  if (!key || !navigator.locks) {
    this.blocked.set(true);
    this.error.set('Review safety controls are unavailable. Contact support before submitting.');
    return;
  }
  const generation = this.generation;
  const version = this.version;
  const orderId = this.order.orderId;
  const productId = this.item.productId;
  navigator.locks.request(key, { ifAvailable: true }, lock => {
    if (!this.valid(generation, version, orderId, productId)) return;
    if (!lock) {
      this.blocked.set(true);
      this.error.set('A review action is already in progress. Check the current review before trying again.');
      return;
    }
    return new Promise<void>(resolve => this.submitLocked(resolve));
  }).catch(() => {
    if (this.valid(generation, version, orderId, productId)) {
      this.blocked.set(true);
      this.error.set('Review safety controls are unavailable. Contact support before submitting.');
    }
  });
}

private submitLocked(release: () => void): void {
  const action = this.confirmation();

  if (
    !action ||
    !this.eligible() ||
    !this.lookupComplete() ||
    this.saving() ||
    this.blocked()
  ) {
    release();
    return;
  }

  const current = this.owned();

  if (
    (action === 'create' && current) ||
    (action !== 'create' && !current)
  ) {
    release();
    return;
  }

  if (action !== 'create' && !this.validEtag(this.etag)) {
    this.blocked.set(true);
    this.error.set('Reload the review before making changes.');
    release();
    return;
  }

  const generation = this.generation;
  const version = this.version;
  const orderId = this.order.orderId;
  const productId = this.item.productId;
  const markerKey = this.pendingKey();
  try {
    if (!markerKey || localStorage.getItem(markerKey) !== null) throw new Error('Pending review');
    localStorage.setItem(markerKey, 'pending');
  } catch {
    this.blocked.set(true);
    this.error.set('Review safety state is unavailable or a previous outcome is uncertain. Contact support before submitting.');
    release();
    return;
  }
  const clearMarker = (): boolean => {
    try {
      if (localStorage.getItem(markerKey) !== 'pending') return false;
      localStorage.removeItem(markerKey);
      return true;
    } catch { return false; }
  };

  const body: ReviewWrite = {
    rating: this.rating,
    comment: this.comment.trim() || null
  };

  this.saving.set(true);
  this.error.set('');
  this.message.set('');

  const handleFailure = (error: unknown): void => {
    if (!this.valid(generation, version, orderId, productId)) return;

    this.saving.set(false);
    this.confirmation.set(null);

    const status =
      error instanceof HttpErrorResponse ? error.status : 0;

    if ([400, 401, 403, 404, 409, 412, 428].includes(status) && !clearMarker()) {
      this.blocked.set(true);
      this.error.set('Review safety state could not be verified. Contact support before submitting again.');
      return;
    }

    if (status === 400) {
      this.error.set(
        'The server rejected the review. Check the rating and comment.'
      );
      return;
    }

    if ([401, 403, 404, 409, 412, 428].includes(status)) {
      this.blocked.set(true);
      this.owned.set(null);
      this.etag = '';
      this.error.set(
        'The review or purchase changed or is unavailable. Check the current review before trying again.'
      );
      return;
    }

    this.blocked.set(true);
    this.owned.set(null);
    this.etag = '';
    this.error.set(
      'The review outcome is uncertain. You can check the current review, but it cannot confirm this action. Contact support before submitting again.'
    );
  };

  if (action === 'delete') {
    this.api.delete(current!.id, this.etag).pipe(finalize(release)).subscribe({
      next: () => {
        if (!this.valid(generation, version, orderId, productId)) return;

        if (!clearMarker()) { this.blocked.set(true); this.error.set('Review safety state could not be verified. Contact support.'); return; }

        this.saving.set(false);
        this.confirmation.set(null);
        this.owned.set(null);
        this.etag = '';
        this.rating = 0;
        this.comment = '';
        this.message.set(
          'Review deleted. Open the product to refresh its public reviews.'
        );
      },
      error: handleFailure
    });

    return;
  }

  const request = action === 'create'
    ? this.api.create(orderId, productId, body)
    : this.api.update(current!.id, body, this.etag);

  request.pipe(finalize(release)).subscribe({
    next: (versioned: VersionedReview) => {
      if (!this.valid(generation, version, orderId, productId)) return;

      this.saving.set(false);
      this.confirmation.set(null);

      const review = versioned.review;

      if (
        !review ||
        !this.validEtag(versioned.etag) ||
        !Number.isSafeInteger(review.id) ||
        review.id <= 0 ||
        review.id > 2147483647 ||
        typeof review.orderId !== 'string' ||
        review.orderId.toLowerCase() !== orderId.toLowerCase() ||
        review.productId !== productId ||
        !Number.isInteger(review.rating) ||
        review.rating < 1 ||
        review.rating > 5 ||
        (action === 'update' && review.id !== current!.id)
      ) {
        this.blocked.set(true);
        this.error.set(
          'The server response could not be verified. Contact support before trying again.'
        );
        return;
      }

      if (!clearMarker()) { this.blocked.set(true); this.error.set('Review safety state could not be verified. Contact support.'); return; }

      this.etag = versioned.etag;
      this.owned.set(review);
      this.rating = review.rating;
      this.comment = review.comment ?? '';
      this.message.set(
        'Review saved. Open the product to refresh its public reviews.'
      );
    },
    error: handleFailure
  });
}



  private validEtag(value: string): boolean {
    return validReviewEtag(value);
  }

  private pendingKey(): string | null {
    const session = this.auth.session();
    return session.status === 'authenticated' && session.role === 'Buyer'
      ? `bidlify-review-pending:${session.userId}:${this.order.orderId.toLowerCase()}:${this.item.productId}` : null;
  }

  private valid(
    generation: number,
    version: number,
    orderId: string,
    productId: number
  ): boolean {
    return !this.destroy.destroyed &&
      generation === this.generation &&
      version === this.auth.sessionVersion() &&
      this.auth.isBuyerSignedIn() &&
      this.order?.orderId === orderId &&
      this.item?.productId === productId;
  }
}
