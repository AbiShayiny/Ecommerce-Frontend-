import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { PublicCategoriesService, PublicCategory } from '../../../../core/api/public-categories.service';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [RouterLink, BackButtonComponent, EmptyStateComponent],
  templateUrl: './categories.html',
  styleUrl: './categories.scss',
})
export class CategoriesComponent {
  private readonly api = inject(PublicCategoriesService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly status = signal<'loading' | 'loaded' | 'error'>('loading');
  private readonly router = inject(Router);

  constructor() { this.load(); }

  protected load(): void {
    this.status.set('loading');
    this.api.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: categories => { this.categories.set(categories); this.status.set('loaded'); },
      error: () => this.status.set('error'),
    });
  }

  protected parentName(category: PublicCategory): string | null {
    return this.categories().find(item => item.id === category.parentId)?.name ?? null;
  }

  protected browseAllProducts(): void {
    void this.router.navigate(['/products']);
  }
}

