import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface PaymentResponse { orderId:string; method:number|string; status:number|string; amountDue:number; currency:string; confirmedAtUtc:string|null; }
@Injectable({providedIn:'root'})
export class PaymentApi {
 private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
 submitReference(id:string,transactionReference:string){return this.http.put<PaymentResponse>(this.urls.resolve(`orders/${id}/payment/submission`),{transactionReference});}
 confirm(id:string,fundsReceived:boolean,receivedAmount:number){return this.http.post<PaymentResponse>(this.urls.resolve(`supplier/orders/${id}/payment/confirm`),{fundsReceived,receivedAmount});}
}
