import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogService } from '../../../../core/services/catalog.service';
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
  protected readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);

  protected browseAllProducts(): void {
    void this.router.navigate(['/products']);
  }
}

