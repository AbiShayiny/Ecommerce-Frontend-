import { DatePipe, DecimalPipe, KeyValuePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { BiddingService } from '../../../../core/services/bidding.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-supplier-bidding-requests',
  standalone: true,
  imports: [DatePipe, DecimalPipe, KeyValuePipe, RouterLink, StatusBadgeComponent, EmptyStateComponent],
  templateUrl: './bidding-requests.html',
  styleUrl: './bidding-requests.scss',
})
export class SupplierBiddingRequestsComponent {
  private readonly auth = inject(AuthService);
  protected readonly biddingService = inject(BiddingService);

  protected readonly requests = computed(() => {
    const supId = this.auth.currentSupplier()?.id;
    if (!supId) return [];
    return this.biddingService.getActiveApprovedRequests(supId);
  });
}

