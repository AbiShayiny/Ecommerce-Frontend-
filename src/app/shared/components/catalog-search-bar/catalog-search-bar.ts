import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CatalogService } from '../../../core/services/catalog.service';

@Component({
  selector: 'app-catalog-search-bar',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './catalog-search-bar.html',
  styleUrl: './catalog-search-bar.scss',
})
export class CatalogSearchBarComponent {
  protected readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);

  readonly variant = input<'navbar' | 'bottom'>('navbar');
  readonly submitted = output<void>();

  protected readonly searchTerm = signal<string>('');

  constructor() {
    effect(() => {
      this.searchTerm.set(this.catalog.searchQuery());
    });
  }

  protected onSearch(): void {
    this.catalog.searchQuery.set(this.searchTerm().trim());
    this.submitted.emit();
    if (!this.router.url.startsWith('/products')) {
      void this.router.navigate(['/products']);
    }
  }

  protected clearSearch(): void {
    this.searchTerm.set('');
    this.catalog.searchQuery.set('');
  }
}

