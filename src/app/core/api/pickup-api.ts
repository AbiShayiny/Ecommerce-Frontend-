import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';
export interface PickupDetails { orderId:string; supplierBusinessName:string; orderPaymentState:string; payment:{method:string;status:string;amountDue:number;currency:string;confirmedAtUtc:string|null}; pickupStatus:string; collectionLocation:{address:string;district:string}|null; instructions:string|null; eligibility:{canArriveForPickup:boolean;canConfirmCollection:boolean;reasonCodes:string[]}; readyAtUtc:string|null; collectedAtUtc:string|null; }
export interface PickupTransition { orderId:string; pickupStatus:string; readyAtUtc:string|null; collectedAtUtc:string|null; }
@Injectable({providedIn:'root'})
export class PickupApi {
 private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
 details(id:string) {return this.http.get<PickupDetails>(this.urls.resolve(`orders/${id}/pickup`));}
 ready(id:string) {return this.http.put<PickupTransition>(this.urls.resolve(`supplier/orders/${id}/pickup/ready`),null);}
 confirm(id:string) {return this.http.put<PickupTransition>(this.urls.resolve(`supplier/orders/${id}/pickup/confirm`),null);}
}
