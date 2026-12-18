import { Injectable, computed, inject, signal } from '@angular/core';
import { Product } from '../models';
import { CatalogService } from './catalog.service';

export interface AiRecommendationItem { product: Product; reason: string; }
export interface ProductComparisonResult { left: Product; right: Product; priceDiff: number; cheaperName: string; higherRatedName: string; summary: string; }

@Injectable({ providedIn: 'root' })
export class AiAssistantService {
  private readonly catalog = inject(CatalogService);
  readonly chatbotOpen = signal(false);
  openChatbot(): void { this.chatbotOpen.set(true); }
  closeChatbot(): void { this.chatbotOpen.set(false); }
  toggleChatbot(): void { this.chatbotOpen.update(value => !value); }

  readonly recommendations = computed(() => this.getRecommendations());

  getRecommendations(categorySlug?: string, excludeProductId?: string): AiRecommendationItem[] {
    const active = this.catalog.activeProducts().filter(product => product.id !== excludeProductId);
    const pool = categorySlug && categorySlug !== 'all' ? active.filter(product => product.categorySlug === categorySlug) : active;
    const source = pool.length > 0 ? pool : active;
    return [...source].sort((a, b) => b.rating - a.rating).slice(0, 4).map(product => ({
      product,
      reason: product.originalPrice
        ? `Top-rated ${product.categoryName.toLowerCase()} pick with promotional savings.`
        : `Rated ${product.rating}★ by BIDLIFY buyers with Click & Collect availability.`,
    }));
  }

  answerProductQuestion(product: Product, question: string): string {
    const q = question.toLowerCase(); const specEntries = Object.entries(product.specs);
    if (q.includes('warranty')) return `Warranty for ${product.name}: ${product.warranty ?? product.specs['Warranty'] ?? 'Check the supplier warranty terms at pickup.'}`;
    if (q.includes('spec') || q.includes('feature') || q.includes('explain')) return specEntries.length === 0 ? `${product.name} by ${product.brand}: ${product.shortDescription}` : `In simple terms, the ${product.name} offers: ${specEntries.map(([key, value]) => `${key} is ${value}`).join('; ')}. ${product.shortDescription}`;
    if (q.includes('stock') || q.includes('pickup') || q.includes('branch') || q.includes('collect')) return `${product.name} currently has ${product.stock} unit(s) in stock across ${product.pickupBranches.length} Click & Collect branch(es).`;
    return `${product.name} (${product.brand}) is priced at LKR ${product.price.toLocaleString()} with ${product.stock} unit(s) available for Click & Collect. ${product.shortDescription}`;
  }

  compareProducts(left: Product, right: Product): ProductComparisonResult {
    const priceDiff = Math.abs(left.price - right.price);
    const cheaperName = left.price <= right.price ? left.name : right.name;
    const higherRatedName = left.rating >= right.rating ? left.name : right.name;
    const summary = priceDiff === 0 ? `Both products are priced identically at LKR ${left.price.toLocaleString()}. ${higherRatedName} has the higher buyer rating.` : `${cheaperName} is more affordable by LKR ${priceDiff.toLocaleString()}, while ${higherRatedName} leads on buyer rating.`;
    return { left, right, priceDiff, cheaperName, higherRatedName, summary };
  }
}
