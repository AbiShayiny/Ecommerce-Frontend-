import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AssistantApi, AssistantRecommendation } from '../../../core/api/assistant-api';
import { ApiUrl } from '../../../core/api/api-url';
import { AuthService } from '../../../core/services/auth.service';
import { CardProduct, ProductCardComponent } from '../product-card/product-card';
import { ProductQuickViewModalComponent } from '../product-quick-view-modal/product-quick-view-modal';

@Component({
  selector: 'app-ai-recommendations',
  standalone: true,
  imports: [FormsModule, ProductCardComponent, ProductQuickViewModalComponent],
  templateUrl: './ai-recommendations.html',
  styleUrl: './ai-recommendations.scss',
})
export class AiRecommendationsComponent {
  readonly heading = input<string>('AI Recommended Electronics');
  private readonly api = inject(AssistantApi, { optional: true });
  private readonly urls = inject(ApiUrl, { optional: true });
  private readonly auth = inject(AuthService, { optional: true });
  protected readonly quickViewProduct = signal<CardProduct | null>(null);
  protected readonly prompt = signal('Recommend in-stock electronics for me.');
  protected readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly error = signal('');
  protected readonly recommendations = signal<AssistantRecommendation[]>([]);
  protected readonly cards = computed(() => this.recommendations().map(item => ({
    id: item.productId, name: item.name, brand: null, categoryId: 0, price: item.price,
    isInStock: item.isInStock, warrantyDurationMonths: item.warrantyDurationMonths,
    createdAt: '', imageUrl: item.imageUrl ? this.urls?.resolve(item.imageUrl) ?? item.imageUrl : null,
  })));

  protected request(): void {
    if (!this.api || !this.auth?.isBuyerSignedIn()) {
      this.error.set('Sign in as a Buyer to request database-grounded recommendations.');
      this.status.set('error');
      return;
    }
    const message = this.prompt().trim();
    if (!message || message.length > 2000) { this.error.set('Enter a request of at most 2,000 characters.'); this.status.set('error'); return; }
    this.status.set('loading'); this.error.set(''); this.recommendations.set([]);
    this.api.recommend(message).subscribe({
      next: response => { this.recommendations.set(response.recommendations ?? []); this.status.set('ready'); },
      error: () => { this.error.set('AI recommendations are not currently available.'); this.status.set('error'); },
    });
  }
}
