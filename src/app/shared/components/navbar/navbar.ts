import { Component, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AiAssistantService } from '../../../core/services/ai-assistant.service';
import { AuthService } from '../../../core/services/auth.service';
import { CatalogService } from '../../../core/services/catalog.service';
import { SupplierRegisterComponent } from '../../../features/supplier/pages/register/register';
import { CatalogSearchBarComponent } from '../catalog-search-bar/catalog-search-bar';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, SupplierRegisterComponent, CatalogSearchBarComponent],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class NavbarComponent {
  protected readonly auth = inject(AuthService);
  protected readonly catalog = inject(CatalogService);
  protected readonly ai = inject(AiAssistantService);
  private readonly router = inject(Router);

  protected readonly mobileMenuOpen = signal(false);
  protected readonly supplierModalOpen = signal(false);

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.supplierModalOpen()) {
      this.closeSupplierModal();
    }
  }

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected openSupplierModal(): void {
    this.mobileMenuOpen.set(false);
    this.supplierModalOpen.set(true);
  }

  protected closeSupplierModal(): void {
    this.supplierModalOpen.set(false);
  }

  protected navigateToSupplier(target: 'register' | 'login' | 'pending'): void {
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

  protected openBuyerProfileLogin(): void {
    this.mobileMenuOpen.set(false);
    this.auth.openGoogleSignIn(() => {
      void this.router.navigate(['/']);
    });
  }

  protected openAiAssistant(): void {
    this.mobileMenuOpen.set(false);
    this.ai.closeChatbot();
    void this.router.navigate(['/ai-assistant']);
  }
}
