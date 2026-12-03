import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FooterComponent } from './footer';

describe('FooterComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FooterComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders navigation links and opens/closes Privacy Policy and Terms modals', () => {
    const fixture = TestBed.createComponent(FooterComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Products');
    expect(el.textContent).toContain('Categories');
    expect(el.textContent).toContain('My Orders');
    expect(el.textContent).toContain('Supplier Portal');
    expect(el.textContent).toContain('support@bidlify.lk');

    const buttons = Array.from(el.querySelectorAll('.footer-link-btn')) as HTMLButtonElement[];
    const privacyBtn = buttons.find((b) => b.textContent?.includes('Privacy Policy'))!;
    privacyBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.legal-modal')?.textContent).toContain('BIDLIFY Privacy Policy');

    (el.querySelector('.legal-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.legal-modal')).toBeNull();
  });
});

