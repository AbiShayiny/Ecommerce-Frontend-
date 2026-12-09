import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../../app';
import { routes } from '../../../../app.routes';
import { AuthService } from '../../../../core/services/auth.service';
import { BiddingService } from '../../../../core/services/bidding.service';

describe('Supplier Competitive Reverse Bidding Module', () => {
  let router: Router;
  let auth: AuthService;
  let biddingService: BiddingService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    biddingService = TestBed.inject(BiddingService);

    auth.loginSupplier('supplier@bidlify.lk', 'Supplier@2026');
  });

  it('places Buyer Bidding Requests and My Bids after Promote My Product and before Advertisements in Supplier sidebar', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/supplier/bidding-requests');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const sidebarHtml = el.querySelector('.sidebar-nav')?.innerHTML ?? '';
    const promoteIdx = sidebarHtml.indexOf('Promote My Product');
    const requestsIdx = sidebarHtml.indexOf('Buyer Bidding Requests');
    const myBidsIdx = sidebarHtml.indexOf('My Bids');
    const adsIdx = sidebarHtml.indexOf('Advertisements');

    expect(promoteIdx).toBeGreaterThan(-1);
    expect(requestsIdx).toBeGreaterThan(promoteIdx);
    expect(myBidsIdx).toBeGreaterThan(requestsIdx);
    expect(adsIdx).toBeGreaterThan(myBidsIdx);
  });

  it('lists only Admin-approved active/upcoming requests on /supplier/bidding-requests without exposing buyer PII or competitor bids', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/supplier/bidding-requests');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Buyer Bidding Requests');
    expect(el.textContent).toContain('BID-REQ-3001');
    expect(el.textContent).toContain('BID-REQ-3002');
    expect(el.textContent).toContain('BID-REQ-3003');
    // Unapproved request (BID-REQ-3006) must never be shown
    expect(el.textContent).not.toContain('BID-REQ-3006');
    expect(el.textContent).not.toContain('Unapproved Draft Buyer Request');
    // No buyer PII or other supplier names
    expect(el.textContent).not.toContain('kasun.perera@gmail.com');
    expect(el.textContent).not.toContain('Pulse Circuit Traders');
  });

  it('renders Live Bidding screen with countdown, specs, privacy notice, and validates strict lower bid within max budget', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/supplier/bidding-requests/BID-REQ-3001');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Apple MacBook Pro 14"');
    expect(el.querySelector('.countdown-box')?.textContent?.trim().length).toBeGreaterThan(0);
    expect(el.textContent).toContain('LKR 585,000'); // Current Lowest Bid
    expect(el.textContent).toContain('LKR 595,000'); // Own Current Bid
    expect(el.textContent).toContain('Not Lowest');

    // Equal or higher than current lowest bid must fail
    const sameOrHigher = biddingService.submitOrReviseBid('BID-REQ-3001', 585000);
    expect(sameOrHigher.ok).toBe(false);

    // Exceeding buyer max budget must fail
    const overBudget = biddingService.submitOrReviseBid('BID-REQ-3001', 700000);
    expect(overBudget.ok).toBe(false);

    // Non-live (Upcoming) request must reject submission
    const upcomingBid = biddingService.submitOrReviseBid('BID-REQ-3003', 100000);
    expect(upcomingBid.ok).toBe(false);

    // Valid strictly lower bid succeeds and becomes Lowest
    const valid = biddingService.submitOrReviseBid('BID-REQ-3001', 579000);
    expect(valid.ok).toBe(true);
    fixture.detectChanges();
    expect(el.textContent).toContain('LKR 579,000');
    expect(el.textContent).toContain('Lowest');
  });

  it('filters My Bids across All, Live, Completed, Selected, and Not Selected, and shows Revise Bid only when valid', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/supplier/my-bids');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('My Bids');
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    // BID-REQ-3001 is Live and Not Lowest -> Revise Bid visible
    expect(el.querySelectorAll('.revise-link').length).toBe(1);

    const tabs = Array.from(el.querySelectorAll('.filter-tab')) as HTMLButtonElement[];
    const clickTab = (label: string) => {
      tabs.find((t) => t.textContent?.trim() === label)?.click();
      fixture.detectChanges();
    };

    clickTab('Live');
    expect(el.querySelectorAll('tbody tr').length).toBe(1);

    clickTab('Completed');
    expect(el.querySelectorAll('tbody tr').length).toBe(2);

    clickTab('Selected');
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
    expect(el.textContent).toContain('BID-REQ-3004');

    clickTab('Not Selected');
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
    expect(el.textContent).toContain('BID-REQ-3005');
  });
});

