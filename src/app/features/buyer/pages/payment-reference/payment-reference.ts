import { Component, DestroyRef, EventEmitter, InjectionToken, Input, OnChanges, Output, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { BuyerOrderDetail } from '../../../../core/api/buyer-orders-api';
import { PaymentApi } from '../../../../core/api/payment-api';
import { AuthService } from '../../../../core/services/auth.service';
import { PaymentUncertaintyFence } from '../../../../core/services/payment-uncertainty-fence';
import { DevelopmentPaymentIntegration } from '../../../../core/services/development-payment-integration';
import { environment } from '../../../../../environments/environment';
import { SYNTHETIC_PAYMENT_REFERENCE } from './payment-reference-synthetic-adapter';
/** Production remains disabled until its operation-bound receipt contract is accepted. */
export const PAYMENT_REFERENCE_ENABLED = new InjectionToken<boolean>('payment reference enabled', {providedIn:'root', factory:()=>false});
@Component({selector:'app-payment-reference',standalone:true,imports:[FormsModule],template:`
<section><h2>Payment reference</h2>
<p>Submitting a reference records it for review; it does not verify a transfer or mark payment as paid. The current Supplier interface cannot display the reference, so verification is not yet available here.</p>
@if (syntheticDevelopmentEnabled) { <section aria-label="Synthetic payment reference development integration"><h3>Development integration</h3><p>Fixture order {{syntheticOrderId}}; no real payment is submitted.</p><button type="button" (click)="runSyntheticReference()">Record synthetic reference</button>@if(syntheticIntegrationStatus()){<p role="status">{{syntheticIntegrationStatus()}}</p>}</section>}
@if (!available()) { <p>Payment reference submission is unavailable. Please contact support for assistance.</p> }
@else {
@if (blocked()) { <p role="alert">A previous submission may be unresolved, or this browser cannot coordinate payment submissions. Contact support before submitting another reference.</p> }
@if (error()) { <p role="alert">{{ error() }} @if (needsReload()) { <button type="button" [disabled]="saving()" (click)="reload()">Reload order</button> }</p> }
@if (eligible() && !blocked()) { <form (ngSubmit)="prepare()"><label>Transaction reference <input name="reference" [(ngModel)]="reference" [disabled]="saving() || needsReload()" required autocomplete="off"></label><button type="submit" [disabled]="saving() || needsReload()">Review reference</button></form>
@if (confirm()) { <div role="group" aria-label="Confirm payment reference"><p>Submit this reference for review? This replaces any previous reference and does not confirm payment.</p><button type="button" [disabled]="saving()" (click)="submit()">{{ saving() ? 'Submitting...' : 'Confirm' }}</button> <button type="button" [disabled]="saving()" (click)="cancel()">Cancel</button></div> }
} @else if (!blocked()) { <p>Reference submission is unavailable for this payment method or status.</p> }
}
</section>`})
export class PaymentReferenceComponent implements OnChanges {
 @Input({required:true}) order!:BuyerOrderDetail; @Output() refresh=new EventEmitter<string>();
 protected readonly enabled=inject(PAYMENT_REFERENCE_ENABLED); protected readonly synthetic=inject(SYNTHETIC_PAYMENT_REFERENCE,{optional:true}); private readonly api=inject(PaymentApi); private readonly auth=inject(AuthService); private readonly fence=inject(PaymentUncertaintyFence); private readonly developmentIntegration=inject(DevelopmentPaymentIntegration); private readonly destroy=inject(DestroyRef); private generation=0; private orderVersion=-1;
 protected readonly syntheticDevelopmentEnabled=environment.syntheticBiddingPreparation; protected readonly syntheticOrderId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; protected readonly syntheticIntegrationStatus=signal('');
 protected reference=''; protected readonly saving=signal(false); protected readonly error=signal(''); protected readonly confirm=signal(false); protected readonly needsReload=signal(false); protected readonly blocked=signal(false);
 constructor(){effect(()=>{this.auth.session();this.auth.sessionVersion();this.generation++;this.reference='';this.saving.set(false);this.error.set('');this.confirm.set(false);this.needsReload.set(false);this.blocked.set(this.fence.isBlocked());});this.destroy.onDestroy(()=>{this.generation++;this.reference='';});}
 ngOnChanges():void {this.orderVersion=this.auth.sessionVersion();this.reference='';this.confirm.set(false);this.error.set('');this.needsReload.set(false);this.blocked.set(this.fence.isBlocked());}
 protected available():boolean {return this.enabled||!!this.synthetic;}
 protected eligible():boolean {const s=this.auth.session(),p=this.order?.payment;return this.available()&&s.status==='authenticated'&&s.role==='Buyer'&&this.auth.isBuyerSignedIn()&&this.orderVersion===this.auth.sessionVersion()&&!!p&&Number.isFinite(p.amountDue)&&p.amountDue===this.order.total&&typeof this.order.currency==='string'&&!!this.order.currency.trim()&&(p.method===1||p.method==='OnlinePaymentAndCollect')&&(p.status===1||p.status===2||p.status==='Unpaid'||p.status==='PendingSupplierVerification')&&(this.order.orderPaymentState===1||this.order.orderPaymentState==='AwaitingPayment');}
 protected prepare():void{if(!this.eligible()||this.saving()||this.needsReload()||this.blocked())return;if(!this.reference.trim()){this.error.set('Enter a transaction reference.');return;}this.error.set('');this.confirm.set(true);}
 protected runSyntheticReference():void{if(!this.syntheticDevelopmentEnabled)return;this.syntheticIntegrationStatus.set('Recording synthetic payment reference...');this.developmentIntegration.runPaymentReference().then(message=>this.syntheticIntegrationStatus.set(message));}
 protected cancel():void{this.reference='';this.confirm.set(false);}
 protected async submit():Promise<void>{
  if(!this.confirm()||!this.eligible()||this.saving()||this.needsReload()||this.blocked()||!this.reference.trim())return;
  const g=this.generation,v=this.auth.sessionVersion(),id=this.order.orderId,reference=this.reference.trim();
   this.saving.set(true);this.error.set('');
   if(this.synthetic){
    const outcome=await this.synthetic.submit(id,reference);
    if(!this.valid(g,v,id))return;
    this.saving.set(false);this.confirm.set(false);this.reference='';
    if(outcome==='submitted'){this.needsReload.set(true);this.refresh.emit('Synthetic reference receipt recorded for review. Payment is not confirmed.');return;}
    if(outcome==='rejected'){this.needsReload.set(true);this.error.set('The synthetic request was rejected. Reload the order.');return;}
    if(outcome==='busy'){this.error.set('Another synthetic payment submission is in progress.');return;}
    if(outcome==='unresolved'){this.blocked.set(true);this.error.set('The synthetic submission outcome is unresolved. Keep the pending operation.');return;}
    this.error.set('The session changed before the synthetic outcome could be verified.');return;
   }
  const result=await this.fence.run(()=>this.valid(g,v,id),async()=>{const value=await firstValueFrom(this.api.submitReference(id,reference));return !!value&&typeof value.orderId==='string'&&value.orderId.toLowerCase()===id.toLowerCase()&&(value.status===2||value.status==='PendingSupplierVerification');});
  if(!this.valid(g,v,id))return;
  this.saving.set(false);this.confirm.set(false);this.reference='';
  if(result==='success'){this.needsReload.set(true);this.refresh.emit('Reference submitted for review. Payment is not confirmed.');return;}
  if(result==='rejected'){this.needsReload.set(true);this.error.set('The request was rejected. Reload the order.');return;}
  if(result==='busy'){this.error.set('Another payment submission is in progress.');return;}
  if(result==='stale')return;
  this.blocked.set(true);this.error.set('The submission outcome is uncertain or coordination is unavailable. Contact support.');
 }
 protected reload():void{if(!this.saving()){this.reference='';this.refresh.emit('');}}
 private valid(g:number,v:number,id:string):boolean{return this.enabled&&!this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&this.auth.isBuyerSignedIn()&&this.orderVersion===v&&this.order?.orderId===id;}
}
