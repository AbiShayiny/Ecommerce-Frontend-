import { DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdvertisementService } from '../../../../core/services/advertisement.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CatalogService } from '../../../../core/services/catalog.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-supplier-advertisements',
  standalone: true,
  imports: [DecimalPipe, RouterLink, StatusBadgeComponent, EmptyStateComponent],
  templateUrl: './advertisements.html',
  styleUrl: './advertisements.scss',
})
export class SupplierAdvertisementsComponent {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  protected readonly adService = inject(AdvertisementService);

  protected readonly supplier = this.auth.currentSupplier;

  protected readonly myCampaigns = computed(() => {
    const supId = this.supplier()?.id;
    if (!supId) return [];
    return this.adService.getSupplierCampaigns(supId);
  });

  protected readonly totalCount = computed(() => this.myCampaigns().length);
  protected readonly pendingCount = computed(
    () => this.myCampaigns().filter((c) => c.status === 'Pending Approval').length,
  );
  protected readonly activeCount = computed(
    () => this.myCampaigns().filter((c) => c.status === 'Active').length,
  );
  protected readonly rejectedCount = computed(
    () => this.myCampaigns().filter((c) => c.status === 'Rejected').length,
  );
  protected readonly expiredCount = computed(
    () => this.myCampaigns().filter((c) => c.status === 'Expired').length,
  );

  protected getProductName(productId: string): string {
    return this.catalog.getProductById(productId)?.name ?? 'Electronics Product';
  }
}

