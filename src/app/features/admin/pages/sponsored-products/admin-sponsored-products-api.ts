import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SponsoredPromotionsApi, SponsoredPromotionRecord } from '../../../../core/api/sponsored-promotions.api';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({ selector:'app-admin-sponsored-products-api', standalone:true, imports:[DecimalPipe,FormsModule,EmptyStateComponent,StatusBadgeComponent], template:`
<main class="adm-page"><h1>Sponsored Product Management</h1><p>Verify synthetic payment submissions and approve eligible sponsored placements.</p>@if (feedback()) { <p role="status">{{ feedback() }}</p> }<section class="panel card"><h2>Promotion Requests</h2>@if (loading()) { <p role="status">Loading promotion requests...</p> } @else if (!promotions().length) { <app-empty-state title="No promotion requests" description="Approved supplier promotion requests will appear here." /> } @else { <table><thead><tr><th>Supplier</th><th>Product</th><th>Plan</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead><tbody>@for (promotion of promotions(); track promotion.id) { <tr><td>{{ promotion.supplierName }}</td><td>#{{ promotion.productId }}</td><td>{{ promotion.planName }}<br />LKR {{ promotion.price | number }}</td><td><app-status-badge [status]="paymentLabel(promotion.paymentStatus)" /></td><td><app-status-badge [status]="statusLabel(promotion.status)" /></td><td>@if (statusLabel(promotion.status)==='Payment Verification') { <button type="button" (click)="verify(promotion.id)">Verify payment</button> } @if (statusLabel(promotion.status)==='Pending Approval') { <button type="button" (click)="approve(promotion.id)">Approve</button> } @if (!['Active','Expired','Rejected'].includes(statusLabel(promotion.status))) { <input [attr.aria-label]="'Rejection reason for ' + promotion.id" [ngModel]="reason()" (ngModelChange)="reason.set($event)" placeholder="Reason" /><button type="button" (click)="reject(promotion.id)">Reject</button> }</td></tr> }</tbody></table> }</section></main>` })
export class AdminSponsoredProductsApiComponent {
  private readonly api=inject(SponsoredPromotionsApi); private readonly destroy=inject(DestroyRef); protected readonly promotions=signal<SponsoredPromotionRecord[]>([]); protected readonly loading=signal(true); protected readonly feedback=signal(''); protected readonly reason=signal('');
  constructor(){this.load();}
  private load(){this.api.admin().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:items=>{this.promotions.set(items);this.loading.set(false);},error:()=>{this.loading.set(false);this.feedback.set('Promotion requests are unavailable.')}});}
  private replace(item:SponsoredPromotionRecord){this.promotions.update(items=>items.map(existing=>existing.id===item.id?item:existing));}
  protected verify(id:string){this.api.verifyPayment(id).subscribe({next:item=>{this.replace(item);this.feedback.set('Payment verified.');},error:()=>this.feedback.set('Payment verification failed.')});}
  protected approve(id:string){this.api.approve(id).subscribe({next:item=>{this.replace(item);this.feedback.set('Promotion approved.');},error:()=>this.feedback.set('Promotion approval failed.')});}
  protected reject(id:string){const reason=this.reason().trim();if(!reason){this.feedback.set('A rejection reason is required.');return;}this.api.reject(id,reason).subscribe({next:item=>{this.replace(item);this.feedback.set('Promotion rejected.');this.reason.set('');},error:()=>this.feedback.set('Promotion rejection failed.')});}
  protected statusLabel(value:string|number){return typeof value==='number'?(['Pending Payment','Payment Verification','Pending Approval','Active','Rejected','Expired'][value]??String(value)):value.replace(/([a-z])([A-Z])/g,'$1 $2');}
  protected paymentLabel(value:string|number){return typeof value==='number'?(['Unpaid','Submitted','Verified','Failed'][value]??String(value)):value;}
}
