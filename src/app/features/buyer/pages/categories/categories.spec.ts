import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { PublicCategoriesService, PublicCategory } from '../../../../core/api/public-categories.service';
import { CategoriesComponent } from './categories';

describe('public categories', () => {
  function setup() {
    const response = new Subject<PublicCategory[]>();
    TestBed.configureTestingModule({ imports: [CategoriesComponent], providers: [provideRouter([]), { provide: PublicCategoriesService, useValue: { list: () => response } }] });
    const fixture = TestBed.createComponent(CategoriesComponent); fixture.detectChanges();
    return { fixture, response };
  }
  it('renders backend categories and their parent relationship', () => {
    const { fixture, response } = setup();
    expect(fixture.nativeElement.textContent).toContain('Loading categories');
    response.next([
      { id: 1, code: 'electronics', name: 'Electronics', description: null, parentId: null, parentCategoryId: null, isActive: true },
      { id: 2, code: 'phones', name: 'Phones', description: 'Mobile devices', parentId: 1, parentCategoryId: 1, isActive: true },
    ]); fixture.detectChanges();
    const cards = fixture.nativeElement.querySelectorAll('.cat-card');
    expect(cards.length).toBe(2); expect(cards[1].textContent).toContain('Electronics');
    expect(cards[1].querySelector('h2').textContent).toContain('Phones');
    expect(cards[1].querySelector('a').getAttribute('href')).toContain('/categories/phones');
    expect(cards[1].textContent).not.toContain('products');
  });
  it('shows empty and error states', () => {
    const { fixture, response } = setup(); response.next([]); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No electronics categories available');
  });
  it('reports unavailable categories', () => {
    const { fixture, response } = setup(); response.error(new Error('offline')); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('currently unavailable');
  });
  it('retries a failed categories request', () => {
    const first = new Subject<PublicCategory[]>(), second = new Subject<PublicCategory[]>();
    const list = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    TestBed.configureTestingModule({ imports: [CategoriesComponent], providers: [provideRouter([]), { provide: PublicCategoriesService, useValue: { list } }] });
    const fixture = TestBed.createComponent(CategoriesComponent); fixture.detectChanges(); first.error(new Error('offline')); fixture.detectChanges();
    fixture.nativeElement.querySelector('[role="alert"] button').click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading categories'); second.next([]); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No electronics categories available');
  });
  it('preserves the electronics hero and navigation', () => {
    const { fixture } = setup(); const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-back-button')).toBeTruthy();
    expect(el.querySelector('.kicker')?.textContent).toContain('ELECTRONICS-ONLY MARKETPLACE');
    expect(el.querySelectorAll('.feature-item').length).toBe(4);
    expect(el.querySelector('.showcase-img')?.getAttribute('src')).toBe('images/categories-hero-showcase.jpg');
    expect(el.querySelector('.hero-orange-wave')).toBeTruthy();
  });
});
