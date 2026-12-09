import { DatePipe, DecimalPipe, KeyValuePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { BiddingService } from '../../../../core/services/bidding.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-supplier-bidding-request-detail',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    KeyValuePipe,
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    EmptyStateComponent,
  ],
  templateUrl: './bidding-request-detail.html',
  styleUrl: './bidding-request-detail.scss',
})
export class SupplierBiddingRequestDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  protected readonly biddingService = inject(BiddingService);

  private readonly requestId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly bidAmount = signal<number | null>(null);
  protected readonly feedback = signal<{ ok: boolean; text: string } | null>(null);

  protected readonly request = computed(() => {
    const id = this.requestId();
    return id ? this.biddingService.getApprovedRequestById(id) : undefined;
  });

  protected readonly windowStatus = computed(() => {
    const req = this.request();
    return req ? this.biddingService.getWindowStatus(req) : 'Completed';
  });

  protected readonly remainingTime = computed(() => {
    const req = this.request();
    return req ? this.biddingService.formatRemainingTime(req) : 'Ended';
  });

  protected readonly myBid = computed(() => {
    const supId = this.auth.currentSupplier()?.id;
    const req = this.request();
    if (!supId || !req) return undefined;
    return this.biddingService.getMyBidForRequest(req.id, supId);
  });

  protected readonly myBidStatus = computed(() => {
    const bid = this.myBid();
    const req = this.request();
    if (!bid || !req) return 'No Bid Submitted';
    if (req.currentLowestBid !== null && bid.myCurrentBid <= req.currentLowestBid) {
      return 'Lowest';
    }
    return 'Not Lowest';
  });

  protected readonly suggestedMaxBid = computed(() => {
    const req = this.request();
    if (!req) return null;
    if (req.currentLowestBid !== null) {
      return Math.min(req.maxBudget, req.currentLowestBid - 1);
    }
    return req.maxBudget;
  });

  protected submitBid(): void {
    const req = this.request();
    if (!req) return;
    const result = this.biddingService.submitOrReviseBid(req.id, Number(this.bidAmount() ?? 0));
    this.feedback.set({ ok: result.ok, text: result.message });
    if (result.ok) {
      this.bidAmount.set(null);
    }
  }
}

