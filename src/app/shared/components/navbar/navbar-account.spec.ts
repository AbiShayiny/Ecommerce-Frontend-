import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AccountProfileService } from '../../../core/services/account-profile.service';
import { AuthService } from '../../../core/services/auth.service';
import { BuyerCartStore } from '../../../core/services/buyer-cart.store';
import { NavbarComponent } from './navbar';
import { GoogleSignInModalComponent } from '../google-signin-modal/google-signin-modal';
import { Subject } from 'rxjs';
import { PublicCategoriesService, PublicCategory } from '../../../core/api/public-categories.service';
import { CatalogSearchService } from '../../../core/services/catalog-search.service';

describe('navbar authenticated account', () => {
  it('submits navbar search to the catalogue from a product detail route', async () => {
    TestBed.configureTestingModule({ imports: [NavbarComponent], providers: [provideRouter([])] });
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/products/42');
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(NavbarComponent); fixture.detectChanges(); await fixture.whenStable();
    const field = fixture.nativeElement.querySelector('app-catalog-search-bar input') as HTMLInputElement;
    field.value = '  camera  '; field.dispatchEvent(new Event('input')); fixture.detectChanges();
    fixture.nativeElement.querySelector('app-catalog-search-bar form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(TestBed.inject(CatalogSearchService).query()).toBe('camera');
    expect(navigate).toHaveBeenCalledWith(['/products']);
  });
  it('loads real categories for navigation and handles errors and retry', () => {
    const first = new Subject<PublicCategory[]>(), second = new Subject<PublicCategory[]>();
    const list = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    TestBed.configureTestingModule({ imports: [NavbarComponent], providers: [provideRouter([]), { provide: PublicCategoriesService, useValue: { list } }] });
    const fixture = TestBed.createComponent(NavbarComponent); fixture.detectChanges();
    fixture.nativeElement.querySelector('.desktop-nav button.nav-trigger').click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading categories');
    first.error(new Error('offline')); fixture.detectChanges();
    fixture.nativeElement.querySelector('.category-menu button').click();
    second.next([{ id: 17, code: 'phones', name: 'Phones', description: null, parentId: 1, parentCategoryId: 1, isActive: true }]); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.category-menu a').getAttribute('href')).toBe('/categories/phones');
  });
  it('offers the same category navigation on mobile and handles an empty response', () => {
    const response = new Subject<PublicCategory[]>();
    TestBed.configureTestingModule({ imports: [NavbarComponent], providers: [provideRouter([]), { provide: PublicCategoriesService, useValue: { list: () => response } }] });
    const fixture = TestBed.createComponent(NavbarComponent); fixture.detectChanges();
    fixture.nativeElement.querySelector('.mobile-toggle').click(); fixture.detectChanges();
    const button = Array.from(fixture.nativeElement.querySelectorAll('.mobile-nav-btn') as NodeListOf<HTMLButtonElement>).find(item => item.textContent?.includes('Browse categories'))!;
    button.click(); fixture.detectChanges(); response.next([]); fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.category-menu').textContent).toContain('No categories available');
  });
  it('opens registration from the guest account icon', () => {
    TestBed.configureTestingModule({ imports: [NavbarComponent, GoogleSignInModalComponent], providers: [provideRouter([])] });
    const nav = TestBed.createComponent(NavbarComponent), modal = TestBed.createComponent(GoogleSignInModalComponent);
    nav.detectChanges(); modal.detectChanges();
    nav.nativeElement.querySelector('.profile-icon-btn').click(); modal.detectChanges();
    expect(modal.nativeElement.querySelector('app-buyer-registration')).toBeTruthy();
    expect(modal.nativeElement.querySelector('#buyer-email')).toBeNull();
  });
  it('presents the backend profile and invokes local and server logout', async () => {
    const profile = signal({ name: 'Backend Buyer', email: 'buyer@example.invalid', subtitle: null });
    TestBed.configureTestingModule({ imports: [NavbarComponent], providers: [provideRouter([]), { provide: AccountProfileService, useValue: { profile, status: signal('loaded') } }] });
    const auth = TestBed.inject(AuthService), router = TestBed.inject(Router);
    vi.spyOn(auth, 'isBuyerSignedIn').mockReturnValue(true);
    const logout = vi.spyOn(auth, 'logout').mockResolvedValue(false);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(NavbarComponent); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.buyer-name').textContent).toContain('Backend Buyer');
    fixture.nativeElement.querySelector('.signout-pill-btn').click();
    await fixture.whenStable();
    expect(logout).toHaveBeenCalledTimes(1);
  });
});

it('keeps desktop and mobile cart counts in sync and hides stale counts', () => {
  const session=signal<any>({status:'authenticated',role:'Buyer',userId:'one',expiresAt:Date.now()+10000}); const status=signal('ready'),busy=signal(false),cart=signal<any>({totalQuantity:2});
  TestBed.configureTestingModule({imports:[NavbarComponent],providers:[provideRouter([]),{provide:AuthService,useValue:{session,isBuyerSignedIn:()=>session().status==='authenticated' && session().role==='Buyer',logout:vi.fn()}},{provide:AccountProfileService,useValue:{profile:signal({name:'Buyer',email:null,subtitle:null}),status:signal('loaded')}},{provide:BuyerCartStore,useValue:{status,busy,cart}}]});
  const fixture=TestBed.createComponent(NavbarComponent); fixture.detectChanges(); fixture.nativeElement.querySelector('.mobile-toggle').click(); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.buyer-cart-link .cart-count').textContent).toContain('2'); expect(fixture.nativeElement.querySelector('.mobile-cart-link .cart-count').textContent).toContain('2'); cart.set({totalQuantity:5}); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.buyer-cart-link .cart-count').textContent).toContain('5'); expect(fixture.nativeElement.querySelector('.mobile-cart-link .cart-count').textContent).toContain('5'); busy.set(true); cart.set(null); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.buyer-cart-link').textContent).toContain('updating'); expect(fixture.nativeElement.querySelector('.cart-count')).toBeNull(); session.set({status:'unauthenticated'}); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.buyer-cart-link')).toBeNull(); fixture.destroy();
});
