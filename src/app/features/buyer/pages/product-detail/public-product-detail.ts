import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, combineLatest, catchError, map, of, startWith, switchMap } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PublicProductDetail, PublicProductsService } from '../../../../core/api/public-products.service';
import { PublicReviewsComponent } from './public-reviews';
import { CartActionComponent } from '../../../../shared/components/cart-action/cart-action';

type DetailState = { status: 'loading' | 'not-found' | 'error' } | { status: 'loaded'; product: PublicProductDetail };

@Component({
  selector: 'app-public-product-detail', standalone: true, imports: [RouterLink, DecimalPipe, CartActionComponent, PublicReviewsComponent],
  styleUrl: './product-detail.scss',
  template: `
    <div class="product-detail-page"><div class="container page-wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a routerLink="/">Home</a><span>/</span><a routerLink="/products">Shop</a></nav>
      @if (state().status === 'loading') { <p role="status">Loading product...</p> }
      @else if (state().status === 'not-found') { <p role="status">Product not found.</p> }
      @else if (state().status === 'error') { <p role="alert">Product details are unavailable. <button type="button" (click)="retry.next()">Retry</button></p> }
      @else if (product(); as item) {
        <div class="detail-grid card">
          <div class="gallery-col">
            <div class="main-image">
              @if (selectedImage() !== null && !imageFailed()) {
                <img [src]="imageUrl(item, selectedImage()!)" [alt]="item.name" (error)="imageFailed.set(true)" />
              } @else { <p role="status">Product image unavailable.</p> }
            </div>
            @if (item.images.length > 1) { <div class="thumb-row" aria-label="Product images">
              @for (image of item.images; track image.id; let i = $index) {
                <button type="button" class="thumb-btn" [class.active]="selectedImage() === image.id" [attr.aria-label]="'Show product image ' + (i + 1)" (click)="selectImage(image.id)">{{ i + 1 }}</button>
              }
            </div> }
          </div>
          <div class="info-col">
            <span class="brand-tag">{{ item.category.name }}</span>
            <h1>{{ item.name }}</h1><span class="supplier-chip">{{ item.supplier.businessName }}</span>
            <p class="price">LKR {{ item.price | number:'1.2-2' }}</p>
            <p class="description">{{ item.description }}</p>
            <p class="stock-row">{{ item.isInStock ? 'In stock' : 'Out of stock' }}</p>
            <p>Warranty: {{ item.warrantyDurationMonths }} months</p>
            <app-cart-action [productId]="item.id" [inStock]="item.isInStock" />
          </div>
        </div>
        <section class="panel card"><h2>Specifications</h2>
          @if (item.specifications.length) { <dl class="specs-list">@for (spec of item.specifications; track $index) { <div class="spec-row"><dt>{{ spec.key }}</dt><dd>{{ spec.value }}</dd></div> }</dl> }
          @else { <p class="muted-note">No specifications listed.</p> }
        </section>
        <app-public-reviews [productId]="item.id" />
      }
    </div></div>
  `,
})
export class PublicProductDetailComponent {
  private readonly api = inject(PublicProductsService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly state = signal<DetailState>({ status: 'loading' });
  protected readonly selectedImage = signal<number | null>(null);
  protected readonly imageFailed = signal(false);
  protected readonly retry = new Subject<void>();

  constructor() {
    combineLatest([this.route.paramMap, this.retry.pipe(startWith(undefined))]).pipe(
      map(([params]) => params.get('id') ?? ''),
      switchMap(raw => {
        this.selectedImage.set(null); this.imageFailed.set(false);
        if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) > 2147483647) return of<DetailState>({ status: 'not-found' });
        return this.api.detail(Number(raw)).pipe(
          map(product => product && product.id === Number(raw) && Array.isArray(product.images) && Array.isArray(product.specifications) ? ({ status: 'loaded', product }) as DetailState : ({ status: 'error' }) as DetailState),
          catchError(error => of<DetailState>({ status: error instanceof HttpErrorResponse && error.status === 404 ? 'not-found' : 'error' })),
          startWith<DetailState>({ status: 'loading' }),
        );
      }), takeUntilDestroyed(this.destroyRef),
    ).subscribe(value => {
      this.state.set(value);
      if (value.status === 'loaded') this.selectedImage.set((value.product.images.find(image => image.isCoverImage) ?? value.product.images[0])?.id ?? null);
    });
  }
  protected product(): PublicProductDetail | null { const state = this.state(); return state.status === 'loaded' ? state.product : null; }
  protected imageUrl(item: PublicProductDetail, imageId: number): string {
    const image = item.images.find(candidate => candidate.id === imageId);
    return image?.imageUrl
      ? (this.api.resolveImageUrl ? this.api.resolveImageUrl(image.imageUrl) : this.api.imageUrl(item.id, imageId))
      : this.api.imageUrl(item.id, imageId);
  }
  protected selectImage(id: number): void { this.selectedImage.set(id); this.imageFailed.set(false); }
}
