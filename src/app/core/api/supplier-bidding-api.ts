import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
import { validOperationId } from '../services/operation-recovery';

export interface SupplierOpportunitySummary { id:string; title:string; startAtUtc:string|null; endAtUtc:string|null; itemCount:number; applicableItemCount:number; }
export interface SupplierOpportunityDetail { request:SupplierOpportunitySummary; targetBudget:number|null; items:{id:string;categoryId:number;referenceProductId:number|null;productName:string;quantity:number;specifications:string;targetBudget:number|null;canQuote:boolean}[]; ownBid:SupplierBid|null; }
export interface SupplierBidItem { id:string; biddingRequestItemId:string; productId:number; quantity:number; unitPrice:number; lineTotal:number; warrantyMonths:number; deliveryDays:number; specifications:string|null; terms:string|null; }
export interface SupplierBid { id:string; biddingRequestId:string; requestTitle:string; requestDeadlineUtc:string|null; requestStatus:string; status:string; totalAmount:number; terms:string|null; createdAtUtc:string; updatedAtUtc:string; withdrawnAtUtc:string|null; withdrawalReason:string|null; revisionNumber:number; rowVersion:string; items:SupplierBidItem[]; }
export interface SupplierBiddingPage<T> { items:T[]; page:number; pageSize:number; totalCount:number; }
export interface SupplierBidItemInput { biddingRequestItemId:string; productId:number; quantity:number; unitPrice:number; warrantyMonths:number; deliveryDays:number; specifications:string|null; terms:string|null; }
export interface SaveSupplierBid { items:SupplierBidItemInput[]; rowVersion?:string; terms:string|null; revisionReason:string|null; }
export interface SubmitSupplierOfferRequest extends SaveSupplierBid { operationId:string; }
export type SubmitSupplierOfferResponse = SupplierBid;
export interface ReviseSupplierOfferInput extends SaveSupplierBid { rowVersion:string; }
export interface ReviseSupplierOfferRequest extends SaveSupplierBid { operationId:string; }
export type ReviseSupplierOfferResponse = SupplierBid;
export interface WithdrawSupplierBid { rowVersion:string; reason:string; }
export interface WithdrawSupplierOfferRequest extends WithdrawSupplierBid { operationId:string; }
export type WithdrawSupplierOfferResponse = SupplierBid;
export interface SupplierRankingFeedback { supplierBidId:string; biddingRequestId:string; feedbackAvailable:boolean; message:string; itemFeedback:{biddingRequestItemId:string;offeredProductName:string;feedback:{feedbackAvailable:boolean;message:string}}[]; improvementSuggestions:string[]; explanation:string; }

@Injectable({providedIn:'root'})
export class SupplierBiddingApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  opportunities(page=1,categoryId?:number){let params=new HttpParams().set('page',page).set('pageSize',25);if(categoryId)params=params.set('categoryId',categoryId);return this.http.get<SupplierBiddingPage<SupplierOpportunitySummary>>(this.urls.resolve('supplier/bidding/requests/v2'),{params});}
  opportunity(id:string){return this.http.get<SupplierOpportunityDetail>(this.urls.resolve(`supplier/bidding/requests/v2/${encodeURIComponent(id)}`));}
  offers(page=1,status?:string){let params=new HttpParams().set('page',page).set('pageSize',25);if(status)params=params.set('status',status);return this.http.get<SupplierBiddingPage<SupplierBid>>(this.urls.resolve('supplier/bidding/bids/v2'),{params});}
  offer(id:string){return this.http.get<SupplierBid>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(id)}`));}
  rankingFeedback(id:string){return this.http.get<SupplierRankingFeedback>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(id)}/ranking-feedback`));}
  submit(requestId:string,input:SaveSupplierBid,operationId:string){if(!validOperationId(operationId))throw new Error('A valid operation ID is required');const body:SubmitSupplierOfferRequest={...input,operationId};return this.http.post<SubmitSupplierOfferResponse>(this.urls.resolve(`supplier/bidding/requests/v2/${encodeURIComponent(requestId)}/bids`),body);}
  revise(bidId:string,input:SaveSupplierBid,operationId:string){if(!validOperationId(operationId))throw new Error('A valid operation ID is required');const body:ReviseSupplierOfferRequest={...input,operationId};return this.http.put<ReviseSupplierOfferResponse>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(bidId)}`),body);}
  withdraw(bidId:string,input:WithdrawSupplierBid,operationId:string){if(!validOperationId(operationId))throw new Error('A valid operation ID is required');const body:WithdrawSupplierOfferRequest={...input,operationId};return this.http.post<WithdrawSupplierOfferResponse>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(bidId)}/withdraw`),body);}
}
