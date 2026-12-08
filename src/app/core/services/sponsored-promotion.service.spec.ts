import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MOCK_ADMIN_USER, MOCK_SUPPLIERS } from '../data/mock-data';
import { AuthService } from './auth.service';
import { CatalogService } from './catalog.service';
import { SponsoredPromotionService } from './sponsored-promotion.service';

describe('SponsoredPromotionService', () => {
  let service: SponsoredPromotionService;
  let auth: AuthService;
  let catalog: CatalogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SponsoredPromotionService);
    auth = TestBed.inject(AuthService);
    catalog = TestBed.inject(CatalogService);
    // Mock business-data tests provide display identities explicitly; this is not authentication.
    vi.spyOn(auth, 'isApprovedSupplier').mockImplementation(() => auth.currentSupplier()?.approvalStatus === 'Approved');
    vi.spyOn(auth, 'isAdminSignedIn').mockImplementation(() => auth.currentAdmin() !== null);
  });

  it('allows only paid, verified, admin-approved, active, in-stock products in activeSponsoredItems', () => {
    const items = service.activeSponsoredItems();
    expect(items.length).toBeGreaterThan(0);
    items.forEach((item) => {
      expect(item.promotion.status).toBe('Active');
      expect(item.promotion.paymentStatus).toBe('Verified');
      expect(item.product.active).toBe(true);
      expect(item.product.stock).toBeGreaterThan(0);
    });

    // Unverified/pending promo-1004 and expired promo-1005 must not appear
    const ids = items.map((i) => i.promotion.id);
    expect(ids).not.toContain('promo-1004');
    expect(ids).not.toContain('promo-1005');
  });

  it('excludes out-of-stock products from activeSponsoredItems automatically', () => {
    const activeItem = service.activeSponsoredItems()[0];
    expect(activeItem).toBeTruthy();

    catalog.updateStock(activeItem.product.id, 0);
    const updatedIds = service.activeSponsoredItems().map((i) => i.product.id);
    expect(updatedIds).not.toContain(activeItem.product.id);
  });

  it('excludes expired promotions from carousel while keeping product in normal Shop catalog', () => {
    const expiredPromo = service.expiredPromotions()[0];
    expect(expiredPromo).toBeTruthy();
    expect(expiredPromo.status).toBe('Expired');

    const carouselProductIds = service.activeSponsoredItems().map((i) => i.product.id);
    expect(carouselProductIds).not.toContain(expiredPromo.productId);

    const shopProductIds = catalog.activeProducts().map((p) => p.id);
    expect(shopProductIds).toContain(expiredPromo.productId);
  });

  it('enforces supplier ownership, payment verification, and admin approval workflow', () => {
    // Sign in as sup-01
    auth.currentSupplier.set(MOCK_SUPPLIERS[0]);
    const eligible = service.getEligibleProductsForSupplier(MOCK_SUPPLIERS[0].id);
    const targetProduct = eligible.find(
      (p) => !service.isProductSponsored(p.id),
    );
    expect(targetProduct).toBeTruthy();

    const plan = service.plans()[0];
    const req = service.createPromotionRequest(targetProduct!.id, plan.id);
    expect(req.ok).toBe(true);
    expect(req.promotion?.status).toBe('Pending Payment');
    expect(req.promotion?.paymentStatus).toBe('Unpaid');

    // Another supplier cannot submit payment for sup-01's promotion
    auth.currentSupplier.set(MOCK_SUPPLIERS[1]);
    const hijackAttempt = service.submitPromotionPayment(req.promotion!.id, {
      paymentMethod: 'Merchant QR / Bank Transfer',
      paymentReference: 'TXN-99999',
    });
    expect(hijackAttempt.ok).toBe(false);

    // Owner submits payment -> Payment Verification (not Active)
    auth.currentSupplier.set(MOCK_SUPPLIERS[0]);
    const payRes = service.submitPromotionPayment(req.promotion!.id, {
      paymentMethod: 'Merchant QR / Bank Transfer',
      paymentReference: 'SPN-TXN-77881',
    });
    expect(payRes.ok).toBe(true);
    expect(payRes.promotion?.status).toBe('Payment Verification');

    // Non-admin cannot verify or approve
    const unauthApprove = service.approvePromotion(req.promotion!.id);
    expect(unauthApprove.ok).toBe(false);

    // Admin cannot approve before verifying payment
    auth.currentAdmin.set(MOCK_ADMIN_USER);
    const earlyApprove = service.approvePromotion(req.promotion!.id);
    expect(earlyApprove.ok).toBe(false);

    // Admin verifies payment -> Pending Approval -> Approve -> Active
    const verifyRes = service.verifyPayment(req.promotion!.id);
    expect(verifyRes.ok).toBe(true);
    expect(verifyRes.promotion?.paymentStatus).toBe('Verified');
    expect(verifyRes.promotion?.status).toBe('Pending Approval');

    const approveRes = service.approvePromotion(req.promotion!.id);
    expect(approveRes.ok).toBe(true);
    expect(approveRes.promotion?.status).toBe('Active');
    expect(service.isProductSponsored(targetProduct!.id)).toBe(true);
  });

  it('rejects unapproved or out-of-stock products from promotion eligibility', () => {
    auth.currentSupplier.set(MOCK_SUPPLIERS[0]);
    const unapproved = catalog.addProduct({
      sku: 'BLF-TEST-01',
      name: 'Pending Test Laptop',
      brand: 'ASUS',
      categoryId: 'cat-laptops',
      categoryName: 'Laptops & Ultrabooks',
      categorySlug: 'laptops',
      supplierId: MOCK_SUPPLIERS[0].id,
      supplierName: MOCK_SUPPLIERS[0].businessName,
      price: 250000,
      stock: 5,
      imageUrl: 'https://example.com/laptop.jpg',
      gallery: ['https://example.com/laptop.jpg'],
      shortDescription: 'Pending approval product.',
      specs: {},
      pickupBranches: ['branch-colombo-01'],
      featured: false,
      active: false,
      approvalStatus: 'Pending',
    });

    expect(service.isProductEligibleForPromotion(unapproved, MOCK_SUPPLIERS[0].id)).toBe(false);
    const res = service.createPromotionRequest(unapproved.id, service.plans()[0].id);
    expect(res.ok).toBe(false);
  });
});

