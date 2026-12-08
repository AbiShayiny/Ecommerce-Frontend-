import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface SupplierOrderSummary { orderId:string; total:number; currency:string; orderPaymentState:number|string; paymentMethod:number|string; paymentStatus:number|string|null; createdAtUtc:string|null; fulfillmentProgress:string; preparingAtUtc:string|null; readyAtUtc:string|null; collectedAtUtc:string|null; }
export interface SupplierOrderPage { items:SupplierOrderSummary[]; page:number; pageSize:number; totalCount:number; totalPages:number; }
export interface SupplierOrderProgress { orderId:string; fulfillmentProgress:string; preparingAtUtc:string; }
@Injectable({providedIn:'root'})
export class SupplierOrdersApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  list(query:Record<string,string|number>) {let params=new HttpParams();for(const [key,value] of Object.entries(query))if(value!==''&&value!=null)params=params.set(key,String(value));return this.http.get<SupplierOrderPage>(this.urls.resolve('supplier/orders'),{params});}
  prepare(id:string) {return this.http.put<SupplierOrderProgress>(this.urls.resolve(`supplier/orders/${id}/progress`),{progress:'Preparing'});}
}
