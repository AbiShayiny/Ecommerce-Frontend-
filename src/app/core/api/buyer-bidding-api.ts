import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
import { BuyerOrderDetail } from './buyer-orders-api';
import { validOperationId } from '../services/operation-recovery';
import { map } from 'rxjs';
import { parseLegacyAwardResponse } from './legacy-award-response';

const exactLong = (value:string) => typeof value === 'string' && /^[1-9][0-9]{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
const requireOperation = (operationId:string) => { if (!validOperationId(operationId)) throw new Error('A valid operation ID is required'); };
export interface ConfirmBuyerAward { requestRowVersion:string; paymentMethod:1|2; allocations:{biddingRequestItemId:string;supplierBidId:string;supplierBidItemId:string;latestRevisionNumber:number;quotationRowVersion:string}[]; }
export interface ConfirmBuyerAwardRequest extends ConfirmBuyerAward { operationId:string; }

export interface BuyerBiddingSummary { id:string; title:string; status:number|string; itemCount:number; createdAtUtc:string; updatedAtUtc:string; startAtUtc:string|null; endAtUtc:string|null; }
export interface BuyerBiddingPage { items:BuyerBiddingSummary[]; page:number; pageSize:number; totalCount:number; }
export interface BuyerBiddingItem { id:string; categoryId:number; referenceProductId:number|null; productName:string; quantity:number; specifications:string; targetBudget:number|null; displayOrder:number; }
export interface BuyerBiddingDetail { id:string; settingsVersionId:string|null; title:string; deliveryLocation:string; targetBudget:number|null; status:number|string; durationMinutes:number|null; requestedStartAtUtc:string|null; startAtUtc:string|null; endAtUtc:string|null; publishedAtUtc:string|null; createdAtUtc:string; updatedAtUtc:string; cancelledAtUtc:string|null; cancellationReason:string|null; rowVersion:string; items:BuyerBiddingItem[]; }
export interface PublishBuyerBiddingRequest { operationId:string; rowVersion:string; }
export type PublishBuyerBiddingResponse = BuyerBiddingDetail;
export interface CancelBuyerBiddingRequest { operationId:string; rowVersion:string; reason:string; }
export type CancelBuyerBiddingResponse = BuyerBiddingDetail;
export interface ExtendBuyerBiddingRequest { operationId:string; rowVersion:string; extensionMinutes:number; reason:string; }
export interface SaveBuyerBiddingDraft { title:string; deliveryLocation:string; targetBudget:number|null; durationMinutes:number|null; requestedStartAtUtc:string|null; rowVersion?:string; items:{id?:string;categoryId:number;referenceProductId:number|null;productName:string;quantity:number;specifications:string;targetBudget:number|null}[]; }
export interface BuyerBiddingExtension { biddingRequestId:string; status:number|string; extensionNumber:number; extensionMinutes:number; previousEndAtUtc:string; newEndAtUtc:string; awardDeadlineUtc:string|null; extensionsUsed:number; extensionsRemaining:number; reason:string; extendedAtUtc:string; rowVersion:string; }
export type ExtendBuyerBiddingResponse = BuyerBiddingExtension;
export interface BuyerOfferComparison { request:{id:string;title:string;status:number|string;totalRequestedItemCount:number;totalActiveQuotationCount:number}; requestItems:{id:string;productName:string;quantity:number}[]; quotations:{id:string;supplierBusinessName:string;revisionNumber:number;totalAmount:number;coveredItemCount:number;coversCompleteBasket:boolean;items:{biddingRequestItemId:string;productName:string;quantity:number;unitPrice:number;lineTotal:number}[]}[]; page:number; pageSize:number; }
export interface BuyerBiddingAward { awardId:string; biddingRequestId:string; awardedAtUtc:string; currency:string; merchandiseTotal:number; suppliers:{supplierId:number;supplierBusinessName:string;orderId:string;merchandiseTotal:number;items:{biddingRequestItemId:string;supplierBidId:string;supplierBidItemId:string;productId:number;productName:string;quantity:number;unitPrice:number;lineTotal:number}[]}[]; }
export type ConfirmBuyerAwardResponse = BuyerBiddingAward;
export interface BuyerLifecycle { biddingRequestId:string; status:string|number; serverTimeUtc:string; timestamps:{createdAtUtc:string;startAtUtc:string|null;endAtUtc:string|null;awardDeadlineUtc:string|null}; pinnedSettings:{settingsVersionId:string}|null; quotations:{activeQuotationCount:number;withdrawnQuotationCount:number}; }
export interface BuyerTimeline { biddingRequestId:string; effectiveStatus:string|number; historicalEvents:{title:string;occurredAtUtc:string;quotationId:string|null}[]; page:number; pageSize:number; totalEventCount:number; }
export interface BuyerRanking { biddingRequestId:string; algorithm:string; totalActiveQuotationCount:number; resultLimit:number; itemRankings:{biddingRequestItemId:string;productName:string;eligibleOfferCount:number;offers:{supplierBidId:string;supplierBusinessName:string;rank:number;weightedScore:number;negotiatedTotal:number}[]}[]; completeBasketRankings:{supplierBidId:string;supplierBusinessName:string;rank:number;weightedScore:number;negotiatedTotal:number}[]; }
export interface BuyerGeneratedOrders { awardId:string; biddingRequestId:string; orders:BuyerOrderDetail[]; }
export interface BuyerSplitOption { recommendationType:string; optimizationStatus:string; optimalityProven:boolean; negotiatedTotal:number; selectedAllocations:{biddingRequestItemId:string;supplierBidId:string;supplierBidItemId:string;supplierBusinessName:string;productName:string;quantity:number;negotiatedLineTotal:number}[]; }
export interface BuyerSplitBasket { biddingRequestId:string; explanation:string; limitations:string[]; missingEligibleRequestItemIds:string[]; lowestCostRecommendation:BuyerSplitOption|null; bestValueRecommendation:BuyerSplitOption|null; singleSupplierRecommendation:BuyerSplitOption|null; multiSupplierRecommendation:BuyerSplitOption|null; }
export interface BuyerAwardEligibility { biddingRequestId:string; effectiveStatus:string; serverTimeUtc:string; awardDeadlineUtc:string; totalActiveQuotationCount:number; eligibleQuotationCount:number; completeBasketEligibleQuotationCount:number; missingEligibleRequestItemIds:string[]; page:number; pageSize:number; quotations:{supplierBidId:string;supplierBusinessName:string;latestRevisionNumber:number;negotiatedTotal:number;isCompleteBasketEligible:boolean;reasonCodes:string[];items:{biddingRequestItemId:string;supplierBidItemId:string;productName:string|null;offeredQuantity:number;negotiatedUnitPrice:number;negotiatedLineTotal:number;isEligible:boolean;reasonCodes:string[]}[]}[];information:string|null; }
@Injectable({providedIn:'root'})
export class BuyerBiddingApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  list(page:number) { return this.http.get<BuyerBiddingPage>(this.urls.resolve('buyer/bidding/requests/v2'),{params:new HttpParams().set('page',page).set('pageSize',20)}); }
  detail(id:string) { return this.http.get<BuyerBiddingDetail>(this.urls.resolve(`buyer/bidding/requests/v2/${id}`)); }
  lifecycle(id:string) { return this.http.get<BuyerLifecycle>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/lifecycle`)); }
  timeline(id:string,page=1) { return this.http.get<BuyerTimeline>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/timeline`),{params:new HttpParams().set('page',page).set('pageSize',25)}); }
  ranking(id:string,priceWeight:number,warrantyWeight:number,deliveryWeight:number,resultLimit:number) { return this.http.get<BuyerRanking>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/ranking`),{params:new HttpParams().set('priceWeight',priceWeight).set('warrantyWeight',warrantyWeight).set('deliveryWeight',deliveryWeight).set('resultLimit',resultLimit)}); }
  generatedOrders(id:string) { return this.http.get<BuyerGeneratedOrders>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/orders`)); }
  awardEligibility(id:string,page:number) { return this.http.get<BuyerAwardEligibility>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/award-eligible-bids`),{params:new HttpParams().set('page',page).set('pageSize',25)}); }
  splitBasket(id:string,price:number,warranty:number,delivery:number) {return this.http.get<BuyerSplitBasket>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/split-basket-recommendation`),{params:new HttpParams().set('priceWeight',price).set('warrantyWeight',warranty).set('deliveryWeight',delivery)});}
  create(body:SaveBuyerBiddingDraft) { return this.http.post<BuyerBiddingDetail>(this.urls.resolve('buyer/bidding/requests/v2'),body); }
  edit(id:string,body:SaveBuyerBiddingDraft) { return this.http.put<BuyerBiddingDetail>(this.urls.resolve(`buyer/bidding/requests/v2/${id}`),body); }
  deleteDraft(id:string,rowVersion:string) { return this.http.delete<void>(this.urls.resolve(`buyer/bidding/requests/v2/${id}`),{params:new HttpParams().set('rowVersion',rowVersion)}); }
  publish(id:string,rowVersion:string,operationId:string) { requireOperation(operationId); const body:PublishBuyerBiddingRequest={operationId,rowVersion}; return this.http.post<PublishBuyerBiddingResponse>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/publish`),body); }
  cancel(id:string,rowVersion:string,reason:string,operationId:string) { requireOperation(operationId); const body:CancelBuyerBiddingRequest={operationId,rowVersion,reason}; return this.http.post<CancelBuyerBiddingResponse>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/cancel`),body); }
  extend(id:string,rowVersion:string,extensionMinutes:number,reason:string,operationId:string) { requireOperation(operationId); const body:ExtendBuyerBiddingRequest={operationId,rowVersion,extensionMinutes,reason}; return this.http.post<ExtendBuyerBiddingResponse>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/extend`),body); }
  // The legacy award POST accepts numeric Int64 tokens and returns numeric Int64s.
  confirmAward(id:string,input:ConfirmBuyerAward,operationId:string) {
    requireOperation(operationId);
    if (!exactLong(id) || !input.allocations.length || input.allocations.some(a=>![a.biddingRequestItemId,a.supplierBidId,a.supplierBidItemId].every(exactLong))) throw new Error('Invalid award identifier');
    const request:ConfirmBuyerAwardRequest={...input,operationId};
    const allocations=request.allocations.map(a=>`{"biddingRequestItemId":${a.biddingRequestItemId},"supplierBidId":${a.supplierBidId},"supplierBidItemId":${a.supplierBidItemId},"latestRevisionNumber":${JSON.stringify(a.latestRevisionNumber)},"quotationRowVersion":${JSON.stringify(a.quotationRowVersion)}}`).join(',');
    const body=`{"operationId":${JSON.stringify(request.operationId)},"requestRowVersion":${JSON.stringify(request.requestRowVersion)},"paymentMethod":${JSON.stringify(request.paymentMethod)},"allocations":[${allocations}]}`;
    return this.http.post(this.urls.resolve(`buyer/bidding/requests/${id}/award`),body,{headers:{'Content-Type':'application/json'},responseType:'text'}).pipe(map(text=>parseLegacyAwardResponse(text,id)));
  }
  comparison(id:string,page=1,pageSize=25) { return this.http.get<BuyerOfferComparison>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/comparison`),{params:new HttpParams().set('page',page).set('pageSize',pageSize)}); }
  award(id:string) { return this.http.get<BuyerBiddingAward>(this.urls.resolve(`buyer/bidding/requests/v2/${id}/award`)); }
}
