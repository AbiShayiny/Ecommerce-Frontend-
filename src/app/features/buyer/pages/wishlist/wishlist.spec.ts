import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../../../app';
import { routes } from '../../../../app.routes';
import { MOCK_PRODUCTS } from '../../../../core/data/mock-data';
import { AuthService } from '../../../../core/services/auth.service';
import { WishlistService } from '../../../../core/services/wishlist.service';

describe('Buyer My Wishlist Feature', () => {
  let router: Router;
  let auth: AuthService;
  let wishlist: WishlistService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();

    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
    wishlist = TestBed.inject(WishlistService);
  });

  it('opens Google Sign-In gate when guest clicks heart icon and adds product after sign-in', async () => {
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/products');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(auth.isBuyerSignedIn()).toBe(false);
    const el = fixture.nativeElement as HTMLElement;
    const wishBtn = el.querySelector('.product-grid--catalog .wishlist-btn') as HTMLButtonElement;
    wishBtn.click();
    fixture.detectChanges();

    expect(auth.googleModalOpen()).toBe(true);
    auth.signInBuyerWithGoogle('alice@gmail.com', 'Alice');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(wishlist.count()).toBe(1);
    expect(wishBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows My Wishlist below My Orders and above Buyer Name in Navbar and navigates to /buyer/wishlist', async () => {
    auth.signInBuyerWithGoogle('alice@gmail.com', 'Alice');
    wishlist.toggleWishlist(MOCK_PRODUCTS[0]);

    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const pillHtml = el.querySelector('.buyer-pill')?.innerHTML ?? '';
    const ordersIdx = pillHtml.indexOf('My Orders');
    const wishlistIdx = pillHtml.indexOf('My Wishlist');
    const nameIdx = pillHtml.indexOf('Alice');

    expect(ordersIdx).toBeGreaterThan(-1);
    expect(wishlistIdx).toBeGreaterThan(ordersIdx);
    expect(nameIdx).toBeGreaterThan(wishlistIdx);

    (el.querySelector('.buyer-wishlist-link') as HTMLAnchorElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/buyer/wishlist');
    expect(el.querySelector('h1')?.textContent).toContain('My Wishlist');
    expect(el.querySelectorAll('.wishlist-grid app-product-card').length).toBe(1);

    // Removing from My Wishlist shows empty state and Explore Products links to /products
    (el.querySelector('.wishlist-grid .wishlist-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(wishlist.count()).toBe(0);
    expect(el.querySelector('.wishlist-empty h2')?.textContent).toContain('Your Wishlist is Empty');
    expect(el.querySelector('.explore-btn')?.getAttribute('href')).toBe('/products');
  });

  it('persists wishlist per buyer across reloads and keeps different buyers separate', () => {
    auth.signInBuyerWithGoogle('alice@gmail.com', 'Alice');
    TestBed.flushEffects();
    wishlist.toggleWishlist(MOCK_PRODUCTS[0]);
    wishlist.toggleWishlist(MOCK_PRODUCTS[1]);
    expect(wishlist.count()).toBe(2);

    // Switching to Bob isolates his empty wishlist
    auth.signInBuyerWithGoogle('bob@gmail.com', 'Bob');
    TestBed.flushEffects();
    expect(wishlist.count()).toBe(0);

    wishlist.toggleWishlist(MOCK_PRODUCTS[2]);
    expect(wishlist.count()).toBe(1);

    // Switching back to Alice restores her persisted 2 items from localStorage
    auth.signInBuyerWithGoogle('alice@gmail.com', 'Alice');
    TestBed.flushEffects();
    expect(wishlist.count()).toBe(2);
    expect(wishlist.isWishlisted(MOCK_PRODUCTS[0].id)).toBe(true);
    expect(wishlist.isWishlisted(MOCK_PRODUCTS[2].id)).toBe(false);
  });
});

