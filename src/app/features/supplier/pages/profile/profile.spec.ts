import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AccountProfileService } from '../../../../core/services/account-profile.service';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { SupplierProfileComponent } from './profile';

describe('supplier profile integration', () => {
  it('loads authoritative collection values before editing and confirms the attested update once', () => {
    const version=signal(1), approved=signal(true);
    TestBed.configureTestingModule({imports:[SupplierProfileComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isApprovedSupplier:approved}}]});
    const fixture=TestBed.createComponent(SupplierProfileComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();
    http.expectOne(urls.resolve('supplier/profile')).flush({}, {headers:{ETag:'"AAAAAAAAAAA="'}});http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[]});http.expectOne(urls.resolve('categories')).flush([]);
    const c=fixture.componentInstance as any;c.loadCollection();const get=http.expectOne(urls.resolve('supplier/collection-information'));expect(get.request.method).toBe('GET');get.flush({collectionAddress:'Existing address',collectionDistrict:'Colombo',collectionInstructions:'Gate 2',collectionDetailsAttestedAtUtc:'2026-01-01T00:00:00Z',rowVersion:'AAAAAAAAAAA='},{headers:{ETag:'"AAAAAAAAAAA="'}});
    expect(c.collectionForm.collectionAddress).toBe('Existing address');c.collectionForm.collectionAddress='Updated address';c.collectionAttestation=true;c.prepareCollection();c.saveCollection();c.saveCollection();
    const put=http.expectOne(urls.resolve('supplier/collection-information'));expect(put.request.method).toBe('PUT');expect(put.request.headers.get('If-Match')).toBe('"AAAAAAAAAAA="');expect(put.request.body).toEqual({collectionAddress:'Updated address',collectionDistrict:'Colombo',collectionInstructions:'Gate 2',confirmsActualCollectionLocation:true});
    put.flush({collectionAddress:'Updated address',collectionDistrict:'Colombo',collectionInstructions:'Gate 2',collectionDetailsAttestedAtUtc:'2026-01-02T00:00:00Z',rowVersion:'AAAAAAABAAA='},{headers:{ETag:'"AAAAAAABAAA="'}});http.expectOne(urls.resolve('supplier/collection-information')).flush({collectionAddress:'Updated address',collectionDistrict:'Colombo',collectionInstructions:'Gate 2',collectionDetailsAttestedAtUtc:'2026-01-02T00:00:00Z',rowVersion:'AAAAAAABAAA='},{headers:{ETag:'"AAAAAAABAAA="'}});http.verify();fixture.destroy();
  });
  it('does not dispatch old profile or category confirmations after a same-role switch before effects', () => {
    const version = signal(1), approved = signal(true);
    TestBed.configureTestingModule({ imports: [SupplierProfileComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }] });
    const fixture = TestBed.createComponent(SupplierProfileComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl); fixture.detectChanges();
    http.expectOne(urls.resolve('supplier/profile')).flush({ businessName: 'Business', ownerContactName: 'Owner', phone: '123', district: 'Colombo', companyDescription: null, businessOfficialMail: 'business@example.invalid', businessAddress: 'Address', cityOrTown: 'City', ownerResidentialAddress: 'Residence' }, { headers: { ETag: '"AAAAAAAAAAA="' } });
    http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush([]);
    const c = fixture.componentInstance as any; c.prepare(); c.prepareCategories(); version.set(2); c.save(); c.saveCategories();
    expect(http.match(r => r.method !== 'GET')).toHaveLength(0); fixture.destroy(); http.verify();
  });
  it('requires loaded categories and rejects stale in-flight mutation responses', () => {
    const version = signal(1), approved = signal(true);
    TestBed.configureTestingModule({ imports: [SupplierProfileComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }] });
    const fixture = TestBed.createComponent(SupplierProfileComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl); fixture.detectChanges();
    const c = fixture.componentInstance as any; c.prepareCategories(); c.saveCategories(); http.expectNone(r => r.method === 'PUT');
    http.expectOne(urls.resolve('supplier/profile')).flush({}, { status: 404, statusText: 'Not Found' });
    http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush([]);
    c.prepareCategories(); c.saveCategories(); const mutation = http.expectOne(urls.resolve('supplier/categories'));
    version.set(2); mutation.flush(null); expect(c.message()).toBe(''); http.expectNone(r => r.method === 'GET');
    fixture.destroy(); http.verify();
  });
  it('preserves a Supplier draft through same-session access-token refresh', () => {
    const session = signal({ expiresAt: 1 }), version = 1;
    TestBed.configureTestingModule({ imports: [SupplierProfileComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: () => version, isApprovedSupplier: () => session().expiresAt > 0 } }] });
    const fixture = TestBed.createComponent(SupplierProfileComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl); fixture.detectChanges();
    http.expectOne(urls.resolve('supplier/profile')).flush({ businessName: 'Business', ownerContactName: 'Owner', phone: '123', district: 'Colombo', companyDescription: null, businessOfficialMail: 'business@example.invalid', businessAddress: 'Address', cityOrTown: 'City', ownerResidentialAddress: 'Residence' }, { headers: { ETag: '"AAAAAAAAAAA="' } });
    http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [] }); http.expectOne(urls.resolve('categories')).flush([]);
    const c = fixture.componentInstance as any; c.form.phone = '456'; c.prepare(); c.prepareCategories();
    session.set({ expiresAt: 2 }); fixture.detectChanges();
    expect(c.form.phone).toBe('456'); expect(c.confirmProfile()).toBe(true); expect(c.confirmCategories()).toBe(true); http.expectNone(r => r.method === 'GET');
    c.save(); const put = http.expectOne(urls.resolve('supplier/profile')); expect(put.request.headers.get('If-Match')).toBe('"AAAAAAAAAAA="'); put.flush({}, { status: 412, statusText: 'Precondition Failed' });
    fixture.destroy(); http.verify();
  });
  it('does not reconcile an old profile mutation after switching accounts', () => {
    const version = signal(1), approved = signal(true), invalidate = vi.fn();
    TestBed.configureTestingModule({ imports: [SupplierProfileComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }, { provide: AccountProfileService, useValue: { invalidateSupplier: invalidate } }] });
    const fixture = TestBed.createComponent(SupplierProfileComponent), http = TestBed.inject(HttpTestingController), urls = TestBed.inject(ApiUrl); fixture.detectChanges();
    http.expectOne(urls.resolve('supplier/profile')).flush({ businessName: 'Business', ownerContactName: 'Owner', phone: '123', district: 'Colombo', companyDescription: null, businessOfficialMail: 'business@example.invalid', businessAddress: 'Address', cityOrTown: 'City', ownerResidentialAddress: 'Residence' }, { headers: { ETag: '"AAAAAAAAAAA="' } });
    http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [] }); http.expectOne(urls.resolve('categories')).flush([]);
    const c = fixture.componentInstance as any; c.prepare(); c.save(); const mutation = http.expectOne(urls.resolve('supplier/profile'));
    version.set(2); mutation.flush({}); expect(c.message()).toBe(''); expect(invalidate).not.toHaveBeenCalled(); http.expectNone(r => r.method === 'GET');
    fixture.destroy(); http.verify();
  });
  it('loads assigned categories and saves only editable profile fields with the ETag, once', () => {
    const version = signal(1); const approved = signal(true);
    TestBed.configureTestingModule({ imports: [SupplierProfileComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }] });
    const fixture = TestBed.createComponent(SupplierProfileComponent); const http = TestBed.inject(HttpTestingController); const urls = TestBed.inject(ApiUrl); fixture.detectChanges();
    http.expectOne(urls.resolve('supplier/profile')).flush({ businessName: 'Example', ownerContactName: 'Owner', phone: '123', district: 'Colombo', companyDescription: null, businessOfficialMail: 'owner@example.invalid', businessAddress: 'Address', cityOrTown: 'City', ownerResidentialAddress: 'Residence' }, { headers: { ETag: '"AAAAAAAAAAA="' } });
    http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] });
    http.expectOne(urls.resolve('categories')).flush([{ id: 1, code: 'electronics', name: 'Electronics', description: null, parentId: null, parentCategoryId: null, isActive: true }, { id: 2, code: 'parts', name: 'Parts', description: null, parentId: 1, parentCategoryId: 1, isActive: true }, { id: 3, code: 'item', name: 'Item', description: null, parentId: 2, parentCategoryId: 2, isActive: true }]);
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Example'); expect(fixture.nativeElement.textContent).toContain('Item');
    const component = fixture.componentInstance as any; component.prepare(); component.save(); component.save();
    const put = http.expectOne(urls.resolve('supplier/profile')); expect(put.request.method).toBe('PUT'); expect(put.request.headers.get('If-Match')).toBe('"AAAAAAAAAAA="'); expect(put.request.body).toEqual({ phone: '123', district: 'Colombo', companyDescription: null, businessOfficialMail: 'owner@example.invalid', businessAddress: 'Address', cityOrTown: 'City', ownerResidentialAddress: 'Residence' });
    put.flush({}, { status: 412, statusText: 'Precondition Failed' }); expect(component.error()).toContain('changed elsewhere'); expect(component.profile().businessName).toBe('Example');
    component.prepareCategories(); component.saveCategories(); component.saveCategories(); const categoryPut = http.expectOne(urls.resolve('supplier/categories')); expect(categoryPut.request.body).toEqual({ categoryIds: [3] }); categoryPut.flush(null); http.expectOne(urls.resolve('supplier/categories')).flush({ categoryIds: [3] }); http.expectOne(urls.resolve('categories')).flush([]);
    http.verify(); fixture.destroy();
  });
  it('discards responses when the supplier session changes', () => {
    const version = signal(1); const approved = signal(true);
    TestBed.configureTestingModule({ imports: [SupplierProfileComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { sessionVersion: version, isApprovedSupplier: approved } }] });
    const fixture = TestBed.createComponent(SupplierProfileComponent); const http = TestBed.inject(HttpTestingController); const urls = TestBed.inject(ApiUrl); fixture.detectChanges();
    const old = http.expectOne(urls.resolve('supplier/profile')); const categories = http.expectOne(urls.resolve('supplier/categories')); const all = http.expectOne(urls.resolve('categories'));
    approved.set(false); version.set(2); fixture.detectChanges(); old.flush({ businessName: 'Old account' }, { headers: { ETag: '"AAAAAAAAAAA="' } }); categories.flush({ categoryIds: [3] }); all.flush([]);
    expect(fixture.nativeElement.textContent).not.toContain('Old account'); http.verify(); fixture.destroy();
  });
});

it('updates the account summary only after a successful profile update and authoritative reload', () => {
  const version=signal(1),approved=signal(true); const accept=vi.fn();
  TestBed.configureTestingModule({imports:[SupplierProfileComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isApprovedSupplier:approved}},{provide:AccountProfileService,useValue:{acceptSupplierProfile:accept,invalidateSupplier:vi.fn()}}]});
  const fixture=TestBed.createComponent(SupplierProfileComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); fixture.detectChanges();
  const p={businessName:'Business',ownerContactName:'Owner',phone:'123',district:'Colombo',companyDescription:null,businessOfficialMail:'business@example.invalid',businessAddress:'Address',cityOrTown:'City',ownerResidentialAddress:'Residence'};
  http.expectOne(urls.resolve('supplier/profile')).flush(p,{headers:{ETag:'"AAAAAAAAAAA="'}}); http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[]}); http.expectOne(urls.resolve('categories')).flush([]);
  const c=fixture.componentInstance as any; c.prepare(); c.save(); http.expectOne(urls.resolve('supplier/profile')).flush(p,{headers:{ETag:'"AAAAAAAAAAB="'}}); expect(accept).not.toHaveBeenCalled(); http.expectOne(urls.resolve('supplier/profile')).flush({...p,businessOfficialMail:'updated@example.invalid'},{headers:{ETag:'"AAAAAAAAAAB="'}}); expect(accept).toHaveBeenCalledWith(1,expect.objectContaining({businessOfficialMail:'updated@example.invalid'})); http.verify(); fixture.destroy();
});

it('requires an authoritative reload after a missing precondition or uncertain update', () => {
  const version=signal(1),approved=signal(true); TestBed.configureTestingModule({imports:[SupplierProfileComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isApprovedSupplier:approved}}]});
  const fixture=TestBed.createComponent(SupplierProfileComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); fixture.detectChanges(); const p={businessName:'Business',ownerContactName:'Owner',phone:'123',district:'Colombo',companyDescription:null,businessOfficialMail:'business@example.invalid',businessAddress:'Address',cityOrTown:'City',ownerResidentialAddress:'Residence'};
  http.expectOne(urls.resolve('supplier/profile')).flush(p,{headers:{ETag:'"AAAAAAAAAAA="'}}); http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[]}); http.expectOne(urls.resolve('categories')).flush([]); const c=fixture.componentInstance as any;
  c.prepare(); c.save(); http.expectOne(urls.resolve('supplier/profile')).flush({}, {status:428,statusText:'Precondition Required'}); expect(c.error()).toContain('version is required'); expect(c.canSaveProfile()).toBe(false); c.prepare(); c.save(); http.expectNone(urls.resolve('supplier/profile'));
  c.load(); http.expectOne(urls.resolve('supplier/profile')).flush(p,{headers:{ETag:'"AAAAAAAAAAA="'}}); c.prepare(); c.save(); http.expectOne(urls.resolve('supplier/profile')).flush({}, {status:503,statusText:'Unavailable'}); expect(c.canSaveProfile()).toBe(false); expect(c.error()).toContain('Reload'); http.verify(); fixture.destroy();
});

it('allows replacing assigned categories with an empty set', () => {
  const version=signal(1),approved=signal(true); TestBed.configureTestingModule({imports:[SupplierProfileComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isApprovedSupplier:approved}}]}); const fixture=TestBed.createComponent(SupplierProfileComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl); fixture.detectChanges();
  http.expectOne(urls.resolve('supplier/profile')).flush({}, {status:404,statusText:'Not Found'}); http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[3]}); http.expectOne(urls.resolve('categories')).flush([]); const c=fixture.componentInstance as any; c.toggle(3,false); c.prepareCategories(); c.saveCategories(); const req=http.expectOne(urls.resolve('supplier/categories')); expect(req.request.body).toEqual({categoryIds:[]}); req.flush(null); http.expectOne(urls.resolve('supplier/categories')).flush({categoryIds:[]}); http.expectOne(urls.resolve('categories')).flush([]); expect(c.assigned()).toEqual([]); http.verify(); fixture.destroy();
});
