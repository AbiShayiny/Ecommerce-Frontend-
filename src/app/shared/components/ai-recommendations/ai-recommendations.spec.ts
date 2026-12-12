import { TestBed } from '@angular/core/testing';
import { AiRecommendationsComponent } from './ai-recommendations';

describe('AiRecommendationsComponent', () => {
  it('preserves the original recommendation presentation with an honest unavailable state', async () => {
    await TestBed.configureTestingModule({ imports: [AiRecommendationsComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AiRecommendationsComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.ai-pill')?.textContent).toContain('AI Product Recommendations');
    expect(el.textContent).toContain('not currently available');
    expect(el.querySelector('app-product-card')).toBeNull();
  });
});
