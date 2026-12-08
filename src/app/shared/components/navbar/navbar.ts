import { Component, computed, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AiAssistantService } from '../../../core/services/ai-assistant.service';
import { AccountProfileService } from '../../../core/services/account-profile.service';
import { AuthService } from '../../../core/services/auth.service';
import { PortalService } from '../../../core/services/portal.service';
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
  protected readonly profile = inject(AccountProfileService);
  protected readonly ai = inject(AiAssistantService);
  protected readonly portal = inject(PortalService);
  private readonly router = inject(Router);
  private readonly notificationMenu = viewChild<ElementRef<HTMLElement>>('notificationMenu');

  protected readonly mobileMenuOpen = signal(false);
  protected readonly supplierModalOpen = signal(false);
  protected readonly supplierBusy = signal(false);
  protected readonly notificationsOpen = signal(false);

  protected readonly buyerNotifications = computed(() =>
    this.portal.getNotificationsFor('buyer'),
  );
  protected readonly unreadNotificationsCount = computed(
    () => this.buyerNotifications().filter((n) => !n.read).length,
  );

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.supplierModalOpen()) {
      this.closeSupplierModal();
    }
    if (this.notificationsOpen()) {
      this.notificationsOpen.set(false);
    }
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.notificationsOpen()) return;
    const menuEl = this.notificationMenu()?.nativeElement;
    if (menuEl && !menuEl.contains(event.target as Node)) {
      this.notificationsOpen.set(false);
    }
  }

  protected toggleNotifications(event: MouseEvent): void {
    event.stopPropagation();
    this.mobileMenuOpen.set(false);
    this.notificationsOpen.update((open) => !open);
  }

  protected markNotificationRead(id: string): void {
    this.portal.markNotificationRead(id);
  }

  protected markAllNotificationsRead(): void {
    this.portal.markAllNotificationsRead('buyer');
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
