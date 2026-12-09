import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface AdminOrder { orderId:string; buyerUserId:string; supplierId:number; total:number; currency:string; orderPaymentState:number|string; paymentMethod:number|string; paymentStatus:number|string|null; }
export interface AdminOrderPage { items:AdminOrder[]; page:number; pageSize:number; totalCount:number; }
export interface AdminOrderQuery { page:number; pageSize:number; orderId?:string; buyerUserId?:string; supplierId?:number; orderPaymentState?:string; paymentMethod?:string; paymentStatus?:string; }
@Injectable({providedIn:'root'})
export class AdminOrdersApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  list(query:AdminOrderQuery) { let params=new HttpParams(); for(const [key,value] of Object.entries(query)) if(value!=='' && value!=null) params=params.set(key,String(value)); return this.http.get<AdminOrderPage>(this.urls.resolve('admin/orders'),{params}); }
}
