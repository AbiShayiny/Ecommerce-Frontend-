import { Component, inject, input } from '@angular/core';
import { NavigationHistoryService } from '../../../core/services/navigation-history.service';

@Component({
  selector: 'app-back-button',
  standalone: true,
  templateUrl: './back-button.html',
  styleUrl: './back-button.scss',
})
export class BackButtonComponent {
  private readonly navHistory = inject(NavigationHistoryService);

  readonly label = input<string>('Back');
  readonly fallback = input<string | undefined>(undefined);
  readonly variant = input<'default' | 'on-dark'>('default');

  protected onBack(): void {
    this.navHistory.goBack(this.fallback());
  }
}

