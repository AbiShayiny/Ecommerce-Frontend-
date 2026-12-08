import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface CartImage { id:number; imageUrl:string|null; displayOrder:number; isCoverImage:boolean; }
export interface BuyerCartItem { productId:number; productName:string; image:CartImage|null; unitPrice:number; quantity:number; availableStock:number; isAvailable:boolean; supplierId:number; supplierBusinessName:string|null; lineTotal:number; }
export interface BuyerCart { items:BuyerCartItem[]; totalQuantity:number; cartTotal:number; currency:string; }
export interface CartMutationItem { productId:number; quantity:number; unitPrice:number; lineTotal:number; }
@Injectable({providedIn:'root'})
export class BuyerCartApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  get() { return this.http.get<BuyerCart>(this.urls.resolve('cart')); }
  add(productId:number,quantity:number) { return this.http.post<CartMutationItem>(this.urls.resolve('cart/items'),{productId,quantity}); }
  update(productId:number,quantity:number) { return this.http.put<CartMutationItem>(this.urls.resolve(`cart/items/${productId}`),{quantity}); }
  remove(productId:number) { return this.http.delete<void>(this.urls.resolve(`cart/items/${productId}`)); }
}
