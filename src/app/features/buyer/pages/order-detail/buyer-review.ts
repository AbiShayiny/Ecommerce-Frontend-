import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, Input, OnChanges, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { BuyerOrderDetail, BuyerOrderItem, validOrderId } from '../../../../core/api/buyer-orders-api';
import { BuyerReviewsApi, ReviewWrite, VersionedReview } from '../../../../core/api/buyer-reviews-api';
import { PublicReview } from '../../../../core/api/public-reviews.service';
import { AuthService } from '../../../../core/services/auth.service';

type Action = 'create' | 'update' | 'delete';
@Component({selector:'app-buyer-review', standalone:true, imports:[FormsModule,RouterLink], template:`
<section aria-label="Review purchased product">
  <h3>Review {{ item.productName }}</h3>
  @if (!eligible()) { <p>Reviews require a paid, collected purchase.</p> }
  @else {
    @if (lookupLoading()) { <p role="status">Checking your review for this purchase...</p> }
    @if (!lookupComplete() && !lookupLoading() && !blocked()) { <button type="button" (click)="loadOwnedReview()">Check for an existing review</button> }
    @if (message()) { <p role="status">{{ message() }} <a [routerLink]="['/products', item.productId]">View product reviews</a></p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (blocked() && eligible()) { <button type="button" (click)="reconcile()">Check review outcome</button> }
    @if (lookupComplete() && !blocked()) { <button type="button" [disabled]="discovering() || saving()" (click)="discoverAcrossDevices()">{{ discovering() ? 'Checking other sessions...' : 'Check confirmed changes from another device' }}</button> }
    @if (owned(); as review) { <p>Your review: {{ review.rating }} / 5</p>@if (review.comment) { <p>{{ review.comment }}</p> } }
    @if (lookupComplete() && !blocked()) {
      <form (ngSubmit)="prepare(owned() ? 'update' : 'create')">
        <label>Rating <select name="rating" [(ngModel)]="rating" [disabled]="saving() || confirmation() !== null"><option [ngValue]="0">Select rating</option>@for (n of ratings; track n) { <option [ngValue]="n">{{ n }}</option> }</select></label>
        <label>Comment (optional, maximum 1000 characters) <textarea name="comment" [(ngModel)]="comment" maxlength="1000" [disabled]="saving() || confirmation() !== null"></textarea></label>
        <button type="submit" [disabled]="saving() || confirmation() !== null">{{ owned() ? 'Review changes' : 'Review submission' }}</button>
      </form>
      @if (owned()) { <button type="button" [disabled]="saving() || confirmation() !== null" (click)="prepare('delete')">Delete review</button> }
      @if (confirmation(); as action) { <div role="group" aria-label="Confirm review action"><p>Confirm {{ action }} review?</p><button type="button" [disabled]="saving()" (click)="submit()">{{ saving() ? 'Saving...' : 'Confirm review action' }}</button><button type="button" [disabled]="saving()" (click)="confirmation.set(null)">Cancel</button></div> }
    }
  }
</section>`})
export class BuyerReviewComponent implements OnChanges {
  @Input({required:true}) order!:BuyerOrderDetail;
  @Input({required:true}) item!:BuyerOrderItem;
  private readonly api=inject(BuyerReviewsApi); private readonly auth=inject(AuthService); private readonly destroy=inject(DestroyRef);
  private version=-1; private etag=''; private sessionKey: string | undefined; private generation=0;
  private reviewLookup = 0;
  protected readonly ratings=[1,2,3,4,5]; protected rating=0; protected comment='';
  protected readonly owned=signal<PublicReview|null>(null); protected readonly saving=signal(false); protected readonly blocked=signal(false); protected readonly confirmation=signal<Action|null>(null); protected readonly error=signal(''); protected readonly message=signal('');
  protected readonly lookupComplete=signal(false); protected readonly lookupLoading=signal(false); protected readonly discovering=signal(false);
  constructor(){effect(()=>{const session=this.auth.session(), version=this.auth.sessionVersion(); const key=JSON.stringify([session.status, session.status==='authenticated' ? session.userId : null, session.status==='authenticated' ? session.role : null, version]); if(this.sessionKey===key)return;const first=this.sessionKey===undefined;this.sessionKey=key;this.version=version;if(!first){this.reset();this.version=-1;}});this.destroy.onDestroy(()=>{this.generation++;this.owned.set(null);this.comment='';});}
  ngOnChanges():void {this.reset();this.version=this.auth.sessionVersion();if(this.eligible()){if(this.hasPending()){this.blocked.set(true);this.error.set('The review outcome is uncertain. Check its outcome.');void this.reconcile();}else this.loadOwnedReview();}}
  private markerKey():string {const session=this.auth.session();return `bidlify-review-pending:${session.status==='authenticated'?session.userId:''}:${this.order.orderId}:${this.item.productId}`;}
  private hasPending():boolean {try{return localStorage.getItem(this.markerKey())!==null;}catch{return true;}}
  private clearPending(key:string,expected:string):boolean {try{if(localStorage.getItem(key)!==expected)return false;localStorage.removeItem(key);return true;}catch{return false;}}
  protected async reconcile():Promise<void> {
    if(!this.eligible()||!navigator.locks)return;
    const key=this.markerKey(),g=this.generation,v=this.version,id=this.order.orderId,productId=this.item.productId;
    try { await navigator.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock||!this.valid(g,v,id,productId))return;
      let raw:string|null;try{raw=localStorage.getItem(key);}catch{return;}if(!raw)return;
      let pending:{operation:string;action:Action};try{pending=JSON.parse(raw);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(pending.operation)||!['create','update','delete'].includes(pending.action))return;}catch{return;}
      await new Promise<void>(done=>this.api.receipt(pending.operation).subscribe({next:receipt=>{
        if(!this.valid(g,v,id,productId))return;
        if(!receipt||receipt.status!=='committed'||receipt.action!==pending.action||typeof receipt.orderId!=='string'||receipt.orderId.toLowerCase()!==id.toLowerCase()||receipt.productId!==productId||typeof receipt.reviewId!=='string'||! /^[1-9][0-9]{0,18}$/.test(receipt.reviewId)||(receipt.reviewId.length===19&&receipt.reviewId>'9223372036854775807'))return;
        if(!this.clearPending(key,raw))return;
        this.blocked.set(false);this.error.set('');this.message.set('Review operation confirmed.');this.lookupComplete.set(false);this.loadOwnedReview();
      },error:()=>{if(this.valid(g,v,id,productId)){this.blocked.set(true);this.error.set('The review outcome is not yet established. Check again later.');}done();},complete:done}));
    }); } catch {if(this.valid(g,v,id,productId)){this.blocked.set(true);this.error.set('Review changes cannot be safely coordinated in this browser.');}}
  }
  protected discoverAcrossDevices():void {
    if(!this.eligible()||!this.lookupComplete()||this.lookupLoading()||this.discovering()||this.saving()||this.blocked())return;
    const g=this.generation,v=this.version,orderId=this.order.orderId,productId=this.item.productId;
    this.discovering.set(true);this.error.set('');this.message.set('');
    this.api.discover(orderId,productId).subscribe({next:result=>{
      if(!this.valid(g,v,orderId,productId))return;
      this.discovering.set(false);
      if(!result||!Array.isArray(result.items)){this.blocked.set(true);this.error.set('Review operation history could not be verified.');return;}
      const receipt=result.items[0];
      if(receipt&&!this.validDiscoveredReceipt(receipt,orderId,productId)){this.blocked.set(true);this.error.set('Review operation history could not be verified.');return;}
      if(receipt){this.message.set(`A committed ${receipt.action} operation was found for this purchase. Reloading the current review.`);}
      else {this.message.set('No durable operation receipt was found. This does not prove the outcome of an older request without an operation ID. Reloading the current review.');}
      this.lookupComplete.set(false);this.loadOwnedReview();
    },error:()=>{if(!this.valid(g,v,orderId,productId))return;this.discovering.set(false);this.error.set('Review operation history is temporarily unavailable. The current review was not changed.');}});
  }
  private validDiscoveredReceipt(receipt:unknown,orderId:string,productId:number):boolean {
    if(!receipt||typeof receipt!=='object')return false;
    const value=receipt as {operationId?:unknown;action?:unknown;orderId?:unknown;productId?:unknown;reviewId?:unknown;version?:unknown;completedAtUtc?:unknown};
    return typeof value.operationId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.operationId)&&
      ['create','update','delete'].includes(value.action as string)&&typeof value.orderId==='string'&&value.orderId.toLowerCase()===orderId.toLowerCase()&&
      value.productId===productId&&typeof value.reviewId==='string'&&/^[1-9][0-9]{0,18}$/.test(value.reviewId)&&
      !(value.reviewId.length===19&&value.reviewId>'9223372036854775807')&&
      (value.version===null||(typeof value.version==='string'&&this.validEtag(value.version)))&&typeof value.completedAtUtc==='string'&&!Number.isNaN(Date.parse(value.completedAtUtc));
  }
  private reset():void {this.generation++;this.reviewLookup++;this.owned.set(null);this.etag='';this.rating=0;this.comment='';this.saving.set(false);this.blocked.set(false);this.confirmation.set(null);this.error.set('');this.message.set('');this.lookupComplete.set(false);this.lookupLoading.set(false);this.discovering.set(false);}
  protected loadOwnedReview():void {if(!this.eligible()||this.lookupLoading()||this.lookupComplete())return;const g=this.generation,v=this.version,lookup=++this.reviewLookup,orderId=this.order.orderId,productId=this.item.productId;this.lookupLoading.set(true);this.api.getOwned(orderId,productId).subscribe({next:value=>{if(!this.valid(g,v,orderId,productId)||lookup!==this.reviewLookup)return;this.lookupLoading.set(false);const review=value?.review;if(!review||!this.validEtag(value.etag)||typeof review.id!=='string'||! /^[1-9][0-9]*$/.test(review.id)||review.id.length>19||(review.id.length===19&&review.id>'9223372036854775807')||!Number.isInteger(review.rating)||review.rating<1||review.rating>5||(review.comment!==null&&typeof review.comment!=='string')){this.blocked.set(true);this.error.set('Your existing review could not be verified.');return;}this.etag=value.etag;this.owned.set(review);this.rating=review.rating;this.comment=review.comment??'';this.lookupComplete.set(true);},error:e=>{if(!this.valid(g,v,orderId,productId)||lookup!==this.reviewLookup)return;this.lookupLoading.set(false);if(e instanceof HttpErrorResponse&&e.status===404){this.lookupComplete.set(true);return;}this.blocked.set(true);this.error.set('Your existing review could not be checked. Reload the order before editing or creating a review.');}});}
  protected eligible():boolean {const p=this.order?.payment, s=this.auth.session(); return this.version===this.auth.sessionVersion() && s.status==='authenticated' && s.role==='Buyer' && this.auth.isBuyerSignedIn() && validOrderId(this.order?.orderId ?? '') && Number.isSafeInteger(this.item?.productId) && this.item.productId>0 && this.item.productId<=2147483647 && this.order.items.some(i=>i.productId===this.item.productId) && this.order.fulfillmentProgress==='Collected' && !!this.order.collectedAtUtc && !!p && (p.status===3 || p.status==='Paid') && (p.method===1 || p.method===2 || p.method==='OnlinePaymentAndCollect' || p.method==='PayOnCollection') && (this.order.orderPaymentState===2 || this.order.orderPaymentState==='PaymentConfirmed') && p.amountDue===this.order.total && /^[A-Z]{3}$/.test(this.order.currency);}
  protected prepare(action:Action):void {if(!this.eligible()||!this.lookupComplete()||this.saving()||this.blocked()||this.confirmation())return; if(action!=='create'&&!this.owned())return;if(action==='create'&&this.owned())return;if(action!=='delete'&&(!Number.isInteger(this.rating)||this.rating<1||this.rating>5||this.comment.length>1000)){this.error.set('Select a rating from 1 to 5 and use at most 1000 characters.');return;}this.error.set('');this.confirmation.set(action);}
  protected submit():void {
    if(!this.eligible()||!this.confirmation()||this.saving()||this.blocked())return;
    if(!navigator.locks||typeof crypto.randomUUID!=='function'){this.blocked.set(true);this.error.set('Review changes cannot be safely coordinated in this browser.');return;}
    const key=this.markerKey(),g=this.generation,v=this.version,id=this.order.orderId,productId=this.item.productId;
    this.saving.set(true);
    void navigator.locks.request(key,{mode:'exclusive',ifAvailable:true},lock=>{
      if(!lock||!this.valid(g,v,id,productId)){if(this.valid(g,v,id,productId)){this.saving.set(false);this.blocked.set(true);this.error.set('A review change is already being coordinated.');}return;}
      this.saving.set(false);return this.submitLocked();
    }).then(()=>{if(this.valid(g,v,id,productId)&&this.blocked()&&this.hasPending())void this.reconcile();}).catch(()=>{if(this.valid(g,v,id,productId)){this.saving.set(false);this.blocked.set(true);this.error.set('Review changes cannot be safely coordinated in this browser.');}});
  }
  private submitLocked():Promise<void>|void {
    const action=this.confirmation(); if(!action||!this.eligible()||!this.lookupComplete()||this.saving()||this.blocked())return;
    const current=this.owned(); if((action==='create'&&current)||(action!=='create'&&!current))return;
    if(action!=='delete'&&(!Number.isInteger(this.rating)||this.rating<1||this.rating>5||this.comment.length>1000)){this.confirmation.set(null);this.error.set('Select a rating from 1 to 5 and use at most 1000 characters.');return;}
    const g=this.generation,v=this.version,id=this.order.orderId,productId=this.item.productId; const body:ReviewWrite={rating:this.rating,comment:this.comment.trim()||null};
    if(action!=='create'&&!this.validEtag(this.etag)){this.blocked.set(true);this.error.set('Reload the review before making changes.');return;}
    const marker=this.markerKey(),operation=crypto.randomUUID(),record=JSON.stringify({operation,action});try{if(localStorage.getItem(marker)!==null)throw new Error('Pending review');localStorage.setItem(marker,record);}catch{this.blocked.set(true);this.error.set('The review outcome is uncertain or cannot be safely coordinated. Contact support before trying again.');return;}
    this.saving.set(true);this.error.set('');this.message.set('');
    const request: Observable<VersionedReview | void>=action==='create'?this.api.create(id,productId,body,operation):action==='update'?this.api.update(current!.id,body,this.etag,operation):this.api.delete(current!.id,this.etag,operation);
    return new Promise<void>(done=>request.subscribe({next:response=>{if(!this.valid(g,v,id,productId))return;this.saving.set(false);this.confirmation.set(null);
      if(action==='delete'){if(!this.clearPending(marker,record)){this.blocked.set(true);this.error.set('The review result could not be safely recorded. Contact support.');return;}this.owned.set(null);this.rating=0;this.comment='';this.message.set('Review deleted. Open the product to refresh its public reviews.');return;}
      const versioned=response as VersionedReview,review=versioned?.review;if(!review||!this.validEtag(versioned.etag)||typeof review.id!=='string'||! /^[1-9][0-9]*$/.test(review.id)||review.id.length>19||(review.id.length===19&&review.id>'9223372036854775807')||(action==='update'&&review.id!==current!.id)||!Number.isInteger(review.rating)||review.rating<1||review.rating>5||(review.comment!==null&&typeof review.comment!=='string')){this.blocked.set(true);this.error.set('The result could not be verified. Contact support before trying again.');return;}
      if(!this.clearPending(marker,record)){this.blocked.set(true);this.error.set('The review result could not be safely recorded. Contact support.');return;}this.etag=versioned.etag;this.owned.set(review);this.rating=review.rating;this.comment=review.comment??'';this.message.set('Review saved. Open the product to refresh its public reviews.');
    },error:e=>{if(!this.valid(g,v,id,productId)){done();return;}this.saving.set(false);this.confirmation.set(null);const status=e instanceof HttpErrorResponse?e.status:0;
      if([400,401,403,404,412,428].includes(status)&&!this.clearPending(marker,record)){this.blocked.set(true);this.error.set('The review result could not be safely recorded. Contact support.');done();return;}
      if(status===400){this.error.set('The server rejected the review. Check the rating and comment.');done();return;}
      if([401,403,404,412,428].includes(status)){this.blocked.set(true);this.owned.set(null);this.error.set('The review or purchase changed or is unavailable.');done();return;}
      this.blocked.set(true);this.owned.set(null);this.error.set('The review outcome is uncertain. Check its outcome.');done();
    },complete:done}));
  }
  private validEtag(value:string):boolean{return /^"review-[1-9][0-9]{0,18}"$/.test(value);}
  private valid(g:number,v:number,id:string,productId:number):boolean{return !this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&this.auth.isBuyerSignedIn()&&this.order?.orderId===id&&this.item?.productId===productId;}
}
