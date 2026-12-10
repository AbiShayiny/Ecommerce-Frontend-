import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SupplierOrderDetails, SupplierOrdersApi } from '../../../../core/api/supplier-orders-api';
import { AuthService } from '../../../../core/services/auth.service';

@Component({selector:'app-supplier-order-detail',standalone:true,imports:[RouterLink,DatePipe,DecimalPipe],template:`
<section class="sup-page"><h1>Order details</h1><a routerLink="/supplier/orders">Back to orders</a>
@if(loading()){<p role="status">Loading order details...</p>}
@if(error()){<p role="alert">{{error()}} <button type="button" [disabled]="loading()" (click)="load()">Retry</button></p>}
@if(order();as o){<dl><dt>Order ID</dt><dd>{{o.orderId}}</dd><dt>Created</dt><dd>{{o.createdAtUtc?(o.createdAtUtc|date:'medium'):'Unavailable'}}</dd><dt>Total</dt><dd>{{o.currency}} {{o.total|number:'1.2-2'}}</dd><dt>Payment state</dt><dd>{{o.orderPaymentState}}</dd><dt>Payment</dt><dd>{{o.payment?.method??'Unavailable'}} · {{o.payment?.status??'Unavailable'}} · {{o.payment?.amountDue??'Unavailable'}}</dd><dt>Fulfillment</dt><dd>{{o.fulfillmentProgress}}</dd><dt>Preparing</dt><dd>{{o.preparingAtUtc?(o.preparingAtUtc|date:'medium'):'—'}}</dd><dt>Ready</dt><dd>{{o.readyAtUtc?(o.readyAtUtc|date:'medium'):'—'}}</dd><dt>Collected</dt><dd>{{o.collectedAtUtc?(o.collectedAtUtc|date:'medium'):'—'}}</dd></dl><h2>Items</h2>@if(!o.items.length){<p>No items were returned.</p>}@else{<ul>@for(item of o.items;track $index){<li>{{item.productName}} · {{item.quantity}} × {{item.unitPrice|number:'1.2-2'}} = {{item.lineTotal|number:'1.2-2'}}</li>}</ul>}}
</section>`})
export class SupplierOrderDetailComponent {
 private readonly api=inject(SupplierOrdersApi); private readonly route=inject(ActivatedRoute); private readonly auth=inject(AuthService); private readonly destroy=inject(DestroyRef); private generation=0; private request=0; private readonly snapshot=signal<{version:number;userId:string;value:SupplierOrderDetails}|null>(null);
 protected readonly order=computed(()=>{const s=this.auth.session(),v=this.snapshot();return s.status==='authenticated'&&s.role==='Supplier'&&this.auth.isApprovedSupplier()&&v?.version===this.auth.sessionVersion()&&v.userId===s.userId?v.value:null;});
 protected readonly loading=signal(false); protected readonly error=signal(''); private orderId='';
 constructor(){this.orderId=this.route.snapshot.paramMap.get('id')??'';effect(()=>{const version=this.auth.sessionVersion(),approved=this.auth.isApprovedSupplier();this.generation++;this.request++;this.snapshot.set(null);this.loading.set(false);this.error.set('');if(approved)untracked(()=>this.load());});this.destroy.onDestroy(()=>this.generation++);}
 protected load():void {if(!this.auth.isApprovedSupplier()||this.loading()||!this.orderId)return;const g=this.generation,v=this.auth.sessionVersion(),s=this.auth.session(),r=++this.request;if(s.status!=='authenticated')return;this.snapshot.set(null);this.loading.set(true);this.error.set('');this.api.detail(this.orderId).subscribe({next:value=>{if(!this.valid(g,v,r))return;this.loading.set(false);if(!value||value.orderId?.toLowerCase()!==this.orderId.toLowerCase()||!Array.isArray(value.items)||!Number.isFinite(value.total)||!value.items.every(i=>i&&Number.isInteger(i.productId)&&Number.isInteger(i.quantity)&&Number.isFinite(i.lineTotal))){this.error.set('Order details could not be verified.');return;}this.snapshot.set({version:v,userId:s.userId,value});},error:(e:HttpErrorResponse)=>{if(!this.valid(g,v,r))return;this.loading.set(false);this.error.set(e.status===404?'Order not found or unavailable.':'Order details are unavailable. Please retry.');}});}
 private valid(g:number,v:number,r:number):boolean{return !this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&r===this.request&&this.auth.isApprovedSupplier();}
}
