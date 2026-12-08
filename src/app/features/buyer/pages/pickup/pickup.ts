import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, Input, OnChanges, computed, effect, inject, signal, untracked } from '@angular/core';
import { PickupApi, PickupDetails } from '../../../../core/api/pickup-api';
import { validOrderId } from '../../../../core/api/buyer-orders-api';
import { AuthService } from '../../../../core/services/auth.service';
@Component({selector:'app-buyer-pickup',standalone:true,imports:[DatePipe,DecimalPipe],template:`
<section><h2>Collection details</h2>
@if (loading()) { <p role="status">Loading collection details...</p> }
@if (error()) { <p role="alert">{{ error() }} <button type="button" (click)="load()">Retry</button></p> }
@if (details(); as p) { <p>Collection status: {{ p.pickupStatus }}</p><p>Payment: {{ p.payment.method }} · {{ p.payment.status }} · {{ p.payment.currency }} {{ p.payment.amountDue | number:'1.2-2' }}</p>
@if (p.collectionLocation; as location) { <p>Collection location: {{ location.address }}, {{ location.district }}</p> } @else { <p>Collection location is unavailable.</p> }
@if (p.instructions) { <p>{{ p.instructions }}</p> }<p>May arrive for pickup: {{ p.eligibility.canArriveForPickup ? 'Yes' : 'Not currently' }}</p><p>Collection confirmation eligible: {{ p.eligibility.canConfirmCollection ? 'Yes' : 'Not currently' }}</p>
@if (p.eligibility.reasonCodes.length) { <p>Conditions: {{ p.eligibility.reasonCodes.join(', ') }}</p> } @if (p.readyAtUtc) { <p>Ready: {{ p.readyAtUtc | date:'medium' }}</p> } @if (p.collectedAtUtc) { <p>Collected: {{ p.collectedAtUtc | date:'medium' }}</p> }
<p>The current service does not provide pickup codes.</p> }
</section>`})
export class BuyerPickupComponent implements OnChanges {
 @Input({required:true}) orderId=''; private readonly api=inject(PickupApi); private readonly auth=inject(AuthService); private readonly destroy=inject(DestroyRef); private generation=0; private request=0; private readonly inputId=signal('');
 private readonly snapshot=signal<{version:number;id:string;value:PickupDetails}|null>(null); protected readonly details=computed(()=>{const s=this.auth.session(),v=this.snapshot();return s.status==='authenticated'&&s.role==='Buyer'&&v?.version===this.auth.sessionVersion()&&v.id===this.inputId()?v.value:null;}); protected readonly loading=signal(false); protected readonly error=signal('');
 constructor(){effect(()=>{this.auth.session();this.auth.sessionVersion();const allowed=this.auth.isBuyerSignedIn(),id=this.inputId();this.generation++;this.request++;this.snapshot.set(null);this.loading.set(false);this.error.set('');if(allowed&&id)untracked(()=>this.load());});this.destroy.onDestroy(()=>this.generation++);}
 ngOnChanges():void {this.inputId.set(this.orderId);}
 protected load():void {const id=this.inputId();if(!this.auth.isBuyerSignedIn()||!validOrderId(id))return;const g=this.generation,v=this.auth.sessionVersion(),r=++this.request;this.snapshot.set(null);this.loading.set(true);this.error.set('');this.api.details(id).subscribe({next:value=>{if(!this.valid(g,v,r))return;this.loading.set(false);if(!value||typeof value.orderId!=='string'||value.orderId.toLowerCase()!==id.toLowerCase()||!value.payment||!value.eligibility||typeof value.eligibility.canArriveForPickup!=='boolean'||typeof value.eligibility.canConfirmCollection!=='boolean'||!Array.isArray(value.eligibility.reasonCodes)){this.error.set('Collection details could not be verified.');return;}this.snapshot.set({version:v,id,value});},error:e=>{if(!this.valid(g,v,r))return;this.loading.set(false);this.error.set(e.status===404?'Collection details not found.':e.status===409?'The payment record is inconsistent.':'Collection details are unavailable.');}});}
 private valid(g:number,v:number,r:number):boolean{return !this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&r===this.request&&this.auth.isBuyerSignedIn();}
}
