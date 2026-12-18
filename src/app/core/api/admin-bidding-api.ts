import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
import { map } from 'rxjs';

export interface AdminBiddingSettings { id:string; effectiveAtUtc:string; changedByAdminUserId:string|null; changeReason:string; settings:{minimumDurationMinutes:number;maximumDurationMinutes:number;defaultDurationMinutes:number;awardWindowMinutes:number;allowScheduledBidding:boolean;allowExtensions:boolean;maximumExtensions:number;maximumExtensionMinutes:number;enableDeadlineReminders:boolean;reminderBeforeMinutes:number}; }
export interface AdminBiddingRequest { id:string; buyerId:number; buyerName:string|null; title:string; effectiveStatus:string; createdAtUtc:string; publishedAtUtc:string|null; startAtUtc:string|null; endAtUtc:string|null; activeQuotationCount:number; withdrawnQuotationCount:number; awardId:string|null; }
export interface AdminBiddingPage { serverTimeUtc:string; page:number; pageSize:number; totalCount:number; requests:AdminBiddingRequest[]; }
export interface AdminBiddingDashboard { serverTimeUtc:string;totalRequests:number;draft:number;scheduled:number;open:number;closed:number;cancelled:number;awarded:number;expired:number;totalQuotations:number;activeQuotations:number;withdrawnQuotations:number;generatedOrders:number;awardedMerchandiseTotals:{currency:string;total:number}[]; }
export interface UpdateAdminBiddingSettings { expectedCurrentVersionId:string; changeReason:string; settings:AdminBiddingSettings['settings']; }
export interface AdminBiddingDetails { buyerId:number;buyerName:string|null;title:string;deliveryLocation:string;targetBudget:number|null;cancellationReason:string|null;requestedItems:{id:string;productName:string;categoryId:number;quantity:number;specifications:string;targetBudget:number|null}[];lifecycle:{biddingRequestId:string;status:string|number;rowVersion:string;timestamps:{createdAtUtc:string;publishedAtUtc:string|null;requestedStartAtUtc:string|null;startAtUtc:string|null;endAtUtc:string|null;cancelledAtUtc:string|null;awardDeadlineUtc:string|null;awardedAtUtc:string|null;expiredAtUtc:string|null};quotations:{activeQuotationCount:number;withdrawnQuotationCount:number;totalQuotationCount:number};futureActions:{extensionSubmissionAvailable:boolean;awardSubmissionAvailable:boolean;information:string};extensions:{extensionsUsed:number;extensionsRemaining:number|null;maximumExtensions:number|null;maximumExtensionMinutes:number|null;unavailableReason:string|null}};extensions:{number:number;previousDeadlineUtc:string;newDeadlineUtc:string;minutes:number;reason:string;createdAtUtc:string}[];quotations:{id:string;supplierId:number;supplierBusinessName:string;status:string|number;revisionNumber:number;negotiatedTotal:number;submittedAtUtc:string;withdrawnAtUtc:string|null}[];award:{awardId:string;biddingRequestId:string;awardedAtUtc:string;currency:string;merchandiseTotal:number;suppliers:{supplierId:number;orderId:string;items:{biddingRequestItemId:string;supplierBidId:string;supplierBidItemId:string}[]}[]} | null; }
export interface AdminBiddingTimeline { biddingRequestId:string;effectiveStatus:string|number;serverTimeUtc:string;historicalEvents:{eventType:string|number;occurredAtUtc:string;eventSource:string|number;title:string;description:string;actorRole:string|null;quotationId:string|null;revisionNumber:number|null;extensionNumber:number|null;previousEndAtUtc:string|null;newEndAtUtc:string|null;extensionMinutes:number|null;reason:string|null;generatedOrderIds:string[]|null}[];upcomingMilestones:{milestoneType:string|number;expectedAtUtc:string}[];page:number;pageSize:number;totalEventCount:number;awardDeadlineInformation:string; }

type AdminBiddingSettingsWire = Omit<AdminBiddingSettings, 'id'> & { id: number };
function settingsFromWire(value: AdminBiddingSettingsWire): AdminBiddingSettings {
  if (!value || !Number.isSafeInteger(value.id) || value.id <= 0) throw new Error('Invalid bidding settings version');
  return { ...value, id: String(value.id) };
}

@Injectable({providedIn:'root'})
export class AdminBiddingApi {
  private readonly http=inject(HttpClient);private readonly urls=inject(ApiUrl);
  settings(){return this.http.get<AdminBiddingSettingsWire>(this.urls.resolve('admin/bidding/settings')).pipe(map(settingsFromWire));}
  requests(page=1,pageSize=25,search?:string,status?:string){let params=new HttpParams().set('page',page).set('pageSize',pageSize);if(search)params=params.set('search',search);if(status)params=params.set('status',status);return this.http.get<AdminBiddingPage>(this.urls.resolve('admin/bidding/v2/requests'),{params});}
  dashboard(){return this.http.get<AdminBiddingDashboard>(this.urls.resolve('admin/bidding/dashboard'));}
  details(id:string){return this.http.get<AdminBiddingDetails>(this.urls.resolve(`admin/bidding/v2/requests/${encodeURIComponent(id)}`));}
  auditHistory(id:string,page=1,pageSize=25){return this.http.get<AdminBiddingTimeline>(this.urls.resolve(`admin/bidding/v2/requests/${encodeURIComponent(id)}/audit-history`),{params:new HttpParams().set('page',page).set('pageSize',pageSize)});}
  updateSettings(value:UpdateAdminBiddingSettings){
    const id = Number(value.expectedCurrentVersionId);
    if (!/^[1-9]\d*$/.test(value.expectedCurrentVersionId) || !Number.isSafeInteger(id)) throw new Error('Invalid bidding settings version');
    return this.http.put<AdminBiddingSettingsWire>(this.urls.resolve('admin/bidding/settings'),
      { ...value, expectedCurrentVersionId: id }).pipe(map(settingsFromWire));
  }
}
