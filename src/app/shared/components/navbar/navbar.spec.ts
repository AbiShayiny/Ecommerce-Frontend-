import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { approvedSupplierGuard } from '../../../core/guards/auth.guards';
import { AuthService } from '../../../core/services/auth.service';
import { CatalogService } from '../../../core/services/catalog.service';
import { PortalService } from '../../../core/services/portal.service';
import { AiChatbotComponent } from '../ai-chatbot/ai-chatbot';
import { NavbarComponent } from './navbar';

@Component({ standalone: true, template: '<p>Dummy</p>' })
class DummyPageComponent {}

@Component({
  standalone: true,
  imports: [NavbarComponent, AiChatbotComponent, RouterOutlet],
  template: '<app-navbar /><router-outlet /><app-ai-chatbot />',
})
class NavHostComponent {}

describe('NavbarComponent & Buyer/Supplier Navigation Flow', () => {
  let router: Router;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavHostComponent],
      providers: [
        provideRouter([
          { path: '', component: DummyPageComponent },
          { path: 'products', component: DummyPageComponent },
          { path: 'products/:id', component: DummyPageComponent },
          { path: 'categories', component: DummyPageComponent },
          { path: 'cart', component: DummyPageComponent },
          { path: 'orders', component: DummyPageComponent },
          { path: 'ai-assistant', component: DummyPageComponent },
          { path: 'supplier/register', component: DummyPageComponent },
          { path: 'supplier/login', component: DummyPageComponent },
          {
            path: 'supplier/dashboard',
            component: DummyPageComponent,
            canActivate: [approvedSupplierGuard],
          },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
  });

  it('renders Logo, Search Bar, Products, Categories, Supplier, AI Assistant, and Profile Icon in exact order', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const inner = el.querySelector('.navbar-inner') as HTMLElement;
    const html = inner.innerHTML;
    const logoIdx = html.indexOf('BIDLIFY');
    const searchIdx = html.indexOf('app-catalog-search-bar');
    const productsIdx = html.indexOf('href="/products"');
    const categoriesIdx = html.indexOf('href="/categories"');
    const supplierIdx = html.indexOf('Supplier');
    const aiIdx = html.indexOf('ai-assistant-btn');
    const profileIdx = html.indexOf('profile-icon-btn');

    expect(el.querySelector('.cart-btn')).toBeNull();
    expect(el.querySelectorAll('app-catalog-search-bar').length).toBe(1);
    expect(logoIdx).toBeGreaterThan(-1);
    expect(searchIdx).toBeGreaterThan(logoIdx);
    expect(productsIdx).toBeGreaterThan(searchIdx);
    expect(categoriesIdx).toBeGreaterThan(productsIdx);
    expect(supplierIdx).toBeGreaterThan(categoriesIdx);
    expect(aiIdx).toBeGreaterThan(supplierIdx);
    expect(profileIdx).toBeGreaterThan(aiIdx);

    const aiBtn = el.querySelector('button.ai-assistant-btn') as HTMLButtonElement;
    expect(aiBtn.querySelector('svg.ai-bot-icon')).toBeTruthy();
    expect(aiBtn.querySelector('.ai-label')?.textContent?.trim()).toBe('AI Assistant');
  });

  it('navigates to /ai-assistant and closes any open floating AI Agent popup when AI Assistant is clicked', async () => {
    const fixture = TestBed.createComponent(NavHostComponent);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    // Open floating AI Agent popup first
    const fabBtn = el.querySelector('app-ai-chatbot .fab-btn') as HTMLButtonElement;
    expect(fabBtn.textContent?.trim()).toBe('AI Agent');
    expect(fabBtn.querySelector('svg.fab-bot-icon')).toBeTruthy();
    fabBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('app-ai-chatbot .chat-window')).toBeTruthy();

    // Clicking Navbar AI Assistant closes popup and navigates to /ai-assistant
    const aiBtn = el.querySelector('button.ai-assistant-btn') as HTMLButtonElement;
    aiBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.querySelector('app-ai-chatbot .chat-window')).toBeNull();
    expect(router.url).toBe('/ai-assistant');
  });

  it('opens Supplier Registration modal on Supplier click and switches to Supplier Login on top-right Login click', async () => {
    const fixture = TestBed.createComponent(NavHostComponent);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const supplierBtn = el.querySelector('.desktop-nav .portal-link') as HTMLButtonElement;
    supplierBtn.click();
    fixture.detectChanges();

    const regModal = el.querySelector('.supplier-modal-frame app-supplier-register');
    expect(regModal).toBeTruthy();
    expect(regModal?.textContent).toContain('Create Supplier Account');

    const topLoginBtn = el.querySelector('.top-login-btn') as HTMLButtonElement;
    expect(topLoginBtn.textContent?.trim()).toBe('Login');
    topLoginBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.querySelector('.supplier-modal-frame')).toBeNull();
    expect(router.url).toBe('/supplier/login');
  });

  it('does not unlock supplier routes using disconnected mock login', async () => {
    await router.navigateByUrl('/supplier/dashboard');
    expect(router.url).toContain('/supplier/login');
    expect(auth.loginSupplier('supplier@example.invalid', 'synthetic').ok).toBe(false);
    await router.navigateByUrl('/supplier/dashboard');
    expect(router.url).toContain('/supplier/login');
  });

  it('opens the unavailable buyer sign-in without creating a mock session', async () => {
    const fixture = TestBed.createComponent(NavHostComponent);
    await router.navigateByUrl('/products'); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.profile-icon-btn') as HTMLButtonElement).click();
    expect(auth.googleModalOpen()).toBe(true);
    auth.signInBuyerWithGoogle('buyer@example.invalid', 'Synthetic');
    expect(auth.isBuyerSignedIn()).toBe(false);
    expect(router.url).toBe('/products');
  });

  it('submits Navbar search to CatalogService.searchQuery and navigates to /products', async () => {
    const catalog = TestBed.inject(CatalogService);
    const fixture = TestBed.createComponent(NavHostComponent);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const searchInput = el.querySelector('app-catalog-search-bar input[type="search"]') as HTMLInputElement;
    const searchForm = el.querySelector('app-catalog-search-bar form') as HTMLFormElement;

    searchInput.value = 'Galaxy';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    searchForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(catalog.searchQuery()).toBe('Galaxy');
    expect(router.url).toBe('/products');
  });

  it('toggles Buyer Notification dropdown, marks individual/all as read, closes on outside click, preserves state across routes, and shows empty state', async () => {
    const portal = TestBed.inject(PortalService);
    const fixture = TestBed.createComponent(NavHostComponent);
    await router.navigateByUrl('/products');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Initial unread badge reflects Buyer unread notifications (2)
    const initialUnread = portal.getNotificationsFor('buyer').filter((n) => !n.read).length;
    expect(initialUnread).toBe(2);
    expect(el.querySelector('.notif-badge')?.textContent?.trim()).toBe('2');
    expect(el.querySelector('.notification-dropdown')).toBeNull();

    // Click Bell icon -> opens dropdown
    const bellBtn = el.querySelector('.notification-btn') as HTMLButtonElement;
    bellBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.notification-dropdown')).toBeTruthy();
    expect(el.querySelectorAll('.notif-item').length).toBe(3);
    expect(el.querySelectorAll('.notif-item.is-unread').length).toBe(2);

    // Mark one notification as read -> unread badge updates immediately
    const firstReadBtn = el.querySelector('.notif-read-btn') as HTMLButtonElement;
    firstReadBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.notif-badge')?.textContent?.trim()).toBe('1');
    expect(el.querySelectorAll('.notif-item.is-unread').length).toBe(1);

    // Navigate to /categories -> read state is preserved
    await router.navigateByUrl('/categories');
    fixture.detectChanges();
    expect(el.querySelector('.notif-badge')?.textContent?.trim()).toBe('1');

    // Mark all as read -> badge hides, Supplier/Admin notifications stay untouched
    (el.querySelector('.notif-mark-all-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.notif-badge')).toBeNull();
    expect(el.querySelectorAll('.notif-item.is-unread').length).toBe(0);
    expect(portal.getNotificationsFor('supplier').some((n) => !n.read)).toBe(true);
    expect(portal.getNotificationsFor('admin').some((n) => !n.read)).toBe(true);

    // Click outside dropdown -> closes it
    document.body.click();
    fixture.detectChanges();
    expect(el.querySelector('.notification-dropdown')).toBeNull();

    // Empty state when no Buyer notifications exist
    portal.notifications.update((list) => list.filter((n) => n.recipientRole !== 'buyer'));
    bellBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.notif-empty')).toBeTruthy();
  });
});

