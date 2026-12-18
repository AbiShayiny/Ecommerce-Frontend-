import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
import { validOperationId } from '../services/operation-recovery';
import { map } from 'rxjs';

export interface SupplierApiItem { id:string; categoryId:number; categoryName:string; quantity:number; }
export interface SupplierApiOpportunity { id:string; status:string; startAtUtc:string; endAtUtc:string; items:SupplierApiItem[]; }
export interface SupplierApiPage<T> { items:T[]; page:number; pageSize:number; totalCount:number; totalPages:number; }
export interface SupplierApiOfferItem { biddingRequestItemId:string; quantity:number; unitPrice:number; lineTotal:number; }
export interface SupplierApiOfferSummary { id:string; biddingRequestId:string; status:string; totalAmount:number; currency:string; createdAtUtc:string; updatedAtUtc:string; requestStatus:string; startAtUtc:string|null; endAtUtc:string|null; }
export interface SupplierApiOfferDetail extends SupplierApiOfferSummary { rowVersion:string; items:SupplierApiOfferItem[]; }
export interface SupplierApiSubmittedOffer { id:string; biddingRequestId:string; status:string; totalAmount:number; currency:string; createdAtUtc:string; rowVersion:string; items:SupplierApiOfferItem[]; }
export interface SupplierApiOfferInput { items:{biddingRequestItemId:string;unitPrice:number}[]; }
const safeId = (value:number):string => {if(!Number.isSafeInteger(value)||value<=0)throw new Error('Invalid bidding identifier');return String(value);};
const pathId = (value:string):string => {if(!/^[1-9]\d{0,18}$/.test(value)||BigInt(value)>9223372036854775807n)throw new Error('Invalid bidding identifier');return value;};
const numericId = (value:string):number => {pathId(value);const id=Number(value);if(!Number.isSafeInteger(id))throw new Error('Bidding identifier exceeds the supported safe integer range');return id;};
type WireItem = Omit<SupplierApiItem,'id'> & {id:number};
type WireOpportunity = Omit<SupplierApiOpportunity,'id'|'items'> & {id:number;items:WireItem[]};
type WireOfferItem = Omit<SupplierApiOfferItem,'biddingRequestItemId'> & {biddingRequestItemId:number};
type WireOfferSummary = Omit<SupplierApiOfferSummary,'id'|'biddingRequestId'> & {id:number;biddingRequestId:number};
type WireOfferDetail = Omit<SupplierApiOfferDetail,'id'|'biddingRequestId'|'items'> & {id:number;biddingRequestId:number;items:WireOfferItem[]};
type WireSubmittedOffer = Omit<SupplierApiSubmittedOffer,'id'|'biddingRequestId'|'items'> & {id:number;biddingRequestId:number;items:WireOfferItem[]};
const opportunityFromWire = (value:WireOpportunity):SupplierApiOpportunity => ({...value,id:safeId(value.id),items:value.items.map(item=>({...item,id:safeId(item.id)}))});
const offerItemsFromWire = (items:WireOfferItem[]):SupplierApiOfferItem[] => items.map(item=>({...item,biddingRequestItemId:safeId(item.biddingRequestItemId)}));
const summaryFromWire = (value:WireOfferSummary):SupplierApiOfferSummary => ({...value,id:safeId(value.id),biddingRequestId:safeId(value.biddingRequestId)});
const detailFromWire = (value:WireOfferDetail):SupplierApiOfferDetail => ({...value,id:safeId(value.id),biddingRequestId:safeId(value.biddingRequestId),items:offerItemsFromWire(value.items)});
const inputToWire = (input:SupplierApiOfferInput) => ({items:input.items.map(item=>({biddingRequestItemId:numericId(item.biddingRequestItemId),unitPrice:item.unitPrice}))});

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
  backendOpportunities(page=1,categoryId?:number){let params=new HttpParams().set('page',page).set('pageSize',25);if(categoryId!==undefined)params=params.set('categoryId',categoryId);return this.http.get<SupplierApiPage<WireOpportunity>>(this.urls.resolve('supplier/bidding/opportunities'),{params}).pipe(map(value=>({...value,items:value.items.map(opportunityFromWire)})));}
  backendOpportunity(id:string){return this.http.get<WireOpportunity>(this.urls.resolve(`supplier/bidding/opportunities/${pathId(id)}`)).pipe(map(opportunityFromWire));}
  backendSubmit(id:string,input:SupplierApiOfferInput){return this.http.post<WireSubmittedOffer>(this.urls.resolve(`supplier/bidding/opportunities/${pathId(id)}/offers`),inputToWire(input)).pipe(map(value=>({...value,id:safeId(value.id),biddingRequestId:safeId(value.biddingRequestId),items:offerItemsFromWire(value.items)})));}
  backendOffers(page=1){const params=new HttpParams().set('page',page).set('pageSize',25);return this.http.get<SupplierApiPage<WireOfferSummary>>(this.urls.resolve('supplier/bidding/offers'),{params}).pipe(map(value=>({...value,items:value.items.map(summaryFromWire)})));}
  backendOffer(id:string){return this.http.get<WireOfferDetail>(this.urls.resolve(`supplier/bidding/offers/${pathId(id)}`)).pipe(map(detailFromWire));}
  backendUpdate(id:string,input:SupplierApiOfferInput,rowVersion:string){return this.http.put<WireOfferDetail>(this.urls.resolve(`supplier/bidding/offers/${pathId(id)}`),{...inputToWire(input),rowVersion}).pipe(map(detailFromWire));}
  backendWithdraw(id:string,rowVersion:string){return this.http.post<WireOfferDetail>(this.urls.resolve(`supplier/bidding/offers/${pathId(id)}/withdraw`),{rowVersion}).pipe(map(detailFromWire));}
  opportunities(page=1,categoryId?:number){let params=new HttpParams().set('page',page).set('pageSize',25);if(categoryId)params=params.set('categoryId',categoryId);return this.http.get<SupplierBiddingPage<SupplierOpportunitySummary>>(this.urls.resolve('supplier/bidding/requests/v2'),{params});}
  opportunity(id:string){return this.http.get<SupplierOpportunityDetail>(this.urls.resolve(`supplier/bidding/requests/v2/${encodeURIComponent(id)}`));}
  offers(page=1,status?:string){let params=new HttpParams().set('page',page).set('pageSize',25);if(status)params=params.set('status',status);return this.http.get<SupplierBiddingPage<SupplierBid>>(this.urls.resolve('supplier/bidding/bids/v2'),{params});}
  offer(id:string){return this.http.get<SupplierBid>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(id)}`));}
  rankingFeedback(id:string){return this.http.get<SupplierRankingFeedback>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(id)}/ranking-feedback`));}
  submit(requestId:string,input:SaveSupplierBid,operationId:string){if(!validOperationId(operationId))throw new Error('A valid operation ID is required');const body:SubmitSupplierOfferRequest={...input,operationId};return this.http.post<SubmitSupplierOfferResponse>(this.urls.resolve(`supplier/bidding/requests/v2/${encodeURIComponent(requestId)}/bids`),body);}
  revise(bidId:string,input:SaveSupplierBid,operationId:string){if(!validOperationId(operationId))throw new Error('A valid operation ID is required');const body:ReviseSupplierOfferRequest={...input,operationId};return this.http.put<ReviseSupplierOfferResponse>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(bidId)}`),body);}
  withdraw(bidId:string,input:WithdrawSupplierBid,operationId:string){if(!validOperationId(operationId))throw new Error('A valid operation ID is required');const body:WithdrawSupplierOfferRequest={...input,operationId};return this.http.post<WithdrawSupplierOfferResponse>(this.urls.resolve(`supplier/bidding/bids/v2/${encodeURIComponent(bidId)}/withdraw`),body);}
}
