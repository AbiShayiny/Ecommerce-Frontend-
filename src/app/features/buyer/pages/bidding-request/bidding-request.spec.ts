import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../../app';
import { routes } from '../../../../app.routes';
import { MOCK_PICKUP_BRANCHES, MOCK_PRODUCTS } from '../../../../core/data/mock-data';
import { BiddingService } from '../../../../core/services/bidding.service';

describe('Buyer Competitive Bidding Request Screen', () => {
  let router: Router;
  let biddingService: BiddingService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    router = TestBed.inject(Router);
    biddingService = TestBed.inject(BiddingService);
  });

  it('navigates from a product card Bid button to /bidding/new/:productId and loads product summary automatically', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/products');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const bidBtn = el.querySelector('.product-grid--catalog .bid-btn') as HTMLButtonElement;
    expect(bidBtn).toBeTruthy();
    bidBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toMatch(/^\/bidding\/new\//);
    expect(el.querySelector('h1')?.textContent).toContain('Create Bidding Request');
    expect(el.querySelector('.product-summary h2')?.textContent?.trim()).toBeTruthy();
    expect(el.querySelector('.summary-img')?.getAttribute('src')).toBeTruthy();
    expect(el.querySelector('.market-price-box strong')?.textContent).toContain('LKR');
  });

  it('validates required fields, past start time, and 15 min – 6 hr (360 min) duration limits', () => {
    const prod = MOCK_PRODUCTS[0];
    const branch = MOCK_PICKUP_BRANCHES[0];
    const futureStart = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const pastStart = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    const invalidQty = biddingService.createBuyerBiddingRequest({
      productId: prod.id,
      quantity: 0,
      maxBudget: 350000,
      condition: 'New',
      collectionDistrict: branch.city,
      collectionBranchId: branch.id,
      startDateTime: futureStart,
      durationMinutes: 60,
    });
    expect(invalidQty.ok).toBe(false);

    const invalidPastStart = biddingService.createBuyerBiddingRequest({
      productId: prod.id,
      quantity: 2,
      maxBudget: 350000,
      condition: 'New',
      collectionDistrict: branch.city,
      collectionBranchId: branch.id,
      startDateTime: pastStart,
      durationMinutes: 60,
    });
    expect(invalidPastStart.ok).toBe(false);

    const tooShort = biddingService.createBuyerBiddingRequest({
      productId: prod.id,
      quantity: 2,
      maxBudget: 350000,
      condition: 'New',
      collectionDistrict: branch.city,
      collectionBranchId: branch.id,
      startDateTime: futureStart,
      durationMinutes: 14,
    });
    expect(tooShort.ok).toBe(false);

    const tooLong = biddingService.createBuyerBiddingRequest({
      productId: prod.id,
      quantity: 2,
      maxBudget: 350000,
      condition: 'New',
      collectionDistrict: branch.city,
      collectionBranchId: branch.id,
      startDateTime: futureStart,
      durationMinutes: 361,
    });
    expect(tooLong.ok).toBe(false);

    const validMin = biddingService.createBuyerBiddingRequest({
      productId: prod.id,
      quantity: 2,
      maxBudget: 350000,
      condition: 'New',
      preferredBrand: 'Apple',
      additionalRequirements: 'Sealed box with official warranty.',
      collectionDistrict: branch.city,
      collectionBranchId: branch.id,
      startDateTime: futureStart,
      durationMinutes: 15,
    });
    expect(validMin.ok).toBe(true);
    expect(validMin.request?.adminApproved).toBe(false);
    const diffMinutes =
      (Date.parse(validMin.request!.endDateTime) - Date.parse(validMin.request!.startDateTime)) /
      60000;
    expect(diffMinutes).toBe(15);
  });

  it('submits Buyer Bidding Request from the form, calculates end time, shows confirmation on the same page, and keeps it hidden from suppliers until Admin approves', async () => {
    const prod = MOCK_PRODUCTS[0];
    const fixture = TestBed.createComponent(App);
    await router.navigate(['/bidding/new', prod.id]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.end-time-box strong')?.textContent?.trim().length).toBeGreaterThan(0);

    const submitBtn = el.querySelector('.submit-bidding-btn') as HTMLButtonElement;
    submitBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // Must stay on /bidding/new/:productId and show confirmation
    expect(router.url).toBe(`/bidding/new/${prod.id}`);
    expect(el.querySelector('.confirmation-card')).toBeTruthy();
    expect(el.querySelector('.confirmation-card')?.textContent).toContain('Pending Approval');
    expect(el.querySelector('.product-summary h2')?.textContent).toContain(prod.name);

    // Unapproved request must not appear in supplier's active approved list
    const supplierVisible = biddingService.getActiveApprovedRequests('sup-01');
    const createdId = biddingService.requests()[0].id;
    expect(supplierVisible.some((r) => r.id === createdId)).toBe(false);
  });
});

