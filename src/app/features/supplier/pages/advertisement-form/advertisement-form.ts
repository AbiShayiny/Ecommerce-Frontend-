import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdvertisementPlacement } from '../../../../core/models';
import { AdvertisementService } from '../../../../core/services/advertisement.service';
import { AuthService } from '../../../../core/services/auth.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-supplier-advertisement-form',
  standalone: true,
  imports: [DecimalPipe, FormsModule, RouterLink, EmptyStateComponent],
  templateUrl: './advertisement-form.html',
  styleUrl: './advertisement-form.scss',
})
export class SupplierAdvertisementFormComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly adService = inject(AdvertisementService);

  protected readonly campaignName = signal('');
  protected readonly selectedProductId = signal('');
  protected readonly placeHomepage = signal(true);
  protected readonly placeProductsPage = signal(false);
  protected readonly startDate = signal(this.todayIso());
  protected readonly endDate = signal(this.offsetIso(7));
  protected readonly budget = signal<number | null>(15000);
  protected readonly error = signal('');

  protected readonly supplier = this.auth.currentSupplier;

  protected readonly eligibleProducts = computed(() => {
    const supId = this.supplier()?.id;
    if (!supId) return [];
    return this.adService.getEligibleProductsForSupplier(supId);
  });

  protected readonly activeProductId = computed(
    () => this.selectedProductId() || this.eligibleProducts()[0]?.id || '',
  );

  protected readonly selectedProduct = computed(() =>
    this.eligibleProducts().find((p) => p.id === this.activeProductId()),
  );

  protected readonly selectedPlacements = computed<AdvertisementPlacement[]>(() => {
    const list: AdvertisementPlacement[] = [];
    if (this.placeHomepage()) list.push('Homepage');
    if (this.placeProductsPage()) list.push('Products Page');
    return list;
  });

  protected readonly durationDays = computed(() =>
    this.adService.calculateDurationDays(this.startDate(), this.endDate()),
  );

  protected readonly dateError = computed(() => {
    if (!this.startDate() || !this.endDate()) return '';
    return this.endDate() <= this.startDate()
      ? 'End date must be later than the start date.'
      : '';
  });

  protected submit(): void {
    const result = this.adService.createCampaign({
      campaignName: this.campaignName(),
      productId: this.activeProductId(),
      placements: this.selectedPlacements(),
      startDate: this.startDate(),
      endDate: this.endDate(),
      budget: Number(this.budget() ?? 0),
    });

    if (!result.ok) {
      this.error.set(result.message);
      return;
    }

    this.error.set('');
    if (result.campaign) {
      void this.router.navigate(['/supplier/advertisements', result.campaign.id]);
    } else {
      void this.router.navigate(['/supplier/advertisements']);
    }
  }

  private todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private offsetIso(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }
}

