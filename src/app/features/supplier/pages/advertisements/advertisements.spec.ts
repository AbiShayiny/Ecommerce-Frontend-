import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../../app';
import { routes } from '../../../../app.routes';
import { AdvertisementService } from '../../../../core/services/advertisement.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CatalogService } from '../../../../core/services/catalog.service';

describe('Supplier Advertisement Module', () => {
  let router: Router;
  let auth: AuthService;
  let catalog: CatalogService;
  let adService: AdvertisementService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    catalog = TestBed.inject(CatalogService);
    adService = TestBed.inject(AdvertisementService);

    auth.loginSupplier('supplier@bidlify.lk', 'Supplier@2026');
  });

  it('displays Advertisements in Supplier sidebar and renders My Advertisements dashboard for logged-in supplier only', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/supplier/advertisements');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Advertisements');
    expect(el.querySelector('h1')?.textContent).toContain('My Advertisements');

    const supId = auth.currentSupplier()!.id;
    const expectedCampaigns = adService.getSupplierCampaigns(supId);
    expect(el.querySelectorAll('tbody tr').length).toBe(expectedCampaigns.length);
    // Other supplier's campaign (ad-2005) must not appear
    expect(el.textContent).not.toContain('Other Supplier Campaign');
  });

  it('filters eligible products to only logged-in supplier approved, active, in-stock products', () => {
    const supId = auth.currentSupplier()!.id;
    const eligible = adService.getEligibleProductsForSupplier(supId);

    expect(eligible.length).toBeGreaterThan(0);
    for (const prod of eligible) {
      expect(prod.supplierId).toBe(supId);
      expect(prod.active).toBe(true);
      expect(prod.stock).toBeGreaterThan(0);
      expect(prod.approvalStatus).not.toBe('Pending');
      expect(prod.approvalStatus).not.toBe('Rejected');
    }

    // Adding an out-of-stock or rejected product must not appear in eligible list
    const rejected = catalog.addProduct({
      name: 'Rejected Test Laptop',
      sku: 'REJ-001',
      brand: 'TestBrand',
      categoryId: 'cat-laptops',
      categoryName: 'Laptops',
      categorySlug: 'laptops',
      price: 150000,
      stock: 5,
      imageUrl: 'images/test.jpg',
      gallery: ['images/test.jpg'],
      shortDescription: 'Test',
      specs: {},
      pickupBranches: ['branch-colombo'],
      supplierId: supId,
      supplierName: auth.currentSupplier()!.businessName,
      active: false,
      approvalStatus: 'Rejected',
      featured: false,
    });
    expect(adService.getEligibleProductsForSupplier(supId).some((p) => p.id === rejected.id)).toBe(false);
  });

  it('validates placements, end date > start date, and budget > 0, and creates campaign as Pending Approval', () => {
    const supId = auth.currentSupplier()!.id;
    const eligible = adService.getEligibleProductsForSupplier(supId);
    const product = eligible[0];

    const noPlacement = adService.createCampaign({
      campaignName: 'Test Campaign',
      productId: product.id,
      placements: [],
      startDate: '2026-12-10',
      endDate: '2026-12-20',
      budget: 15000,
    });
    expect(noPlacement.ok).toBe(false);

    const badDates = adService.createCampaign({
      campaignName: 'Test Campaign',
      productId: product.id,
      placements: ['Homepage'],
      startDate: '2026-12-20',
      endDate: '2026-12-10',
      budget: 15000,
    });
    expect(badDates.ok).toBe(false);

    const badBudget = adService.createCampaign({
      campaignName: 'Test Campaign',
      productId: product.id,
      placements: ['Homepage'],
      startDate: '2026-12-10',
      endDate: '2026-12-20',
      budget: 0,
    });
    expect(badBudget.ok).toBe(false);

    const valid = adService.createCampaign({
      campaignName: 'Holiday Monitor Push',
      productId: product.id,
      placements: ['Homepage', 'Products Page'],
      startDate: '2026-12-10',
      endDate: '2026-12-20',
      budget: 22000,
    });
    expect(valid.ok).toBe(true);
    expect(valid.campaign?.status).toBe('Pending Approval');
    expect(valid.campaign?.paymentIntegrationPending).toBe(true);
    expect(adService.formatPlacementShort(valid.campaign!.placements)).toBe('Both');
  });

  it('blocks accessing another supplier campaign on /supplier/advertisements/:id and renders own campaign details', async () => {
    const fixture = TestBed.createComponent(App);

    // Attempt to open another supplier's campaign (ad-2005)
    await router.navigateByUrl('/supplier/advertisements/ad-2005');
    fixture.detectChanges();
    await fixture.whenStable();
    let el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Campaign not accessible');
    expect(el.textContent).not.toContain('Other Supplier Campaign');

    // Open own active campaign (ad-2001)
    await router.navigateByUrl('/supplier/advertisements/ad-2001');
    fixture.detectChanges();
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('MacBook Pro Holiday Spotlight');
    expect(el.textContent).toContain('Both Homepage and Products Page');
    expect(el.textContent).toContain('12,450');
  });

  it('activates campaign only when approved, in date range, product eligible, and payment satisfied, and expires past endDate', () => {
    const supId = auth.currentSupplier()!.id;
    const product = adService.getEligibleProductsForSupplier(supId)[0];

    const base = {
      id: 'ad-status-test',
      campaignName: 'Status Check',
      supplierId: supId,
      supplierName: auth.currentSupplier()!.businessName,
      productId: product.id,
      placements: ['Homepage' as const],
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      budget: 10000,
      paymentIntegrationPending: true,
      paymentSatisfied: true,
      status: 'Approved' as const,
      createdAt: '2026-11-30',
    };

    expect(adService.getEffectiveStatus(base, '2026-12-05')).toBe('Active');
    expect(adService.getEffectiveStatus(base, '2026-11-30')).toBe('Approved');
    expect(adService.getEffectiveStatus(base, '2026-12-11')).toBe('Expired');
    expect(
      adService.getEffectiveStatus({ ...base, paymentSatisfied: false }, '2026-12-05'),
    ).toBe('Approved');
  });
});

