import { Component, DestroyRef, inject, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AiAssistantService } from '../../../core/services/ai-assistant.service';
import { AccountProfileService } from '../../../core/services/account-profile.service';
import { BuyerCartStore } from '../../../core/services/buyer-cart.store';
import { AuthService } from '../../../core/services/auth.service';
import { SupplierRegisterComponent } from '../../../features/supplier/pages/register/register';
import { CatalogSearchBarComponent } from '../catalog-search-bar/catalog-search-bar';
import { PublicCategoriesService, PublicCategory } from '../../../core/api/public-categories.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, SupplierRegisterComponent, CatalogSearchBarComponent],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class NavbarComponent {
  protected readonly auth = inject(AuthService);
  protected readonly profile = inject(AccountProfileService);
  protected readonly ai = inject(AiAssistantService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly mobileMenuOpen = signal(false);
  protected readonly supplierModalOpen = signal(false);
  protected readonly supplierBusy = signal(false);
  protected readonly categoriesOpen = signal(false);
  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly categoriesStatus = signal<'idle' | 'loading' | 'loaded' | 'error'>('idle');

  protected buyerCart(): BuyerCartStore { return this.injector.get(BuyerCartStore); }

  protected toggleCategories(): void {
    this.categoriesOpen.update(value => !value);
    if (this.categoriesOpen() && this.categoriesStatus() === 'idle') this.loadCategories();
  }
  protected loadCategories(): void {
    if (this.categoriesStatus() === 'loading') return;
    this.categoriesStatus.set('loading');
    try {
      this.injector.get(PublicCategoriesService).list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: values => { this.categories.set(values); this.categoriesStatus.set('loaded'); },
        error: () => this.categoriesStatus.set('error'),
      });
    } catch { this.categoriesStatus.set('error'); }
  }

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
    this.categoriesOpen.set(false);
  }

  protected openSupplierModal(): void {
    this.mobileMenuOpen.set(false);
    this.supplierModalOpen.set(true);
  }

  protected closeSupplierModal(): void {
    if (this.supplierBusy()) return;
    this.supplierModalOpen.set(false);
  }

  protected navigateToSupplier(target: 'register' | 'login' | 'pending'): void {
    if (this.supplierBusy()) return;
    this.supplierModalOpen.set(false);
    this.mobileMenuOpen.set(false);
    const path =
      target === 'register'
        ? '/supplier/register'
        : target === 'pending'
          ? '/supplier/pending-approval'
          : '/supplier/login';
    void this.router.navigate([path]);
  }

  protected async signOutBuyer(): Promise<void> {
    this.closeMobileMenu();
    const result = this.auth.logout();
    await this.router.navigateByUrl('/');
    await result;
  }

  protected openBuyerProfileLogin(): void {
    this.mobileMenuOpen.set(false);
    this.auth.openGoogleSignIn();
  }

  protected openAiAssistant(): void {
    this.mobileMenuOpen.set(false);
    this.ai.closeChatbot();
    void this.router.navigate(['/ai-assistant']);
  }
}
