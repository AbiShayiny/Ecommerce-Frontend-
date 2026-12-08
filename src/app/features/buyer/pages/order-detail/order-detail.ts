import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BuyerOrderDetail, BuyerOrdersApi, orderPaymentState, paymentMethod, paymentStatus, validOrderId } from '../../../../core/api/buyer-orders-api';
import { AuthService } from '../../../../core/services/auth.service';
import { BuyerReviewComponent } from './buyer-review';
import { BuyerPickupComponent } from '../pickup/pickup';
import { PaymentReferenceComponent } from '../payment-reference/payment-reference';
@Component({selector:'app-order-detail',standalone:true,imports:[RouterLink,DatePipe,DecimalPipe,BuyerPickupComponent,PaymentReferenceComponent,BuyerReviewComponent],templateUrl:'./order-detail.html',styleUrl:'./order-detail.scss'})
export class OrderDetailComponent {
  private readonly api=inject(BuyerOrdersApi); private readonly auth=inject(AuthService); private readonly route=inject(ActivatedRoute); private readonly destroy=inject(DestroyRef); private generation=0; private request=0; private readonly id=signal('');
  private readonly snapshot=signal<{version:number;id:string;value:BuyerOrderDetail}|null>(null); protected readonly order=computed(()=>{const s=this.auth.session(),value=this.snapshot();return s.status==='authenticated' && s.role==='Buyer' && value?.version===this.auth.sessionVersion() && value.id===this.id()?value.value:null;}); protected readonly loading=signal(false); protected readonly error=signal(''); protected readonly orderPaymentState=orderPaymentState; protected readonly paymentMethod=paymentMethod; protected readonly paymentStatus=paymentStatus;
  constructor(){this.route.paramMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params=>this.id.set(params.get('id')??''));effect(()=>{this.auth.session();this.auth.sessionVersion();const allowed=this.auth.isBuyerSignedIn(), id=this.id();this.generation++;this.request++;this.snapshot.set(null);this.loading.set(false);this.error.set('');if(allowed)untracked(()=>this.load(id));});this.destroy.onDestroy(()=>this.generation++);}
  protected refreshPayment(_message:string):void {this.load(this.id());}
  protected retry():void {this.load(this.id());}
  private load(id:string):void {if(!this.auth.isBuyerSignedIn())return;if(!validOrderId(id)){this.error.set('Order not found.');return;}const g=this.generation,v=this.auth.sessionVersion(),r=++this.request;this.snapshot.set(null);this.loading.set(true);this.error.set('');this.api.detail(id).subscribe({next:value=>{if(!this.valid(g,v,r))return;this.loading.set(false);if(!value||typeof value.orderId!=='string'||value.orderId.toLowerCase()!==id.toLowerCase()||!Array.isArray(value.items)||!value.items.every(i=>i&&typeof i.productName==='string'&&Number.isInteger(i.quantity)&&Number.isFinite(i.unitPrice)&&Number.isFinite(i.lineTotal))||!Number.isFinite(value.total)){this.error.set('Order details could not be verified.');return;}this.snapshot.set({version:v,id,value});},error:e=>{if(!this.valid(g,v,r))return;this.loading.set(false);this.error.set(e.status===404?'Order not found.':e.status===409?'The order payment record is unavailable.':'Order details are unavailable. Please retry.');}});}
  private valid(g:number,v:number,r:number):boolean{return !this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&r===this.request&&this.auth.isBuyerSignedIn();}
}
