import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface SupplierOrderSummary { orderId:string; total:number; currency:string; orderPaymentState:number|string; paymentMethod:number|string; paymentStatus:number|string|null; createdAtUtc:string|null; fulfillmentProgress:string; preparingAtUtc:string|null; readyAtUtc:string|null; collectedAtUtc:string|null; }
export interface SupplierOrderPage { items:SupplierOrderSummary[]; page:number; pageSize:number; totalCount:number; totalPages:number; }
export interface SupplierOrderDetails { orderId:string; orderPaymentState:number|string; total:number; currency:string; payment:{method:number|string;status:number|string;amountDue:number;confirmedAtUtc:string|null}|null; items:{productId:number;productName:string;quantity:number;unitPrice:number;lineTotal:number}[]; createdAtUtc:string|null; fulfillmentProgress:string; preparingAtUtc:string|null; readyAtUtc:string|null; collectedAtUtc:string|null; }
export interface SupplierOrderProgress { orderId:string; fulfillmentProgress:string; preparingAtUtc:string; }
@Injectable({providedIn:'root'})
export class SupplierOrdersApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  list(query:Record<string,string|number>) {let params=new HttpParams();for(const [key,value] of Object.entries(query))if(value!==''&&value!=null)params=params.set(key,String(value));return this.http.get<SupplierOrderPage>(this.urls.resolve('supplier/orders'),{params});}
  detail(id:string) {return this.http.get<SupplierOrderDetails>(this.urls.resolve(`supplier/orders/${id}`));}
  prepare(id:string) {return this.http.put<SupplierOrderProgress>(this.urls.resolve(`supplier/orders/${id}/progress`),{progress:'Preparing'});}
}
