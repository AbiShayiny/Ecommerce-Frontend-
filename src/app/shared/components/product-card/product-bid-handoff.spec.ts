import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/services/auth.service';
import { BuyerCartStore } from '../../../core/services/buyer-cart.store';
import { SavedProductsStore } from '../../../core/services/saved-products.store';
import { ProductCardComponent } from './product-card';

describe('product bid handoff',()=>{
  it('keeps the product through buyer sign-in and navigates after authentication',()=>{
    let signedIn=false;let callback:(()=>void)|undefined;
    TestBed.configureTestingModule({imports:[ProductCardComponent],providers:[provideRouter([]),{provide:BuyerCartStore,useValue:{}},{provide:SavedProductsStore,useValue:{isSaved:()=>false}},{provide:AuthService,useValue:{isBuyerSignedIn:()=>signedIn,session:()=>({status:signedIn?'authenticated':'unauthenticated'}),openGoogleSignIn:(fn:()=>void)=>callback=fn}}]});
    const router=TestBed.inject(Router), navigate=vi.spyOn(router,'navigate').mockResolvedValue(true);
    const fixture=TestBed.createComponent(ProductCardComponent);fixture.componentRef.setInput('product',{id:42,name:'Product',categoryId:2,price:25,isInStock:false,warrantyDurationMonths:0,createdAt:''});fixture.detectChanges();
    (fixture.nativeElement.querySelector('.bid-btn') as HTMLButtonElement).click();expect(callback).toBeDefined();expect(navigate).not.toHaveBeenCalled();
    signedIn=true;callback!();expect(navigate).toHaveBeenCalledWith(['/bidding'],{queryParams:{productId:42}});fixture.destroy();
  });
});
