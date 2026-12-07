import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Product } from '../../../core/models';
import { AiRecommendationsComponent } from './ai-recommendations';

describe('AiRecommendationsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiRecommendationsComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders recommendations using the shared ProductCardComponent inside .product-grid', () => {
    const fixture = TestBed.createComponent(AiRecommendationsComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const grid = el.querySelector('.product-grid');
    expect(grid).toBeTruthy();

    const cards = el.querySelectorAll('app-product-card');
    expect(cards.length).toBeGreaterThan(0);

    cards.forEach((card) => {
      expect(card.querySelector('.product-reason')?.textContent?.trim().length).toBeGreaterThan(0);
      expect(card.querySelector('.add-to-cart-btn')).toBeTruthy();
    });
  });

  it('forwards addToCart events from recommended product cards', () => {
    const fixture = TestBed.createComponent(AiRecommendationsComponent);
    fixture.detectChanges();

    const emitted: Product[] = [];
    fixture.componentInstance.addToCart.subscribe((p) => emitted.push(p));

    const firstBtn = (fixture.nativeElement as HTMLElement).querySelector(
      'app-product-card .add-to-cart-btn',
    ) as HTMLButtonElement;
    firstBtn.click();

    expect(emitted.length).toBe(1);
  });
});

