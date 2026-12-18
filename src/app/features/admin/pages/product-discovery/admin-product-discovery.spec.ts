import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiUrl } from '../../../../core/api/api-url';
import { AdminProductDiscoveryComponent } from './admin-product-discovery';
import { AdminShellComponent } from '../../admin-shell';
import { AuthService } from '../../../../core/services/auth.service';
import { AccountProfileService } from '../../../../core/services/account-profile.service';

describe('private product discovery availability', () => {
  it('loads a product page and supports pagination and filters', () => {
    TestBed.configureTestingModule({imports:[AdminProductDiscoveryComponent],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:()=>1,isAdminSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(AdminProductDiscoveryComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading products');
    http.expectOne(r=>r.url===urls.resolve('admin/products') && r.params.get('page')==='1').flush({items:[{productId:1,productName:'Example',categoryId:2,supplierId:3,price:10,stockQuantity:4,productStatus:'Draft',moderationStatus:'Active',suspensionReason:null}],page:1,pageSize:25,totalCount:26,totalPages:2,hasPreviousPage:false,hasNextPage:true});
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Example');
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/admin/products');
    const component=fixture.componentInstance; component.productStatus='Published'; component.moderationStatus='Suspended'; component.search='  camera  '; component.load(2);
    http.expectOne(r=>r.url===urls.resolve('admin/products') && r.params.get('page')==='2' && r.params.get('pageSize')==='25' && r.params.get('productStatus')==='Published' && r.params.get('moderationStatus')==='Suspended' && r.params.get('search')==='camera').flush({items:[],page:2,pageSize:25,totalCount:0,totalPages:0,hasPreviousPage:true,hasNextPage:false});
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('No products match');
    component.load(1); http.expectOne(r=>r.url===urls.resolve('admin/products')).flush('failure',{status:500,statusText:'Error'});
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('unavailable'); http.verify();fixture.destroy();
  });
  it('keeps supported image moderation navigation and excludes unsupported links', () => {
    TestBed.configureTestingModule({imports:[AdminShellComponent],providers:[provideRouter([]),{provide:AuthService,useValue:{isAdminSignedIn:()=>true}},{provide:AccountProfileService,useValue:{profile:()=>null,status:()=> 'unavailable'}}]});
    const fixture=TestBed.createComponent(AdminShellComponent);fixture.detectChanges();
    const text=fixture.nativeElement.textContent as string;
    expect(text).toContain('Image Moderation Discovery');expect(text).toContain('Product Approvals');
    expect(text).not.toContain('Product Moderation Discovery');expect(text).not.toContain('Reverse Bidding');fixture.destroy();
  });
});
