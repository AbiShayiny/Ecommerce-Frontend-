import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MOCK_PRODUCTS } from '../../../core/data/mock-data';
import { Product } from '../../../core/models';
import { ProductCardComponent } from './product-card';

describe('ProductCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders product media, title, rating, price, old-price slot, and Add to Cart button', () => {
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
    expect(el.querySelector('.add-to-cart-btn')?.textContent?.trim()).toBe('Add to Cart');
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

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      '.add-to-cart-btn',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent?.trim()).toBe('Out of Stock');
  });
});

