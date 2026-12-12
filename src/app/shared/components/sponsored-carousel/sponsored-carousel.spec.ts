import { TestBed } from '@angular/core/testing';
import { SponsoredCarouselComponent } from './sponsored-carousel';

describe('SponsoredCarouselComponent', () => {
  it('restores the sponsored presentation while clearly showing unavailable live content', async () => {
    await TestBed.configureTestingModule({ imports: [SponsoredCarouselComponent] }).compileComponents();
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.sponsored-showcase')).toBeTruthy();
    expect(el.querySelector('.sponsored-pill')?.textContent?.trim()).toBe('Sponsored');
    expect(el.textContent).toContain('Sponsored promotions are not yet available');
    expect(el.querySelector('.arc-card-unit')).toBeNull();
  });
});
