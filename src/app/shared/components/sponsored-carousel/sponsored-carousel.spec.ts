import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiUrl } from '../../../core/api/api-url';
import { SponsoredCarouselComponent } from './sponsored-carousel';

describe('SponsoredCarouselComponent', () => {
  it('restores the sponsored presentation while clearly showing unavailable live content', async () => {
    await TestBed.configureTestingModule({ imports: [SponsoredCarouselComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
    const fixture = TestBed.createComponent(SponsoredCarouselComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(TestBed.inject(ApiUrl).resolve('promotions/public')).flush([]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.sponsored-showcase')).toBeTruthy();
    expect(el.querySelector('.sponsored-pill')?.textContent?.trim()).toBe('Sponsored');
    expect(el.textContent).toContain('Sponsored promotions are not yet available');
    expect(el.querySelector('.arc-card-unit')).toBeNull();
  });
});
