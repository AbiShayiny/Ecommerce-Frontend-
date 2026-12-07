import { Component, computed, inject, input, output } from '@angular/core';
import { Product } from '../../../core/models';
import { AiAssistantService } from '../../../core/services/ai-assistant.service';
import { ProductCardComponent } from '../product-card/product-card';

@Component({
  selector: 'app-ai-recommendations',
  standalone: true,
  imports: [ProductCardComponent],
  templateUrl: './ai-recommendations.html',
  styleUrl: './ai-recommendations.scss',
})
export class AiRecommendationsComponent {
  private readonly ai = inject(AiAssistantService);

  readonly categorySlug = input<string>('all');
  readonly excludeProductId = input<string>('');
  readonly heading = input<string>('AI Recommended Electronics');
  readonly addToCart = output<Product>();

  protected readonly recommendations = computed(() =>
    this.ai.getRecommendations(this.categorySlug(), this.excludeProductId()),
  );

  protected onAddToCart(product: Product): void {
    this.addToCart.emit(product);
  }
}

