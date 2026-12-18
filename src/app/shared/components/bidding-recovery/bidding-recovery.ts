import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, effect, EventEmitter, inject, Input, Output, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RouterLink } from '@angular/router';
import { ApiUrl } from '../../../core/api/api-url';
import { validOrderId } from '../../../core/api/order-id';
import { AuthService } from '../../../core/services/auth.service';
import { BiddingMutationClaim, BiddingMutationCoordinator, ConfirmedBiddingConversion } from '../../../core/services/bidding-mutation-coordinator';

@Component({selector:'app-bidding-recovery',standalone:true,imports:[DatePipe,RouterLink],template:`
@if(error()){<p role="alert">{{error()}}</p>}
@if(conversions().length){<section aria-label="Confirmed bidding orders"><h2>Confirmed bidding orders</h2>
@for(conversion of conversions();track conversion.key){<p>Request {{conversion.requestId}} · confirmed {{conversion.confirmedAt | date:'medium'}}</p><ul>@for(orderId of conversion.orderIds;track orderId){<li><a [routerLink]="['/orders',orderId]">Order {{orderId}}</a></li>}</ul>}</section>}
@if(records().length){<section aria-label="Unresolved bidding changes"><h2>Unresolved bidding changes</h2>
<p>Another change to the same resource is blocked until its outcome is established. Do not repeat the previous operation.</p>
@for(record of records();track record.key){<p>{{record.resourceType}} {{record.resourceId}} · {{record.mutationType}} · {{record.state}} · {{record.createdAt | date:'medium'}}</p>
@if(canCheck(record)){<button type="button" (click)="check(record)">Check current status</button>}@else{<p>No authoritative lookup can establish the outcome. Check your requests or offers and contact support before taking further action.</p>}}
@if(message()){<p role="status">{{message()}}</p>}</section>}`})
export class BiddingRecoveryComponent {
  @Input({required:true}) feature:'buyer'|'supplier'='buyer';
  @Output() readonly requestCreatedRecovered=new EventEmitter<void>();
  @Output() readonly requestUpdatedRecovered=new EventEmitter<string>();
  @Output() readonly requestDeletedRecovered=new EventEmitter<string>();
  @Output() readonly requestPublishedRecovered=new EventEmitter<string>();
  @Output() readonly requestCancelledRecovered=new EventEmitter<string>();
  @Output() readonly requestExtendedRecovered=new EventEmitter<{requestId:string;extensionNumber:number;newEndAtUtc:string}>();
  @Output() readonly requestAwardRecovered=new EventEmitter<{requestId:string;awardId:string}>();
  @Output() readonly supplierOfferRecovered=new EventEmitter<{opportunityId:string;offerId:string}>();
  private readonly coordinator=inject(BiddingMutationCoordinator);private readonly auth=inject(AuthService);private readonly http=inject(HttpClient);private readonly urls=inject(ApiUrl);private readonly destroy=inject(DestroyRef);
  readonly records=signal<BiddingMutationClaim[]>([]);readonly conversions=signal<ConfirmedBiddingConversion[]>([]);readonly error=signal('');readonly message=signal('');private generation=0;
  constructor(){
    effect(()=>{const session=typeof this.auth.session==='function'?this.auth.session():null;this.generation++;this.records.set([]);this.conversions.set([]);this.error.set('');this.message.set('');if(session?.status==='authenticated')untracked(()=>void this.refresh());});
    const subscription=this.coordinator.changes.subscribe(()=>void this.refresh());const timer=setInterval(()=>void this.refresh(),10000);
    this.destroy.onDestroy(()=>{this.generation++;subscription.unsubscribe();clearInterval(timer);});
  }
  private async refresh():Promise<void>{const session=typeof this.auth.session==='function'?this.auth.session():null;if(!session||session.status!=='authenticated'||session.role.toLowerCase()!==this.feature)return;const generation=++this.generation,version=this.auth.sessionVersion();const current=()=>{const latest=this.auth.session();return generation===this.generation&&!this.destroy.destroyed&&this.auth.sessionVersion()===version&&latest.status==='authenticated'&&latest.userId===session.userId&&latest.role===session.role;};try{const [records,conversions]=await Promise.all([this.coordinator.pending(session.userId,this.feature),this.feature==='buyer'?this.coordinator.confirmedConversions(session.userId):Promise.resolve([])]);if(!current())return;this.records.set(records);this.conversions.set(conversions);this.error.set('');}catch{if(current())this.error.set('Bidding recovery storage is unavailable. New changes remain blocked.');}}
  canCheck(record:BiddingMutationClaim):boolean{return record.resourceType==='creation'&&record.feature==='buyer'||record.resourceId!=='new'&&['request','award','conversion','offer','opportunity'].includes(record.resourceType);}
  async check(record:BiddingMutationClaim):Promise<void>{
    if(!this.canCheck(record))return;const generation=this.generation;
    if(record.feature==='buyer'&&record.resourceType==='creation'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;resourceId?:number;result?:{request?:{id:number}}}>(this.urls.resolve(`buyer/bidding/operations/requests/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        if(result?.state==='completed'&&Number.isSafeInteger(result.resourceId)&&result.resourceId!>0&&result.result?.request?.id===result.resourceId){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed request ${result.resourceId} was restored.`);this.requestCreatedRecovered.emit();await this.refresh();return;}
          this.message.set('The request was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed result yet. The earlier request may still be in flight; the block remains.':'The request result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The request outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='buyer'&&record.resourceType==='request'&&record.mutationType==='edit'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;operationType:string;resourceId?:number;result?:{request?:{id:number}}}>(this.urls.resolve(`buyer/bidding/operations/requests/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        if(result?.state==='completed'&&result.operationType==='request-update'&&String(result.resourceId)===record.resourceId&&result.result?.request?.id===result.resourceId){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed update to request ${result.resourceId} was restored.`);this.requestUpdatedRecovered.emit(record.resourceId);await this.refresh();return;}
          this.message.set('The update was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed result yet. The earlier update may still be in flight; the block remains.':'The update result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The update outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='buyer'&&record.resourceType==='request'&&record.mutationType==='delete'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;operationType:string;resourceId?:number;httpStatusCode?:number}>(this.urls.resolve(`buyer/bidding/operations/requests/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        if(result?.state==='completed'&&result.operationType==='request-delete'&&result.httpStatusCode===204&&String(result.resourceId)===record.resourceId){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed deletion of request ${result.resourceId} was restored.`);this.requestDeletedRecovered.emit(record.resourceId);await this.refresh();return;}
          this.message.set('The deletion was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed deletion result yet. The earlier request may still be in flight; the block remains.':'The deletion result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The deletion outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='buyer'&&record.resourceType==='request'&&record.mutationType==='publish'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;operationType:string;resourceId?:number;result?:{request?:{id:number;status:number|string}}}>(this.urls.resolve(`buyer/bidding/operations/requests/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        if(result?.state==='completed'&&result.operationType==='request-publish'&&String(result.resourceId)===record.resourceId&&result.result?.request?.id===result.resourceId){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed publication of request ${result.resourceId} was restored.`);this.requestPublishedRecovered.emit(record.resourceId);await this.refresh();return;}
          this.message.set('Publication was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed publication result yet. The earlier request may still be in flight; the block remains.':'The publication result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The publication outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='buyer'&&record.resourceType==='request'&&record.mutationType==='cancel'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;operationType:string;resourceId?:number;result?:{request?:{id:number;status:number|string}}}>(this.urls.resolve(`buyer/bidding/operations/requests/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        if(result?.state==='completed'&&result.operationType==='request-cancel'&&String(result.resourceId)===record.resourceId&&result.result?.request?.id===result.resourceId){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed cancellation of request ${result.resourceId} was restored.`);this.requestCancelledRecovered.emit(record.resourceId);await this.refresh();return;}
          this.message.set('Cancellation was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed cancellation result yet. The earlier request may still be in flight; the block remains.':'The cancellation result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The cancellation outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='buyer'&&record.resourceType==='request'&&record.mutationType==='extend'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;operationType:string;resourceId?:number;result?:{extension?:{biddingRequestId:number;extensionNumber:number;newEndAtUtc:string}}}>(this.urls.resolve(`buyer/bidding/operations/requests/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        const extension=result?.result?.extension;
        if(result?.state==='completed'&&result.operationType==='request-extend'&&String(result.resourceId)===record.resourceId&&extension&&extension.biddingRequestId===result.resourceId&&Number.isSafeInteger(extension.extensionNumber)&&typeof extension.newEndAtUtc==='string'){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed extension ${extension.extensionNumber} for request ${record.resourceId}; new deadline ${extension.newEndAtUtc}.`);this.requestExtendedRecovered.emit({requestId:record.resourceId,extensionNumber:extension.extensionNumber,newEndAtUtc:extension.newEndAtUtc});await this.refresh();return;}
          this.message.set('The extension was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed extension result yet. The earlier request may still be in flight; the block remains.':'The extension result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The extension outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='buyer'&&record.resourceType==='award'&&record.mutationType==='award'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;operationType:string;requestId?:number;awardId?:number;httpStatusCode?:number;result?:{id:number;biddingRequestId:number;status:string}}>(this.urls.resolve(`buyer/bidding/operations/awards/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        const award=result?.result;
        if(result?.state==='completed'&&result.operationType==='request-award'&&result.httpStatusCode===201&&String(result.requestId)===record.resourceId&&award&&award.id===result.awardId&&award.biddingRequestId===result.requestId&&award.status==='Finalized'){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed award ${award.id} for request ${record.resourceId}.`);this.requestAwardRecovered.emit({requestId:record.resourceId,awardId:String(award.id)});await this.refresh();return;}
          this.message.set('The award was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed award result yet. The earlier request may still be in flight; the block remains.':'The award result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The award outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='buyer'&&record.resourceType==='conversion'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;result?:{biddingRequestId:number;orders?:{orderId:string}[]}}>(this.urls.resolve(`buyer/bidding/operations/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Buyer')return;
        if(result?.state==='completed'&&String(result.result?.biddingRequestId)===record.resourceId&&Array.isArray(result.result?.orders)&&result.result.orders.length>0&&result.result.orders.every(order=>order&&validOrderId(order.orderId))){
          const released=await this.coordinator.completeConversion(record,result.result.orders.map(order=>order.orderId));
          if(released){this.message.set('The confirmed conversion and its orders have been restored.');await this.refresh();return;}
          this.message.set('The conversion was confirmed, but this tab no longer owns its mutation claim. Reload recovery information.');return;
        }
        this.message.set(result?.state==='pending'?'The Backend is still processing this conversion. The block remains.':result?.state==='unknown'?'The Backend has no registered result yet. The earlier request may still be in flight; the block remains.':'The conversion needs reconciliation. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The conversion outcome could not be checked. The block remains.');}
      return;
    }
    if(record.feature==='supplier'&&record.resourceType==='opportunity'&&record.mutationType==='submit'){
      const version=this.auth.sessionVersion(),session=this.auth.session();if(session.status!=='authenticated')return;
      try{
        const result=await firstValueFrom(this.http.get<{state:string;operationType:string;opportunityId?:number;offerId?:number;httpStatusCode?:number;result?:{id:number;biddingRequestId:number;rowVersion:string}}>(this.urls.resolve(`supplier/bidding/operations/offers/${encodeURIComponent(record.trackingId)}`)));
        const latest=this.auth.session();if(generation!==this.generation||this.destroy.destroyed||version!==this.auth.sessionVersion()||latest.status!=='authenticated'||latest.userId!==session.userId||latest.role!=='Supplier')return;
        const offer=result?.result;
        if(result?.state==='completed'&&result.operationType==='supplier-offer-submit'&&result.httpStatusCode===201&&String(result.opportunityId)===record.resourceId&&offer&&offer.id===result.offerId&&offer.biddingRequestId===result.opportunityId&&typeof offer.rowVersion==='string'){
          const released=await this.coordinator.release(record);if(released){this.message.set(`Confirmed offer ${offer.id} for opportunity ${record.resourceId}.`);this.supplierOfferRecovered.emit({opportunityId:record.resourceId,offerId:String(offer.id)});await this.refresh();return;}
          this.message.set('The offer was confirmed, but this tab no longer owns its mutation claim.');return;
        }
        this.message.set(result?.state==='unknown'?'The Backend has no committed offer result yet. The earlier submission may still be in flight; the block remains.':'The offer submission result is unresolved. The block remains.');
      }catch{if(generation===this.generation)this.message.set('The offer submission outcome could not be checked. The block remains.');}
      return;
    }
    const path=record.feature==='buyer'?`buyer/bidding/requests/${record.resourceId}`:record.resourceType==='opportunity'?`supplier/bidding/opportunities/${record.resourceId}`:`supplier/bidding/offers/${record.resourceId}`;
    try{await firstValueFrom(this.http.get(this.urls.resolve(path)));if(generation===this.generation)this.message.set('Current resource loaded. This does not establish the earlier operation outcome; the block remains. Contact support before retrying.');}
    catch{if(generation===this.generation)this.message.set('The current resource could not be checked. The earlier operation remains unresolved and blocked.');}
  }
}
