import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { MOCK_PRODUCTS } from '../../../core/data/mock-data';
import { Product } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { ProductCardComponent } from './product-card';

describe('ProductCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders product media, title, rating, price, old-price slot, and [Cart Icon, Bid, Buy Now] actions in exact order', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    const discountedProduct = MOCK_PRODUCTS[0];
    fixture.componentRef.setInput('product', discountedProduct);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.product-media img')?.getAttribute('src')).toBe(
      discountedProduct.imageUrl,
    );
    expect(el.querySelector('.product-title')?.textContent?.trim()).toBe(discountedProduct.name);
    expect(el.querySelector('.product-rating app-rating-stars')).toBeTruthy();
    expect(el.querySelector('.price')?.textContent).toContain('389,000');
    expect(el.querySelector('.old-price')?.classList.contains('is-empty')).toBe(false);
    expect(el.querySelector('.old-price')?.textContent).toContain('415,000');

    const buttons = Array.from(el.querySelectorAll('.card-actions-row .action-btn')) as HTMLButtonElement[];
    expect(buttons.length).toBe(3);
    expect(buttons[0].classList.contains('add-to-cart-btn')).toBe(true);
    expect(buttons[0].getAttribute('title')).toBe('Add to Cart');
    expect(buttons[0].textContent?.trim()).toBe('');
    expect(buttons[0].querySelector('svg')).toBeTruthy();

    expect(buttons[1].classList.contains('bid-btn')).toBe(true);
    expect(buttons[1].getAttribute('title')).toBe('Participate in Bidding');
    expect(buttons[1].textContent?.trim()).toBe('Bid');
    expect(buttons[1].querySelector('svg')).toBeTruthy();
    expect(buttons[1].disabled).toBe(false);

    expect(buttons[2].classList.contains('buy-now-btn')).toBe(true);
    expect(buttons[2].textContent?.trim()).toBe('Buy Now');
    expect(buttons[2].querySelector('svg')).toBeTruthy();
  });

  it('reserves rating and old-price space when rating and originalPrice are unavailable', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    const unratedProduct: Product = {
      ...MOCK_PRODUCTS[1],
      originalPrice: undefined,
      rating: 0,
      reviewCount: 0,
    };
    fixture.componentRef.setInput('product', unratedProduct);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.product-rating')).toBeTruthy();
    expect(el.querySelector('.product-rating app-rating-stars')).toBeNull();
    expect(el.querySelector('.rating-placeholder')?.textContent?.trim()).toBe('No ratings yet');

    const oldPrice = el.querySelector('.old-price');
    expect(oldPrice).toBeTruthy();
    expect(oldPrice?.classList.contains('is-empty')).toBe(true);
    expect(oldPrice?.getAttribute('aria-hidden')).toBe('true');
  });

  it('renders optional recommendation reason when provided and emits addToCart on click', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    const product = MOCK_PRODUCTS[0];
    fixture.componentRef.setInput('product', product);
    fixture.componentRef.setInput('recommendationReason', 'Top-rated pick for Click & Collect.');
    fixture.detectChanges();

    const emitted: Product[] = [];
    fixture.componentInstance.addToCart.subscribe((p) => emitted.push(p));

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.product-reason')?.textContent?.trim()).toBe(
      'Top-rated pick for Click & Collect.',
    );

    const button = el.querySelector('.add-to-cart-btn') as HTMLButtonElement;
    button.click();
    expect(emitted).toEqual([product]);
  });

  it('disables button and shows Out of Stock when stock is 0', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', { ...MOCK_PRODUCTS[0], stock: 0 });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const addButton = el.querySelector('.add-to-cart-btn') as HTMLButtonElement;
    const buyButton = el.querySelector('.buy-now-btn') as HTMLButtonElement;
    expect(addButton.disabled).toBe(true);
    expect(buyButton.disabled).toBe(true);
    expect(el.querySelector('.stock-label')?.textContent?.trim()).toBe('Out of Stock');
  });

  it('adds product to cart (if not already present), navigates to /checkout, and does not emit addToCart on Buy Now', () => {
    const auth = TestBed.inject(AuthService);
    const cart = TestBed.inject(CartService);
    const router = TestBed.inject(Router);
    vi.spyOn(auth, 'isBuyerSignedIn').mockReturnValue(true);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ProductCardComponent);
    const product = MOCK_PRODUCTS[0];
    fixture.componentRef.setInput('product', product);
    fixture.componentRef.setInput('quickViewMode', true);
    fixture.detectChanges();

    const addSpy = vi.fn();
    const selectSpy = vi.fn();
    const buySpy = vi.fn();
    fixture.componentInstance.addToCart.subscribe(addSpy);
    fixture.componentInstance.cardSelect.subscribe(selectSpy);
    fixture.componentInstance.buyNow.subscribe(buySpy);

    const buyBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.buy-now-btn',
    ) as HTMLButtonElement;
    buyBtn.click();

    expect(buySpy).toHaveBeenCalledWith(product);
    expect(addSpy).not.toHaveBeenCalled();
    expect(selectSpy).not.toHaveBeenCalled();
    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].productId).toBe(product.id);
    expect(navSpy).toHaveBeenCalledWith(['/checkout']);

    // Clicking Buy Now again when already in cart preserves existing quantity
    cart.updateQuantity(product.id, 3);
    buyBtn.click();
    expect(cart.items()[0].quantity).toBe(3);
  });

  it('toggles wishlist heart button independently for signed-in buyer without triggering cardSelect or addToCart', () => {
    const auth = TestBed.inject(AuthService);
    auth.signInBuyerWithGoogle('buyer@bidlify.lk', 'Buyer One');

    const fixture = TestBed.createComponent(ProductCardComponent);
    const product = MOCK_PRODUCTS[0];
    fixture.componentRef.setInput('product', product);
    fixture.componentRef.setInput('quickViewMode', true);
    fixture.detectChanges();

    const wishSpy = vi.fn();
    const selectSpy = vi.fn();
    const addSpy = vi.fn();
    fixture.componentInstance.wishlistToggle.subscribe(wishSpy);
    fixture.componentInstance.cardSelect.subscribe(selectSpy);
    fixture.componentInstance.addToCart.subscribe(addSpy);

    const el = fixture.nativeElement as HTMLElement;
    const wishBtn = el.querySelector('.wishlist-btn') as HTMLButtonElement;
    expect(wishBtn).toBeTruthy();
    expect(wishBtn.getAttribute('aria-pressed')).toBe('false');

    wishBtn.click();
    fixture.detectChanges();

    expect(wishBtn.getAttribute('aria-pressed')).toBe('true');
    expect(wishBtn.classList.contains('is-wishlisted')).toBe(true);
    expect(wishSpy).toHaveBeenCalledWith(product);
    expect(selectSpy).not.toHaveBeenCalled();
    expect(addSpy).not.toHaveBeenCalled();
  });

  it('renders product card content in exact vertical order', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', MOCK_PRODUCTS[0]);
    fixture.detectChanges();

    const html = (fixture.nativeElement as HTMLElement).innerHTML;
    const imgIdx = html.indexOf('product-media');
    const nameIdx = html.indexOf('product-title');
    const brandIdx = html.indexOf('product-meta');
    const ratingIdx = html.indexOf('product-rating');
    const priceIdx = html.indexOf('price-block');
    const stockIdx = html.indexOf('stock-label');
    const actionsIdx = html.indexOf('card-actions');

    expect(imgIdx).toBeGreaterThan(-1);
    expect(nameIdx).toBeGreaterThan(imgIdx);
    expect(brandIdx).toBeGreaterThan(nameIdx);
    expect(ratingIdx).toBeGreaterThan(brandIdx);
    expect(priceIdx).toBeGreaterThan(ratingIdx);
    expect(stockIdx).toBeGreaterThan(priceIdx);
    expect(actionsIdx).toBeGreaterThan(stockIdx);
  });
});

