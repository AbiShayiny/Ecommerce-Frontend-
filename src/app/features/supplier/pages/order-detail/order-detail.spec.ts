import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { of, Subject } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { SupplierOrdersApi } from '../../../../core/api/supplier-orders-api';
import { SupplierOrderDetailComponent } from './order-detail';

const id='11111111-1111-4111-8111-111111111111';
const detail={orderId:id,orderPaymentState:'AwaitingPayment',total:12,currency:'LKR',payment:{method:'PayOnCollection',status:'Unpaid',amountDue:12,confirmedAtUtc:null},items:[{productId:7,productName:'Synthetic item',quantity:2,unitPrice:6,lineTotal:12}],createdAtUtc:'2026-01-01T00:00:00Z',fulfillmentProgress:'Received',preparingAtUtc:null,readyAtUtc:null,collectedAtUtc:null};
function setup(response:any){const session=signal<any>({status:'authenticated',role:'Supplier',userId:'supplier',expiresAt:Date.now()+100000}),api={detail:vi.fn(()=>response)};TestBed.configureTestingModule({imports:[SupplierOrderDetailComponent],providers:[{provide:ActivatedRoute,useValue:{snapshot:{paramMap:{get:()=>id}}}},{provide:AuthService,useValue:{session,sessionVersion:()=>1,isApprovedSupplier:()=>true}},{provide:SupplierOrdersApi,useValue:api}]});const fixture=TestBed.createComponent(SupplierOrderDetailComponent);fixture.detectChanges();return {fixture,api,session};}
describe('Supplier order detail',()=>{
 it('renders only the Supplier detail projection and its items',()=>{const x=setup(of(detail));expect(x.api.detail).toHaveBeenCalledWith(id);expect(x.fixture.nativeElement.textContent).toContain('Synthetic item');expect(x.fixture.nativeElement.textContent).toContain('LKR 12.00');expect(x.fixture.nativeElement.textContent).not.toContain('Buyer');x.fixture.destroy();});
 it('shows loading and retryable errors',()=>{const pending=new Subject<any>(),x=setup(pending);expect(x.fixture.nativeElement.textContent).toContain('Loading order details');pending.error({status:503});x.fixture.detectChanges();expect(x.fixture.nativeElement.textContent).toContain('Please retry');x.fixture.destroy();});
 it('shows a safe not-found state',()=>{const x=setup({subscribe:(observer:any)=>observer.error({status:404})});expect(x.fixture.nativeElement.textContent).toContain('Order not found');x.fixture.destroy();});
 it('discards a response after Supplier session changes',()=>{const pending=new Subject<any>(),x=setup(pending);x.session.set({status:'authenticated',role:'Supplier',userId:'other',expiresAt:Date.now()+100000});pending.next(detail);x.fixture.detectChanges();expect(x.fixture.nativeElement.textContent).not.toContain('Synthetic item');x.fixture.destroy();});
});
