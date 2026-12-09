import { DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AdvertisementService } from '../../../../core/services/advertisement.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CatalogService } from '../../../../core/services/catalog.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-supplier-advertisement-detail',
  standalone: true,
  imports: [DecimalPipe, RouterLink, StatusBadgeComponent, EmptyStateComponent],
  templateUrl: './advertisement-detail.html',
  styleUrl: './advertisement-detail.scss',
})
export class SupplierAdvertisementDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  protected readonly adService = inject(AdvertisementService);

  private readonly campaignId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly campaign = computed(() => {
    const supId = this.auth.currentSupplier()?.id;
    const id = this.campaignId();
    if (!supId || !id) return undefined;
    return this.adService.getSupplierCampaignById(id, supId);
  });

  protected readonly product = computed(() => {
    const camp = this.campaign();
    if (!camp) return undefined;
    return this.catalog.getProductById(camp.productId);
  });

  protected readonly durationDays = computed(() => {
    const camp = this.campaign();
    if (!camp) return 0;
    return this.adService.calculateDurationDays(camp.startDate, camp.endDate);
  });

  protected readonly ctr = computed(() => {
    const camp = this.campaign();
    return this.adService.calculateCtr(camp?.analytics);
  });
}

