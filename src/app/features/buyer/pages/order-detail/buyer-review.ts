import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, Input, OnChanges, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { BuyerOrderDetail, BuyerOrderItem, validOrderId } from '../../../../core/api/buyer-orders-api';
import { BuyerReviewsApi, ReviewWrite } from '../../../../core/api/buyer-reviews-api';
import { PublicReview } from '../../../../core/api/public-reviews.service';
import { AuthService } from '../../../../core/services/auth.service';

type Action = 'create' | 'update' | 'delete';
@Component({selector:'app-buyer-review', standalone:true, imports:[FormsModule,RouterLink], template:`
<section aria-label="Review purchased product">
  <h3>Review {{ item.productName }}</h3>
  @if (!eligible()) { <p>Reviews require a paid, collected purchase.</p> }
  @else {
    <p>Existing reviews cannot be retrieved for editing here. Reviews created on this page can be managed until you leave it.</p>
    @if (message()) { <p role="status">{{ message() }} <a [routerLink]="['/products', item.productId]">View product reviews</a></p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (owned(); as review) { <p>Your review: {{ review.rating }} / 5</p>@if (review.comment) { <p>{{ review.comment }}</p> } }
    @if (!blocked()) {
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
  private version=-1; private sessionKey: string | undefined; private generation=0;
  protected readonly ratings=[1,2,3,4,5]; protected rating=0; protected comment='';
  protected readonly owned=signal<PublicReview|null>(null); protected readonly saving=signal(false); protected readonly blocked=signal(false); protected readonly confirmation=signal<Action|null>(null); protected readonly error=signal(''); protected readonly message=signal('');
  constructor(){effect(()=>{const session=this.auth.session(), version=this.auth.sessionVersion(); const key=JSON.stringify([session.status, session.status==='authenticated' ? session.userId : null, session.status==='authenticated' ? session.role : null, version]); if(this.sessionKey===key)return; this.sessionKey=key;this.reset();});this.destroy.onDestroy(()=>{this.generation++;this.owned.set(null);this.comment='';});}
  ngOnChanges():void {this.reset();this.version=this.auth.sessionVersion();}
  private reset():void {this.generation++;this.owned.set(null);this.rating=0;this.comment='';this.saving.set(false);this.blocked.set(false);this.confirmation.set(null);this.error.set('');this.message.set('');}
  protected eligible():boolean {const p=this.order?.payment, s=this.auth.session(); return this.version===this.auth.sessionVersion() && s.status==='authenticated' && s.role==='Buyer' && this.auth.isBuyerSignedIn() && validOrderId(this.order?.orderId ?? '') && Number.isSafeInteger(this.item?.productId) && this.item.productId>0 && this.item.productId<=2147483647 && this.order.items.some(i=>i.productId===this.item.productId) && this.order.fulfillmentProgress==='Collected' && !!this.order.collectedAtUtc && !!p && (p.status===3 || p.status==='Paid') && (p.method===1 || p.method===2 || p.method==='OnlinePaymentAndCollect' || p.method==='PayOnCollection') && (this.order.orderPaymentState===2 || this.order.orderPaymentState==='PaymentConfirmed') && p.amountDue===this.order.total && /^[A-Z]{3}$/.test(this.order.currency);}
  protected prepare(action:Action):void {if(!this.eligible()||this.saving()||this.blocked()||this.confirmation())return; if(action!=='create'&&!this.owned())return;if(action==='create'&&this.owned())return;if(action!=='delete'&&(!Number.isInteger(this.rating)||this.rating<1||this.rating>5||this.comment.length>1000)){this.error.set('Select a rating from 1 to 5 and use at most 1000 characters.');return;}this.error.set('');this.confirmation.set(action);}
  protected submit():void {
    const action=this.confirmation(); if(!action||!this.eligible()||this.saving()||this.blocked())return;
    const current=this.owned(); if((action==='create'&&current)||(action!=='create'&&!current))return;
    if(action!=='delete'&&(!Number.isInteger(this.rating)||this.rating<1||this.rating>5||this.comment.length>1000)){this.confirmation.set(null);this.error.set('Select a rating from 1 to 5 and use at most 1000 characters.');return;}
    const g=this.generation,v=this.version,id=this.order.orderId,productId=this.item.productId; const body:ReviewWrite={rating:this.rating,comment:this.comment.trim()||null};
    this.saving.set(true);this.error.set('');this.message.set('');
    const request: Observable<PublicReview | void>=action==='create'?this.api.create(id,productId,body):action==='update'?this.api.update(current!.id,body):this.api.delete(current!.id);
    request.subscribe({next:response=>{if(!this.valid(g,v,id,productId))return;this.saving.set(false);this.confirmation.set(null);
      if(action==='delete'){this.owned.set(null);this.rating=0;this.comment='';this.message.set('Review deleted. Open the product to refresh its public reviews.');return;}
      const review=response as PublicReview; if(!review||!Number.isSafeInteger(review.id)||review.id<=0||(action==='update'&&review.id!==current!.id)||!Number.isInteger(review.rating)||review.rating<1||review.rating>5||(review.comment!==null&&typeof review.comment!=='string')){this.blocked.set(true);this.error.set('The result could not be verified. Contact support before trying again.');return;}
      this.owned.set(review);this.rating=review.rating;this.comment=review.comment??'';this.message.set('Review saved. Open the product to refresh its public reviews.');
    },error:e=>{if(!this.valid(g,v,id,productId))return;this.saving.set(false);this.confirmation.set(null);const status=e instanceof HttpErrorResponse?e.status:0;
      if(status===400){this.error.set('The server rejected the review. Check the rating and comment.');return;}
      if([401,403,404,409].includes(status)){this.blocked.set(true);this.owned.set(null);this.error.set(status===409?'The review already exists, the purchase is ineligible, or the review changed. Existing reviews cannot be retrieved here.':'The review or purchase is unavailable to this account.');return;}
      this.blocked.set(true);this.owned.set(null);this.error.set('The review outcome is uncertain. Contact support before trying again.');
    }});
  }
  private valid(g:number,v:number,id:string,productId:number):boolean{return !this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&this.auth.isBuyerSignedIn()&&this.order?.orderId===id&&this.item?.productId===productId;}
}
