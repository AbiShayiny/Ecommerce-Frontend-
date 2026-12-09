import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminOrdersApi, AdminOrderPage } from '../../../../core/api/admin-orders-api';
import { orderPaymentState, paymentMethod, paymentStatus, validOrderId } from '../../../../core/api/buyer-orders-api';
import { AuthService } from '../../../../core/services/auth.service';

@Component({selector:'app-admin-orders',standalone:true,imports:[FormsModule,DecimalPipe],templateUrl:'./orders.html',styleUrl:'./orders.scss'})
export class AdminOrdersComponent {
  private readonly api=inject(AdminOrdersApi); private readonly auth=inject(AuthService); private readonly destroy=inject(DestroyRef);
  private generation=0; private request=0; private sessionKey:string|undefined;
  private readonly snapshot=signal<{version:number;userId:string;value:AdminOrderPage}|null>(null);
  protected readonly page=computed(()=>{const s=this.auth.session(),v=this.snapshot();return s.status==='authenticated'&&s.role==='Admin'&&v?.version===this.auth.sessionVersion()&&v.userId===s.userId?v.value:null;});
  protected readonly loading=signal(false); protected readonly error=signal('');
  protected orderId=''; protected buyerUserId=''; protected supplierId=''; protected orderState=''; protected method=''; protected payment='';
  protected readonly orderPaymentState=orderPaymentState; protected readonly paymentMethod=paymentMethod; protected readonly paymentStatus=paymentStatus;
  constructor(){effect(()=>{const s=this.auth.session(),v=this.auth.sessionVersion();const key=JSON.stringify([s.status,s.status==='authenticated'?s.role:null,s.status==='authenticated'?s.userId:null,v]);if(key===this.sessionKey)return;this.sessionKey=key;this.generation++;this.request++;this.snapshot.set(null);this.loading.set(false);this.error.set('');this.orderId='';this.buyerUserId='';this.supplierId='';this.orderState='';this.method='';this.payment='';if(this.auth.isAdminSignedIn())untracked(()=>this.load(1));});this.destroy.onDestroy(()=>this.generation++);}
  protected load(page:number):void {
    const s=this.auth.session();if(s.status!=='authenticated'||s.role!=='Admin'||!this.auth.isAdminSignedIn()||!Number.isSafeInteger(page)||page<1)return;
    const orderId=this.orderId.trim(),buyerUserId=this.buyerUserId.trim(),supplier=this.supplierId.trim();
    if((orderId&&!validOrderId(orderId))||(buyerUserId&&!validOrderId(buyerUserId))||(supplier&&(!/^\d+$/.test(supplier)||!Number.isSafeInteger(Number(supplier))||Number(supplier)<1||Number(supplier)>2147483647))){this.error.set('Enter valid order, Buyer and Supplier identifiers.');return;}
    const g=this.generation,v=this.auth.sessionVersion(),r=++this.request,userId=s.userId;this.snapshot.set(null);this.loading.set(true);this.error.set('');
    const valid=()=>{const current=this.auth.session();return !this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&r===this.request&&current.status==='authenticated'&&current.role==='Admin'&&current.userId===userId&&this.auth.isAdminSignedIn();};
    this.api.list({page,pageSize:25,orderId,buyerUserId,supplierId:supplier?Number(supplier):undefined,orderPaymentState:this.orderState,paymentMethod:this.method,paymentStatus:this.payment}).subscribe({next:value=>{if(!valid())return;this.loading.set(false);if(!value||!Array.isArray(value.items)||!Number.isSafeInteger(value.page)||value.page<1||!Number.isSafeInteger(value.pageSize)||value.pageSize<1||value.pageSize>100||!Number.isSafeInteger(value.totalCount)||value.totalCount<0||!value.items.every(i=>i&&validOrderId(i.orderId)&&validOrderId(i.buyerUserId)&&Number.isSafeInteger(i.supplierId)&&i.supplierId>0&&Number.isFinite(i.total)&&i.total>=0&&typeof i.currency==='string'&&typeof i.orderPaymentState!=='object'&&typeof i.paymentMethod!=='object'&&(i.paymentStatus===null||['number','string'].includes(typeof i.paymentStatus)))){this.error.set('Order summaries could not be verified.');return;}this.snapshot.set({version:v,userId,value});},error:()=>{if(valid()){this.loading.set(false);this.error.set('Order summaries are unavailable. Please retry.');}}});
  }
}
