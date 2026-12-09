import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from '../../../../core/api/api-auth.interceptor';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService, SessionState } from '../../../../core/services/auth.service';
import { SupplierDocumentPreviewComponent } from './supplier-document-preview';

describe('Supplier private document preview', () => {
  afterEach(() => vi.restoreAllMocks());
  function setup() {
    const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 });
    let generation = 1;
    const auth = { session, sessionVersion: () => generation, isAdminSignedIn: () => session().status === 'authenticated' && (session() as any).role === 'Admin', invalidate: vi.fn() };
    TestBed.configureTestingModule({ imports: [SupplierDocumentPreviewComponent], providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: auth }] });
    TestBed.inject(ApiAccessToken).set('synthetic-token');
    const http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), fixture = TestBed.createComponent(SupplierDocumentPreviewComponent);
    fixture.componentRef.setInput('supplierId', 42); fixture.detectChanges();
    return { session, nextGeneration: () => generation++, http, urls, fixture, component: fixture.componentInstance as any };
  }
  it('hides stale content and refuses retrieval immediately after same-role authority changes', () => {
    URL.createObjectURL=vi.fn().mockReturnValue('blob:old'); URL.revokeObjectURL=vi.fn();
    const {http,urls,fixture,component,session,nextGeneration}=setup(); component.open('NicFront'); http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront')).flush(new Blob(['x'],{type:'image/png'}));
    nextGeneration(); session.set({status:'authenticated',role:'Admin',userId:'other',expiresAt:Date.now()+60000}); expect(component.visibleUrl()).toBeNull(); component.open('NicBack'); http.expectNone(urls.resolve('admin/suppliers/42/documents/NicBack')); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:old'); fixture.destroy(); http.verify();
  });
  it('does not create an object URL for a response from an obsolete session', () => {
    URL.createObjectURL=vi.fn().mockReturnValue('blob:private'); URL.revokeObjectURL=vi.fn();
    const {http,urls,fixture,component,session,nextGeneration}=setup(); component.open('NicFront'); const request=http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront'));
    nextGeneration(); session.set({status:'authenticated',role:'Admin',userId:'other',expiresAt:Date.now()+60000}); request.flush(new Blob(['x'],{type:'image/png'}));
    expect(URL.createObjectURL).not.toHaveBeenCalled(); expect(component.visibleUrl()).toBeNull(); fixture.destroy(); http.verify();
  });
  it('loads authenticated JPEG and PNG previews and revokes URLs on change and close', () => {
    URL.createObjectURL = vi.fn().mockReturnValueOnce('blob:front').mockReturnValueOnce('blob:back'); URL.revokeObjectURL = vi.fn();
    const { http, urls, fixture, component } = setup();
    fixture.nativeElement.querySelector('button').click(); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Loading private document');
    const front = http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront'));
    expect(front.request.method).toBe('GET'); expect(front.request.responseType).toBe('blob'); expect(front.request.headers.get('Authorization')).toBe('Bearer synthetic-token'); expect(front.request.withCredentials).toBe(false);
    front.flush(new Blob(['synthetic'], { type: 'image/jpeg' })); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe('blob:front');
    component.open('NicBack'); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:front');
    http.expectOne(urls.resolve('admin/suppliers/42/documents/NicBack')).flush(new Blob(['synthetic'], { type: 'image/png' })); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('NIC back');
    component.close(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:back'); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('img')).toBeNull(); fixture.destroy(); http.verify();
  });
  it('rejects unsupported content, handles unavailable documents and allows retry', () => {
    URL.createObjectURL = vi.fn(); URL.revokeObjectURL = vi.fn();
    const { http, urls, fixture, component } = setup(); component.open('NicFront');
    http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront')).flush(new Blob(['synthetic'], { type: 'image/svg+xml' })); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('not a supported image'); expect(URL.createObjectURL).not.toHaveBeenCalled();
    component.open('NicFront'); http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront')).flush(new Blob([]), { status: 409, statusText: 'Conflict' }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('not available for review'); expect(fixture.nativeElement.textContent).toContain('Retry');
    component.open('NicBack'); http.expectOne(urls.resolve('admin/suppliers/42/documents/NicBack')).flush(new Blob([]), { status: 403, statusText: 'Forbidden' }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('not authorized'); fixture.destroy(); http.verify();
  });
  it('cancels pending loads on supplier or session changes and revokes visible content on invalidation and destroy', () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:private'); URL.revokeObjectURL = vi.fn();
    const { http, urls, fixture, component, session, nextGeneration } = setup();
    component.open('NicFront'); const stale = http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront'));
    fixture.componentRef.setInput('supplierId', 43); fixture.detectChanges(); expect(stale.cancelled).toBe(true);
    component.open('NicBack'); http.expectOne(urls.resolve('admin/suppliers/43/documents/NicBack')).flush(new Blob(['synthetic'], { type: 'image/png' })); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('img')).not.toBeNull();
    nextGeneration(); session.set({ status: 'invalidated' }); fixture.detectChanges(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private'); expect(fixture.nativeElement.querySelector('img')).toBeNull();
    component.open('NicFront'); http.expectNone(urls.resolve('admin/suppliers/43/documents/NicFront')); fixture.destroy(); http.verify();
  });
  it('revokes an open preview when the component is destroyed', () => {
    URL.createObjectURL = vi.fn().mockReturnValue('blob:destroyed'); URL.revokeObjectURL = vi.fn();
    const { http, urls, fixture, component } = setup(); component.open('NicFront');
    http.expectOne(urls.resolve('admin/suppliers/42/documents/NicFront')).flush(new Blob(['synthetic'], { type: 'image/jpeg' }));
    fixture.destroy(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:destroyed'); http.verify();
  });
});
