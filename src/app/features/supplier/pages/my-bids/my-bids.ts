import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { BiddingService } from '../../../../core/services/bidding.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

export type MyBidsFilter = 'All' | 'Upcoming' | 'Live' | 'Completed' | 'Selected' | 'Not Selected';

@Component({
  selector: 'app-supplier-my-bids',
  standalone: true,
  imports: [DecimalPipe, RouterLink, StatusBadgeComponent, EmptyStateComponent],
  templateUrl: './my-bids.html',
  styleUrl: './my-bids.scss',
})
export class SupplierMyBidsComponent {
  private readonly auth = inject(AuthService);
  protected readonly biddingService = inject(BiddingService);

  protected readonly filters: MyBidsFilter[] = [
    'All',
    'Upcoming',
    'Live',
    'Completed',
    'Selected',
    'Not Selected',
  ];
  protected readonly activeFilter = signal<MyBidsFilter>('All');

  protected readonly allMyBids = computed(() => {
    const supId = this.auth.currentSupplier()?.id;
    if (!supId) return [];
    return this.biddingService.getMyBids(supId);
  });

  protected readonly filteredBids = computed(() => {
    const filter = this.activeFilter();
    const list = this.allMyBids();
    switch (filter) {
      case 'Upcoming':
      case 'Live':
      case 'Completed':
        return list.filter((item) => item.biddingStatus === filter);
      case 'Selected':
        return list.filter((item) => item.bid.selectionStatus === 'Selected');
      case 'Not Selected':
        return list.filter((item) => item.bid.selectionStatus === 'Not Selected');
      default:
        return list;
    }
  });
}

