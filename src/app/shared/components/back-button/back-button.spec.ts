import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { NavigationHistoryService } from '../../../core/services/navigation-history.service';
import { HomeComponent } from '../../../features/buyer/pages/home/home';
import { BackButtonComponent } from './back-button';

describe('BackButtonComponent', () => {
  it('renders left-arrow icon and "Back" label by default', () => {
    TestBed.configureTestingModule({
      imports: [BackButtonComponent],
      providers: [provideRouter([])],
    });

    const fixture = TestBed.createComponent(BackButtonComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector('button.bidlify-back-btn');
    expect(btn).toBeTruthy();
    expect(btn?.querySelector('svg.back-icon')).toBeTruthy();
    expect(btn?.textContent?.trim()).toBe('Back');
  });

  it('applies on-dark class when variant is "on-dark"', () => {
    TestBed.configureTestingModule({
      imports: [BackButtonComponent],
      providers: [provideRouter([])],
    });

    const fixture = TestBed.createComponent(BackButtonComponent);
    fixture.componentRef.setInput('variant', 'on-dark');
    fixture.detectChanges();

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button.bidlify-back-btn');
    expect(btn?.classList.contains('is-on-dark')).toBe(true);
  });

  it('delegates click to NavigationHistoryService.goBack with optional fallback', () => {
    TestBed.configureTestingModule({
      imports: [BackButtonComponent],
      providers: [provideRouter([])],
    });

    const navHistory = TestBed.inject(NavigationHistoryService);
    const spy = vi.spyOn(navHistory, 'goBack').mockImplementation(() => {});

    const fixture = TestBed.createComponent(BackButtonComponent);
    fixture.componentRef.setInput('fallback', '/supplier/dashboard');
    fixture.detectChanges();

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    btn.click();

    expect(spy).toHaveBeenCalledWith('/supplier/dashboard');
  });

  it('does not render BackButtonComponent on the Landing Page (HomeComponent)', () => {
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([])],
    });

    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-back-button')).toBeNull();
  });
});

