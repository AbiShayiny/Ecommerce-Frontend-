import { Component, DestroyRef, HostListener, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { CatalogService } from '../../../core/services/catalog.service';
import { AiChatbotComponent } from '../../components/ai-chatbot/ai-chatbot';
import { CatalogSearchBarComponent } from '../../components/catalog-search-bar/catalog-search-bar';
import { FooterComponent } from '../../components/footer/footer';
import { GoogleSignInModalComponent } from '../../components/google-signin-modal/google-signin-modal';
import { NavbarComponent } from '../../components/navbar/navbar';

@Component({
  selector: 'app-buyer-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    NavbarComponent,
    FooterComponent,
    GoogleSignInModalComponent,
    AiChatbotComponent,
    CatalogSearchBarComponent,
  ],
  templateUrl: './buyer-layout.html',
  styleUrl: './buyer-layout.scss',
})
export class BuyerLayoutComponent implements OnInit {
  protected readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.catalog.syncScrollPosition(this.getActiveScrollTop());
      });
  }

  ngOnInit(): void {
    this.catalog.syncScrollPosition(this.getActiveScrollTop());
  }

  @HostListener('window:scroll')
  protected onWindowScroll(): void {
    if (this.isDesktopProductsRoute()) {
      return;
    }
    this.catalog.updateScrollPosition(this.getWindowScrollTop());
  }

  private getActiveScrollTop(): number {
    if (this.isDesktopProductsRoute()) {
      const resultsCol = document.querySelector('.results-column') as HTMLElement | null;
      return resultsCol?.scrollTop ?? 0;
    }
    return this.getWindowScrollTop();
  }

  private getWindowScrollTop(): number {
    return window.scrollY || document.documentElement.scrollTop || 0;
  }

  private isDesktopProductsRoute(): boolean {
    const url = this.router.url;
    const isProducts = url.startsWith('/products') || url.startsWith('/categories/');
    return isProducts && window.innerWidth >= 1024;
  }
}

