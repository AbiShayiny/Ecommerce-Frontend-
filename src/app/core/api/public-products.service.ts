
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ANONYMOUS_API_REQUEST } from './api-auth.interceptor';
import { ApiUrl } from './api-url';

export type PublicProductSort =
  | 'newest'
  | 'priceAsc'
  | 'priceDesc'
  | 'nameAsc';

export interface PublicProductQuery {
  page?: number;
  pageSize?: number;
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  brand?: string;
  sort?: PublicProductSort;
}

export interface PublicProductSummary {
  id: number;
  name: string;
  brand?: string | null;
  categoryId: number;
  price: number;
  isInStock: boolean;
  warrantyDurationMonths: number;
  createdAt: string;
  imageUrl?: string | null;
  averageRating?: number | null;
  reviewCount?: number;
}

export interface PublicProductPage {
  items: PublicProductSummary[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface PublicProductDetail extends PublicProductSummary {
  description: string;
  category: {
    id: number;
    code: string;
    name: string;
  };
  supplier: {
    businessName: string;
  };
  specifications: {
    key: string;
    value: string;
  }[];
  images: {
    id: number;
    imageUrl: string | null;
    displayOrder: number;
    isCoverImage: boolean;
  }[];
}

/** Public read transport; callers own loading, error and cancellation state. */
@Injectable({ providedIn: 'root' })
export class PublicProductsService {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);

  private anonymous() {
    return new HttpContext().set(ANONYMOUS_API_REQUEST, true);
  }

  list(query: PublicProductQuery = {}) {
    let params = new HttpParams();

    for (const key of [
      'page',
      'pageSize',
      'categoryId',
      'minPrice',
      'maxPrice',
      'search',
      'brand',
      'sort',
    ] as const) {
      const value = query[key];

      if (value !== undefined && value !== null) {
        params = params.set(key, String(value));
      }
    }

    return this.http
      .get<PublicProductPage>(
        this.urls.resolve('products'),
        {
          params,
          context: this.anonymous(),
        },
      )
      .pipe(
        map(page => ({
          ...page,
          items: page.items.map(item => ({
            ...item,
            imageUrl: item.imageUrl
              ? this.urls.resolve(item.imageUrl)
              : null,
          })),
        })),
      );
  }

  brands(categoryId?: number) {
    const params =
      categoryId === undefined
        ? new HttpParams()
        : new HttpParams().set('categoryId', categoryId);

    return this.http.get<string[]>(
      this.urls.resolve('products/brands'),
      {
        params,
        context: this.anonymous(),
      },
    );
  }

  detail(id: number) {
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      id > 2147483647
    ) {
      throw new Error('Invalid product ID');
    }

    return this.http
      .get<PublicProductDetail>(
        this.urls.resolve(`products/${id}`),
        {
          context: this.anonymous(),
        },
      )
      .pipe(
        map(product => ({
          ...product,
          imageUrl: product.imageUrl
            ? this.urls.resolve(product.imageUrl)
            : null,
          images: product.images.map(image => ({
            ...image,
            imageUrl: image.imageUrl
              ? this.urls.resolve(image.imageUrl)
              : null,
          })),
        })),
      );
  }

  imageUrl(productId: number, imageId: number): string {
    if (
      !Number.isSafeInteger(productId) ||
      productId <= 0 ||
      productId > 2147483647 ||
      !Number.isSafeInteger(imageId) ||
      imageId <= 0 ||
      imageId > 2147483647
    ) {
      throw new Error('Invalid image ID');
    }

    return this.urls.resolve(
      `products/${productId}/images/${imageId}`,
    );
  }

  resolveImageUrl(
    imageUrl: string | null | undefined,
  ): string {
    if (!imageUrl) return '';

    return this.urls.resolve(imageUrl);
  }
}
