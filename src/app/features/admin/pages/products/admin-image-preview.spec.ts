import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from '../../../../core/api/api-auth.interceptor';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService, SessionState } from '../../../../core/services/auth.service';
import { AdminImagePreviewComponent } from './admin-image-preview';
describe('Admin private product image preview', () => {
  it('hides old content and refuses stale retrieval before reset effects', () => {
    URL.createObjectURL=vi.fn().mockReturnValue('blob:old'); URL.revokeObjectURL=vi.fn();
    const session=signal<SessionState>({status:'authenticated',role:'Admin',userId:'a',expiresAt:Date.now()+60000}); let version=1;
    TestBed.configureTestingModule({imports:[AdminImagePreviewComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>version,isAdminSignedIn:()=>session().status==='authenticated'}}]});
    const fixture=TestBed.createComponent(AdminImagePreviewComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),c=fixture.componentInstance as any;
    fixture.componentRef.setInput('productId',42); fixture.componentRef.setInput('imageId',7); fixture.detectChanges(); c.open(); http.expectOne(urls.resolve('admin/products/images/42/images/7')).flush(new Blob(['x'],{type:'image/png'}));
    version++; session.set({status:'authenticated',role:'Admin',userId:'b',expiresAt:Date.now()+60000}); expect(c.visibleUrl()).toBeNull(); c.open(); http.expectNone(urls.resolve('admin/products/images/42/images/7')); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:old'); fixture.destroy(); http.verify();
  });
  it('authenticates blob requests, checks type, and cleans up on replacement, session change and destruction', () => {
    URL.createObjectURL = vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second'); URL.revokeObjectURL = vi.fn();
    const session = signal<SessionState>({ status: 'authenticated', role: 'Admin', userId: 'admin', expiresAt: Date.now() + 60000 }); let version = 1;
    TestBed.configureTestingModule({ imports: [AdminImagePreviewComponent], providers: [provideHttpClient(withInterceptors([apiAuthInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: { session, sessionVersion: () => version, isAdminSignedIn: () => session().status === 'authenticated', invalidate: vi.fn() } }] });
    TestBed.inject(ApiAccessToken).set('synthetic-token'); const http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl), fixture = TestBed.createComponent(AdminImagePreviewComponent), c = fixture.componentInstance as any;
    fixture.componentRef.setInput('productId', 42); fixture.componentRef.setInput('imageId', 7); fixture.detectChanges(); fixture.nativeElement.querySelector('button').click();
    const request = http.expectOne(urls.resolve('admin/products/images/42/images/7')); expect(request.request.headers.get('Authorization')).toBe('Bearer synthetic-token'); expect(request.request.responseType).toBe('blob'); expect(request.request.withCredentials).toBe(false); request.flush(new Blob(['synthetic'], { type: 'image/jpeg' })); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe('blob:first');
    c.open(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:first'); const stale = http.expectOne(urls.resolve('admin/products/images/42/images/7')); fixture.componentRef.setInput('imageId', 8); fixture.detectChanges(); expect(stale.cancelled).toBe(true);
    c.open(); http.expectOne(urls.resolve('admin/products/images/42/images/8')).flush(new Blob(['synthetic'], { type: 'image/svg+xml' })); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('not a supported image');
    c.open(); http.expectOne(urls.resolve('admin/products/images/42/images/8')).flush(new Blob([]), { status: 404, statusText: 'Not Found' }); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Image not found');
    c.open(); http.expectOne(urls.resolve('admin/products/images/42/images/8')).flush(new Blob(['synthetic'], { type: 'image/png' })); fixture.detectChanges(); version++; session.set({ status: 'invalidated' }); fixture.detectChanges(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:second'); expect(fixture.nativeElement.querySelector('img')).toBeNull(); fixture.destroy(); http.verify();
  });
});
