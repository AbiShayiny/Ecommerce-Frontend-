import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { CatalogService } from '../../../../core/services/catalog.service';
import { MAX_IMAGE_SIZE_BYTES, ProductFormComponent } from './product-form';

describe('ProductFormComponent (Image Upload)', () => {
  let catalog: CatalogService;

  beforeEach(async () => {
    vi.restoreAllMocks();
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        value: () => 'blob:mock-preview-1',
      });
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        value: () => undefined,
      });
    }

    await TestBed.configureTestingModule({
      imports: [ProductFormComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    catalog = TestBed.inject(CatalogService);
  });

  function dispatchFiles(input: HTMLInputElement, files: File[]): void {
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: files,
    });
    input.dispatchEvent(new Event('change'));
  }

  it('replaces the manual image URL input with centered Upload Product Images Gallery and Camera controls', () => {
    const fixture = TestBed.createComponent(ProductFormComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('#pf-img')).toBeNull();
    expect(el.querySelector('.upload-heading')?.textContent?.trim()).toBe('Upload Product Images');
    expect(el.querySelector('.upload-subtitle')?.textContent?.trim()).toBe(
      'Choose from gallery or take a photo',
    );
    expect(el.querySelector('.upload-btn-gallery svg')).not.toBeNull();
    expect(el.querySelector('.upload-btn-camera svg')).not.toBeNull();

    const galleryInput = el.querySelector('#pf-gallery-input') as HTMLInputElement | null;
    const cameraInput = el.querySelector('#pf-camera-input') as HTMLInputElement | null;
    expect(galleryInput).not.toBeNull();
    expect(galleryInput?.multiple).toBe(true);
    expect(galleryInput?.accept).toContain('image/webp');
    expect(cameraInput).not.toBeNull();
    expect(cameraInput?.getAttribute('capture')).toBe('environment');
  });

  it('previews multiple valid images, supports primary selection and removal, and revokes object URLs', () => {
    let counter = 0;
    const createSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:http://localhost/preview-${++counter}`);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    const fixture = TestBed.createComponent(ProductFormComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const galleryInput = el.querySelector('#pf-gallery-input') as HTMLInputElement;
    const f1 = new File(['a'], 'front.jpg', { type: 'image/jpeg' });
    const f2 = new File(['b'], 'side.webp', { type: 'image/webp' });
    dispatchFiles(galleryInput, [f1, f2]);
    fixture.detectChanges();

    expect(createSpy).toHaveBeenCalledTimes(2);
    const cards = el.querySelectorAll('.preview-card');
    expect(cards.length).toBe(2);
    expect(cards[0].classList.contains('is-primary')).toBe(true);
    expect(cards[1].classList.contains('is-primary')).toBe(false);

    const setPrimaryBtn = cards[1].querySelector('.set-primary-btn') as HTMLButtonElement;
    setPrimaryBtn.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.preview-card')[1].classList.contains('is-primary')).toBe(true);

    const removeBtn = el.querySelectorAll('.preview-card')[1].querySelector('.remove-img-btn') as HTMLButtonElement;
    removeBtn.click();
    fixture.detectChanges();

    expect(revokeSpy).toHaveBeenCalledWith('blob:http://localhost/preview-2');
    expect(el.querySelectorAll('.preview-card').length).toBe(1);
    expect(el.querySelectorAll('.preview-card')[0].classList.contains('is-primary')).toBe(true);
  });

  it('validates unsupported file format and oversized files with clear error messages', () => {
    const fixture = TestBed.createComponent(ProductFormComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const galleryInput = el.querySelector('#pf-gallery-input') as HTMLInputElement;

    const badType = new File(['x'], 'manual.pdf', { type: 'application/pdf' });
    dispatchFiles(galleryInput, [badType]);
    fixture.detectChanges();
    expect(el.querySelector('.upload-error')?.textContent).toContain('JPG, JPEG, PNG, or WEBP');
    expect(el.querySelectorAll('.preview-card').length).toBe(0);

    const oversized = new File([new Uint8Array(MAX_IMAGE_SIZE_BYTES + 1)], 'huge.png', {
      type: 'image/png',
    });
    dispatchFiles(galleryInput, [oversized]);
    fixture.detectChanges();
    expect(el.querySelector('.upload-error')?.textContent).toContain('5 MB');
    expect(el.querySelectorAll('.preview-card').length).toBe(0);
  });

  it('requires at least one image and does not store blob URLs as permanent product URLs', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:http://localhost/local-only');
    const addSpy = vi.spyOn(catalog, 'addProduct');

    const fixture = TestBed.createComponent(ProductFormComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('#pf-name') as HTMLInputElement).value = 'ASUS ROG Zephyrus G14';
    el.querySelector('#pf-name')?.dispatchEvent(new Event('input'));
    (el.querySelector('#pf-brand') as HTMLInputElement).value = 'ASUS';
    el.querySelector('#pf-brand')?.dispatchEvent(new Event('input'));
    (el.querySelector('#pf-sku') as HTMLInputElement).value = 'ASUS-G14-01';
    el.querySelector('#pf-sku')?.dispatchEvent(new Event('input'));
    (el.querySelector('#pf-price') as HTMLInputElement).value = '420000';
    el.querySelector('#pf-price')?.dispatchEvent(new Event('input'));
    (el.querySelector('#pf-desc') as HTMLTextAreaElement).value = '14-inch OLED gaming laptop';
    el.querySelector('#pf-desc')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();

    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(addSpy).not.toHaveBeenCalled();
    expect(el.querySelector('.upload-error')?.textContent).toContain('at least one product image');

    const galleryInput = el.querySelector('#pf-gallery-input') as HTMLInputElement;
    dispatchFiles(galleryInput, [new File(['img'], 'laptop.png', { type: 'image/png' })]);
    fixture.detectChanges();

    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(addSpy).toHaveBeenCalledTimes(1);
    const submitted = addSpy.mock.calls[0][0];
    expect(submitted.imageUrl).not.toContain('blob:');
    expect(submitted.gallery).toEqual([]);
  });
});

