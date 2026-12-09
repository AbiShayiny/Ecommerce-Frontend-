import { DatePipe, DecimalPipe, KeyValuePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { BiddingRequest, ProductCondition } from '../../../../core/models';
import {
  BiddingService,
  MAX_BIDDING_DURATION_MINUTES,
  MIN_BIDDING_DURATION_MINUTES,
} from '../../../../core/services/bidding.service';
import { CartService } from '../../../../core/services/cart.service';
import { CatalogService } from '../../../../core/services/catalog.service';
import { NavigationHistoryService } from '../../../../core/services/navigation-history.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-buyer-bidding-request',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    KeyValuePipe,
    FormsModule,
    RouterLink,
    EmptyStateComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './bidding-request.html',
  styleUrl: './bidding-request.scss',
})
export class BuyerBiddingRequestComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly navHistory = inject(NavigationHistoryService);
  protected readonly biddingService = inject(BiddingService);

  protected readonly minDuration = MIN_BIDDING_DURATION_MINUTES;
  protected readonly maxDuration = MAX_BIDDING_DURATION_MINUTES;
  protected readonly durationPresets = [
    { label: '15 min', minutes: 15 },
    { label: '30 min', minutes: 30 },
    { label: '1 hr', minutes: 60 },
    { label: '2 hrs', minutes: 120 },
    { label: '4 hrs', minutes: 240 },
    { label: '6 hrs', minutes: 360 },
  ];

  private readonly productId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('productId') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('productId') ?? '' },
  );

  protected readonly product = computed(() => {
    const id = this.productId();
    return id ? this.catalog.getProductById(id) : undefined;
  });

  protected readonly districts = computed(() => {
    const unique = new Set(this.cart.branches().map((b) => b.city));
    return Array.from(unique);
  });

  protected readonly quantity = signal<number>(1);
  protected readonly maxBudget = signal<number | null>(null);
  protected readonly condition = signal<ProductCondition>('New');
  protected readonly preferredBrand = signal<string>('');
  protected readonly additionalRequirements = signal<string>('');
  protected readonly selectedDistrict = signal<string>(this.districts()[0] ?? 'Colombo');
  protected readonly selectedBranchId = signal<string>(this.cart.branches()[0]?.id ?? '');
  protected readonly startDateTimeLocal = signal<string>(this.defaultStartLocal());
  protected readonly durationMinutes = signal<number>(60);

  protected readonly error = signal<string>('');
  protected readonly submittedRequest = signal<BiddingRequest | null>(null);

  protected readonly branchesForDistrict = computed(() => {
    const district = this.selectedDistrict().toLowerCase();
    return this.cart.branches().filter((b) => b.city.toLowerCase() === district);
  });

  protected readonly startTimeError = computed(() => {
    const val = this.startDateTimeLocal();
    if (!val) return 'Start date & time is required.';
    const ms = Date.parse(val);
    if (Number.isNaN(ms)) return 'Enter a valid start date & time.';
    if (ms <= this.biddingService.serverNowMs()) {
      return 'Start date & time must be in the future.';
    }
    return '';
  });

  protected readonly durationError = computed(() => {
    const mins = Number(this.durationMinutes());
    if (!Number.isFinite(mins) || mins < this.minDuration || mins > this.maxDuration) {
      return 'Duration must be between 15 minutes and 6 hours (360 minutes).';
    }
    return '';
  });

  protected readonly hasStarted = computed(() => {
    const submitted = this.submittedRequest();
    if (!submitted) return false;
    return this.biddingService.serverNowMs() >= Date.parse(submitted.startDateTime);
  });

  protected readonly calculatedEndTime = computed<string | null>(() => {
    const val = this.startDateTimeLocal();
    const mins = Number(this.durationMinutes());
    if (!val || !Number.isFinite(mins) || mins < this.minDuration || mins > this.maxDuration) {
      return null;
    }
    const startMs = Date.parse(val);
    if (Number.isNaN(startMs)) return null;
    return new Date(startMs + mins * 60 * 1000).toISOString();
  });

  constructor() {
    effect(() => {
      const prod = this.product();
      if (prod && this.maxBudget() === null) {
        this.maxBudget.set(prod.price);
        this.preferredBrand.set(prod.brand);
      }
    });
  }

  protected onDistrictChange(district: string): void {
    this.selectedDistrict.set(district);
    const first = this.cart.branches().find(
      (b) => b.city.toLowerCase() === district.toLowerCase(),
    );
    this.selectedBranchId.set(first?.id ?? '');
  }

  protected submit(): void {
    const prod = this.product();
    if (!prod) return;

    const result = this.biddingService.createBuyerBiddingRequest({
      productId: prod.id,
      quantity: Number(this.quantity()),
      maxBudget: Number(this.maxBudget() ?? 0),
      condition: this.condition(),
      preferredBrand: this.preferredBrand(),
      additionalRequirements: this.additionalRequirements(),
      collectionDistrict: this.selectedDistrict(),
      collectionBranchId: this.selectedBranchId(),
      startDateTime: this.startDateTimeLocal(),
      durationMinutes: Number(this.durationMinutes()),
    });

    if (!result.ok) {
      this.error.set(result.message);
      return;
    }

    this.error.set('');
    if (result.request) {
      this.submittedRequest.set(result.request);
    }
  }

  protected cancel(): void {
    this.navHistory.goBack();
  }

  private defaultStartLocal(): string {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}

