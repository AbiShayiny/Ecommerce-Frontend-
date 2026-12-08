import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface BuyerOrderSummary { orderId:string; supplierBusinessName:string; total:number; currency:string; orderPaymentState:number|string; paymentMethod:number|string; paymentStatus:number|string|null; createdAtUtc:string|null; fulfillmentProgress:string; preparingAtUtc:string|null; readyAtUtc:string|null; collectedAtUtc:string|null; }
export interface BuyerOrderPage { items:BuyerOrderSummary[]; page:number; pageSize:number; totalCount:number; totalPages:number; }
export interface BuyerOrderItem { productId:number; productName:string; quantity:number; unitPrice:number; lineTotal:number; }
export interface BuyerOrderDetail { orderId:string; supplierId:number; supplierBusinessName:string; orderPaymentState:number|string; total:number; currency:string; payment:{method:number|string;status:number|string;amountDue:number;confirmedAtUtc:string|null}|null; items:BuyerOrderItem[]; createdAtUtc:string|null; fulfillmentProgress:string; preparingAtUtc:string|null; readyAtUtc:string|null; collectedAtUtc:string|null; paymentInstructions:{message:string;referenceSubmissionPath:string|null}|null; }
export function validOrderId(id:string):boolean { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) && id !== '00000000-0000-0000-0000-000000000000'; }
export function orderPaymentState(value:number|string):string { return ({'1':'Awaiting payment','2':'Payment confirmed','AwaitingPayment':'Awaiting payment','PaymentConfirmed':'Payment confirmed'} as Record<string,string>)[String(value)] ?? 'Unknown'; }
export function paymentMethod(value:number|string):string { return ({'1':'Online payment and collect','2':'Pay on collection','OnlinePaymentAndCollect':'Online payment and collect','PayOnCollection':'Pay on collection'} as Record<string,string>)[String(value)] ?? 'Unknown'; }
export function paymentStatus(value:number|string|null):string { return ({'1':'Unpaid','2':'Pending supplier verification','3':'Paid','Unpaid':'Unpaid','PendingSupplierVerification':'Pending supplier verification','Paid':'Paid'} as Record<string,string>)[String(value)] ?? 'Unavailable'; }
@Injectable({providedIn:'root'})
export class BuyerOrdersApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  list(query:Record<string,string|number>) { let params=new HttpParams(); for(const [key,value] of Object.entries(query)) if(value!=='' && value!=null) params=params.set(key,String(value)); return this.http.get<BuyerOrderPage>(this.urls.resolve('orders'),{params}); }
  detail(id:string) { return this.http.get<BuyerOrderDetail>(this.urls.resolve(`orders/${id}`)); }
}
