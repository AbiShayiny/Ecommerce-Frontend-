import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { CatalogService } from '../../../../core/services/catalog.service';

const BLOCKED_KEYWORDS = [
  'clothing',
  'saree',
  'sarees',
  'cosmetic',
  'cosmetics',
  'makeup',
  'dress',
  'shirt',
  'shoes',
  'apparel',
];

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 8;

export interface ProductImagePreview {
  id: string;
  name: string;
  previewUrl: string;
  isLocalPreview: boolean;
  isPrimary: boolean;
  sizeBytes?: number;
}

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './product-form.html',
  styleUrl: './product-form.scss',
})
export class ProductFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly catalog = inject(CatalogService);

  protected readonly editId = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly categoryId = signal('cat-laptops');
  protected readonly brand = signal('');
  protected readonly modelNumber = signal('');
  protected readonly sku = signal('');
  protected readonly shortDescription = signal('');
  protected readonly specifications = signal('');
  protected readonly price = signal<number>(0);
  protected readonly discountPrice = signal<number | null>(null);
  protected readonly stock = signal<number>(1);
  protected readonly warranty = signal('1 Year Official Warranty');

  protected readonly selectedImages = signal<ProductImagePreview[]>([]);
  protected readonly imageError = signal('');
  protected readonly error = signal('');
  protected readonly success = signal('');

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.selectedImages().forEach((img) => {
        if (img.isLocalPreview && img.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(img.previewUrl);
        }
      });
    });
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      const existing = this.catalog.getProductById(id);
      if (existing) {
        this.editId.set(id);
        this.name.set(existing.name);
        this.categoryId.set(existing.categoryId);
        this.brand.set(existing.brand);
        this.modelNumber.set(existing.modelNumber ?? existing.sku);
        this.sku.set(existing.sku);
        this.shortDescription.set(existing.shortDescription);
        this.specifications.set(
          Object.entries(existing.specs)
            .map(([k, v]) => `${k}: ${v}`)
            .join('\n'),
        );
        this.price.set(existing.price);
        this.discountPrice.set(existing.discountPrice ?? null);
        this.stock.set(existing.stock);
        this.warranty.set(existing.warranty ?? '1 Year Official Warranty');

        const existingUrls = existing.gallery?.length
          ? existing.gallery
          : existing.imageUrl
            ? [existing.imageUrl]
            : [];
        const primaryUrl = existing.imageUrl || existingUrls[0];
        this.selectedImages.set(
          existingUrls.map((url, idx) => ({
            id: `existing-${idx}-${Date.now()}`,
            name: `Product Image ${idx + 1}`,
            previewUrl: url,
            isLocalPreview: false,
            isPrimary: url === primaryUrl && idx === existingUrls.indexOf(primaryUrl),
          })),
        );
      }
    }
  }

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    if (!files.length) return;

    this.imageError.set('');
    const current = this.selectedImages();
    const added: ProductImagePreview[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (current.length + added.length >= MAX_PRODUCT_IMAGES) {
        errors.push(`Maximum ${MAX_PRODUCT_IMAGES} product images are allowed.`);
        break;
      }

      if (!this.isValidImageFile(file)) {
        errors.push(`"${file.name}" is not supported. Use JPG, JPEG, PNG, or WEBP.`);
        continue;
      }

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        errors.push(`"${file.name}" exceeds the 5 MB maximum size.`);
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      added.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name || 'Captured Photo',
        previewUrl,
        isLocalPreview: true,
        isPrimary: current.length === 0 && added.length === 0,
        sizeBytes: file.size,
      });
    }

    if (added.length) {
      this.selectedImages.update((list) => {
        const next = [...list, ...added];
        if (!next.some((img) => img.isPrimary) && next.length > 0) {
          next[0] = { ...next[0], isPrimary: true };
        }
        return next;
      });
    }

    if (errors.length) {
      this.imageError.set(errors[0]);
    }
  }

  protected setPrimaryImage(id: string): void {
    this.selectedImages.update((list) =>
      list.map((img) => ({ ...img, isPrimary: img.id === id })),
    );
  }

  protected removeImage(id: string): void {
    this.imageError.set('');
    this.selectedImages.update((list) => {
      const target = list.find((img) => img.id === id);
      if (target?.isLocalPreview && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const remaining = list.filter((img) => img.id !== id);
      if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
        remaining[0] = { ...remaining[0], isPrimary: true };
      }
      return remaining;
    });
  }

  protected formatFileSize(bytes?: number): string {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  protected save(): void {
    const prodName = this.name().trim();
    const desc = this.shortDescription().trim();
    const combinedText = `${prodName} ${desc}`.toLowerCase();

    if (BLOCKED_KEYWORDS.some((kw) => combinedText.includes(kw))) {
      this.error.set(
        'Only electronics products are allowed. Unrelated categories (clothing, sarees, cosmetics, makeup) are rejected.',
      );
      return;
    }

    if (
      !prodName ||
      !this.brand().trim() ||
      !this.sku().trim() ||
      !desc ||
      this.price() <= 0 ||
      this.stock() < 0
    ) {
      this.error.set(
        'Please complete all required electronics fields with a valid price (> 0) and non-negative stock.',
      );
      return;
    }

    const images = this.selectedImages();
    if (images.length === 0) {
      const msg = 'Please upload or capture at least one product image.';
      this.imageError.set(msg);
      this.error.set(msg);
      return;
    }

    const category = this.catalog.categories().find((c) => c.id === this.categoryId());
    if (!category) {
      this.error.set('Please select a valid electronics category.');
      return;
    }

    const specs: Record<string, string> = {};
    this.specifications()
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        const [k, ...rest] = line.split(':');
        if (k && rest.length) specs[k.trim()] = rest.join(':').trim();
      });
    if (this.warranty().trim()) {
      specs['Warranty'] = this.warranty().trim();
    }

    // Never persist local blob: object URLs as permanent product image URLs.
    // Only existing persisted URLs are stored until a backend upload API is connected.
    const persistedImages = images.filter((img) => !img.isLocalPreview);
    const primaryPersisted =
      persistedImages.find((img) => img.isPrimary) ?? persistedImages[0];
    const persistedImageUrl = primaryPersisted?.previewUrl ?? '';
    const persistedGallery = persistedImages.map((img) => img.previewUrl);
    const hasLocalPreviewOnly = images.some((img) => img.isLocalPreview);

    this.error.set('');
    this.imageError.set('');
    const id = this.editId();
    if (id) {
      this.catalog.updateProduct(id, {
        name: prodName,
        categoryId: category.id,
        categoryName: category.name,
        categorySlug: category.slug,
        brand: this.brand().trim(),
        modelNumber: this.modelNumber().trim(),
        sku: this.sku().trim(),
        shortDescription: desc,
        specs,
        price: Number(this.price()),
        discountPrice: this.discountPrice() ? Number(this.discountPrice()) : undefined,
        stock: Number(this.stock()),
        imageUrl: persistedImageUrl,
        gallery: persistedGallery,
        warranty: this.warranty().trim(),
      });
      this.success.set(
        hasLocalPreviewOnly
          ? 'Product updated. New local images are preview-only until backend upload API integration is added.'
          : 'Product updated successfully.',
      );
    } else {
      const sup = this.auth.currentSupplier();
      this.catalog.addProduct({
        name: prodName,
        categoryId: category.id,
        categoryName: category.name,
        categorySlug: category.slug,
        brand: this.brand().trim(),
        modelNumber: this.modelNumber().trim(),
        sku: this.sku().trim(),
        supplierId: sup?.id ?? 'sup-01',
        supplierName: sup?.businessName ?? 'Supplier',
        shortDescription: desc,
        specs,
        price: Number(this.price()),
        discountPrice: this.discountPrice() ? Number(this.discountPrice()) : undefined,
        stock: Number(this.stock()),
        imageUrl: persistedImageUrl,
        gallery: persistedGallery,
        warranty: this.warranty().trim(),
        pickupBranches: ['branch-colombo-01'],
        featured: false,
        active: false,
        approvalStatus: 'Pending',
      });
      this.success.set(
        hasLocalPreviewOnly
          ? 'Product submitted with Pending Approval status. Selected images are preview-only until backend upload API integration is added.'
          : 'Product submitted with Pending Approval status.',
      );
    }

    setTimeout(() => void this.router.navigate(['/supplier/products']), 700);
  }

  private isValidImageFile(file: File): boolean {
    const mime = file.type.toLowerCase();
    if (mime && ALLOWED_MIME_TYPES.has(mime)) {
      return true;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    return ALLOWED_EXTENSIONS.has(ext);
  }
}
