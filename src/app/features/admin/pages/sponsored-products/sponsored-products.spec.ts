import { vi } from 'vitest';
import { MOCK_ADMIN_USER } from '../../../../core/data/mock-data';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/services/auth.service';
import { SponsoredPromotionService } from '../../../../core/services/sponsored-promotion.service';
import { AdminSponsoredProductsComponent } from './sponsored-products';

describe('AdminSponsoredProductsComponent', () => {
  let auth: AuthService;
  let sponsoredService: SponsoredPromotionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSponsoredProductsComponent],
    }).compileComponents();

    auth = TestBed.inject(AuthService);
    sponsoredService = TestBed.inject(SponsoredPromotionService);
  });

  it('allows an authorized Admin to verify payment and approve a pending promotion', () => {
    auth.currentAdmin.set(MOCK_ADMIN_USER);
    vi.spyOn(auth, 'isAdminSignedIn').mockReturnValue(true);
    const fixture = TestBed.createComponent(AdminSponsoredProductsComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.kpi-card.accent strong')?.textContent).toContain('LKR');

    // Inspect promo-1004 (Payment Verification)
    const reviewButtons = Array.from(el.querySelectorAll('button.link-btn')) as HTMLButtonElement[];
    const pendingIdx = sponsoredService
      .getAllPromotions()
      .findIndex((p) => p.id === 'promo-1004');
    reviewButtons[pendingIdx].click();
    fixture.detectChanges();

    const verifyBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Verify Payment'),
    ) as HTMLButtonElement;
    expect(verifyBtn).toBeTruthy();
    verifyBtn.click();
    fixture.detectChanges();

    const approveBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Approve & Activate'),
    ) as HTMLButtonElement;
    expect(approveBtn.disabled).toBe(false);
    approveBtn.click();
    fixture.detectChanges();

    const updated = sponsoredService.getAllPromotions().find((p) => p.id === 'promo-1004');
    expect(updated?.status).toBe('Active');
  });
});

