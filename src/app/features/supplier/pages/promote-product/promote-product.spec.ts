import { TestBed } from '@angular/core/testing';
import { MOCK_SUPPLIERS } from '../../../../core/data/mock-data';
import { AuthService } from '../../../../core/services/auth.service';
import { SponsoredPromotionService } from '../../../../core/services/sponsored-promotion.service';
import { SupplierPromoteProductComponent } from './promote-product';

describe('SupplierPromoteProductComponent', () => {
  let auth: AuthService;
  let sponsoredService: SponsoredPromotionService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierPromoteProductComponent],
    }).compileComponents();

    auth = TestBed.inject(AuthService);
    sponsoredService = TestBed.inject(SponsoredPromotionService);
  });

  it('shows only the signed-in supplier promotion records and eligible products', () => {
    auth.loginSupplier(MOCK_SUPPLIERS[0].email, 'pass');
    const fixture = TestBed.createComponent(SupplierPromoteProductComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const expectedSup1Promos = sponsoredService.getSupplierPromotions(MOCK_SUPPLIERS[0].id);
    const rows = el.querySelectorAll('tbody tr');
    expect(rows.length).toBe(expectedSup1Promos.length);

    const options = el.querySelectorAll('#promo-product option');
    expect(options.length).toBe(
      sponsoredService.getEligibleProductsForSupplier(MOCK_SUPPLIERS[0].id).length,
    );
  });
});

