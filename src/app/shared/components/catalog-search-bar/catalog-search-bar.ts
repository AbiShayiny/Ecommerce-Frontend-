import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CatalogSearchService } from '../../../core/services/catalog-search.service';

@Component({
  selector: 'app-catalog-search-bar',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './catalog-search-bar.html',
  styleUrl: './catalog-search-bar.scss',
})
export class CatalogSearchBarComponent {
  protected readonly search = inject(CatalogSearchService);
  private readonly router = inject(Router);

  readonly variant = input<'navbar' | 'bottom'>('navbar');
  readonly submitted = output<void>();

  protected readonly searchTerm = signal<string>('');

  constructor() {
    effect(() => {
      this.searchTerm.set(this.search.query());
    });
  }

  protected onSearch(): void {
    this.search.query.set(this.searchTerm().trim());
    this.submitted.emit();
    if (this.router.parseUrl(this.router.url).root.children['primary']?.segments.map(segment => segment.path).join('/') !== 'products') {
      void this.router.navigate(['/products']);
    }
  }

  protected clearSearch(): void {
    this.searchTerm.set('');
    this.search.query.set('');
  }
}

