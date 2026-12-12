import { Injectable, effect, inject, signal } from '@angular/core';
import { SavedProductsApi, SavedProduct } from '../api/saved-products-api';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class SavedProductsStore {
  private readonly api = inject(SavedProductsApi);
  private readonly auth = inject(AuthService);
  readonly items = signal<SavedProduct[]>([]);
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly error = signal('');
  private generation = 0;
  private loadedKey: string | null = null;

  constructor() {
    effect(() => {
      const session = this.auth.session();
      const key = session.status === 'authenticated' && session.role === 'Buyer' ? `${this.auth.sessionVersion()}:${session.userId}` : null;
      if (key === this.loadedKey) return;
      this.loadedKey = key; this.generation++;
      this.items.set([]); this.status.set(key ? 'loading' : 'idle'); this.error.set('');
      if (key) this.load(key, this.generation);
    });
  }

  isSaved(productId: number): boolean { return this.items().some(item => item.productId === productId); }
  load(key = this.loadedKey, generation = this.generation): void {
    if (!key) return;
    this.api.list().subscribe({
      next: items => { if (key !== this.loadedKey || generation !== this.generation) return; this.items.set(items); this.status.set('ready'); },
      error: () => { if (key !== this.loadedKey || generation !== this.generation) return; this.status.set('error'); this.error.set('Saved products are unavailable.'); },
    });
  }
  toggle(productId: number): void {
    if (!this.auth.isBuyerSignedIn()) return;
    const key = this.loadedKey, generation = this.generation;
    if (!key) return;
    if (this.isSaved(productId)) {
      this.api.remove(productId).subscribe({ next: () => this.load(key, generation), error: () => this.error.set('The saved product could not be removed.') });
    } else {
      this.api.save(productId).subscribe({ next: () => this.load(key, generation), error: () => this.error.set('The product could not be saved.') });
    }
  }
}
