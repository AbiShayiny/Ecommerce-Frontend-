import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CheckoutApi, CheckoutPaymentMethod, CheckoutResponse } from '../api/checkout-api';
import { AuthService } from './auth.service';
import { BuyerCartStore } from './buyer-cart.store';
export const CHECKOUT_PENDING_MARKER='bidlify-checkout-outcome-pending-v1';
@Injectable({providedIn:'root'})
export class CheckoutCoordinator {
  private readonly api=inject(CheckoutApi); private readonly auth=inject(AuthService); private readonly cart=inject(BuyerCartStore); private readonly destroy=inject(DestroyRef); private sessionKey: string | undefined; private generation=0;
  readonly busy=signal(false); readonly blocked=signal(false); readonly error=signal(''); readonly result=signal<CheckoutResponse|null>(null);
  constructor(){ effect(()=>{const session=this.auth.session(), version=this.auth.sessionVersion(); const key=JSON.stringify([session.status, session.status==='authenticated' ? session.userId : null, session.status==='authenticated' ? session.role : null, version]); if(this.sessionKey===key)return; this.sessionKey=key;this.generation++;this.busy.set(false);this.result.set(null);this.error.set('');this.blocked.set(this.pending());}); this.destroy.onDestroy(()=>this.generation++); }
  private pending():boolean { try { return localStorage.getItem(CHECKOUT_PENDING_MARKER)!==null; } catch { return true; } }
  private valid(g:number,v:number):boolean { return !this.destroy.destroyed && g===this.generation && v===this.auth.sessionVersion() && this.auth.isBuyerSignedIn(); }
  private responseValid(value:CheckoutResponse, method:CheckoutPaymentMethod):boolean { const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i; const sameMethod=(m:number|string)=>m===method || m===(method===1?'OnlinePaymentAndCollect':'PayOnCollection'); return !!value && Number.isFinite(value.total) && value.total>=0 && /^[A-Z]{3}$/.test(value.currency) && sameMethod(value.paymentMethod) && Array.isArray(value.orders) && value.orders.length>0 && value.orders.every(o=>o && uuid.test(o.orderId) && Number.isInteger(o.supplierId) && o.supplierId>0 && Number.isFinite(o.total) && o.total>=0 && o.currency===value.currency && sameMethod(o.paymentMethod) && (o.paymentStatus===1 || o.paymentStatus==='Unpaid')); }
  startAnother():void { if (!this.busy() && !this.blocked() && this.auth.isBuyerSignedIn()) { this.result.set(null); this.error.set(''); this.cart.load(); } }
  async reconcile():Promise<void> {
    const version=this.auth.sessionVersion(),generation=this.generation;
    if (!this.auth.isBuyerSignedIn() || this.busy() || !this.blocked() || !navigator.locks) return;
    this.busy.set(true); this.error.set('');
    try { await navigator.locks.request('bidlify-checkout-submit-v1',{mode:'exclusive',ifAvailable:true},async lock=>{
      if (!lock || !this.valid(generation,version)) return;
      const marker=localStorage.getItem(CHECKOUT_PENDING_MARKER);
      let data: {key?:unknown; method?:unknown};
      try { data=JSON.parse(marker ?? ''); } catch { this.error.set('This checkout cannot be reconciled automatically. Contact support.'); return; }
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (typeof data?.key!=='string' || !uuid.test(data.key) || (data.method!==1 && data.method!==2)) { this.error.set('This checkout cannot be reconciled automatically. Contact support.'); return; }
      const outcome=await firstValueFrom(this.api.outcome(data.key));
      if (!this.valid(generation,version)) return;
      if (outcome?.status!=='committed' || !outcome.checkout || !this.responseValid(outcome.checkout,data.method)) { this.error.set('The checkout outcome is still unresolved. Please check again later.'); return; }
      if (localStorage.getItem(CHECKOUT_PENDING_MARKER)!==marker) { this.error.set('The checkout marker changed. Please check again.'); return; }
      localStorage.removeItem(CHECKOUT_PENDING_MARKER); this.blocked.set(false); this.result.set(outcome.checkout); this.cart.load();
    }); } catch { if (this.valid(generation,version)) this.error.set('The checkout outcome could not be checked. Please try again.'); }
    finally { if (this.valid(generation,version)) this.busy.set(false); }
  }
  async submit(method:CheckoutPaymentMethod):Promise<void> {
    const snapshot=this.cart.cart(),version=this.auth.sessionVersion(),generation=this.generation;
    if (!this.auth.isBuyerSignedIn() || this.busy() || this.blocked() || this.cart.busy() || this.cart.status()!=='ready' || !snapshot || !snapshot.items.length || snapshot.items.some(i=>!i.isAvailable) || (method!==1 && method!==2)) return;
    if (!navigator.locks || typeof crypto.randomUUID!=='function') { this.blocked.set(true); this.error.set('Checkout cannot be safely coordinated in this browser.'); return; }
    this.busy.set(true); this.error.set(''); this.result.set(null);
    try { await navigator.locks.request('bidlify-checkout-submit-v1',{mode:'exclusive',ifAvailable:true},async lock=>{
      if (!this.valid(generation,version)) return;
      if (!lock) { this.error.set('Another checkout is in progress. Wait before trying again.'); return; }
      if (this.pending()) { this.blocked.set(true); this.error.set('A previous checkout outcome is uncertain. Contact support before placing another order.'); return; }
      if (this.cart.cart()!==snapshot || this.cart.busy() || this.cart.status()!=='ready') { this.error.set('The cart changed. Review the latest cart before confirming.'); return; }
      const key=crypto.randomUUID();
      try { localStorage.setItem(CHECKOUT_PENDING_MARKER,JSON.stringify({key,method})); } catch { this.blocked.set(true); this.error.set('Checkout cannot be safely coordinated in this browser.'); return; }
      if (!this.cart.beginCheckout()) { localStorage.removeItem(CHECKOUT_PENDING_MARKER); this.error.set('The cart changed. Review it before confirming.'); return; }
      try {
        const response=await firstValueFrom(this.api.place(key,method));
        if (!this.valid(generation,version)) return;
        if (!this.responseValid(response,method)) { this.blocked.set(true); this.error.set('The checkout outcome could not be verified. Contact support before placing another order.'); this.cart.finishCheckout(); return; }
        try { localStorage.removeItem(CHECKOUT_PENDING_MARKER); } catch { this.blocked.set(true); }
        this.result.set(response); this.cart.finishCheckout();
      } catch (error) {
        if (!this.valid(generation,version)) return;
        const definite=error instanceof HttpErrorResponse && [400,401,403,409,415].includes(error.status);
        if (definite) { try { localStorage.removeItem(CHECKOUT_PENDING_MARKER); } catch { this.blocked.set(true); } this.error.set(error.status===409?'The cart, stock or checkout request changed. Review the refreshed cart.':'Checkout was rejected. Review your cart and account.'); }
        else { this.blocked.set(true); this.error.set('The checkout outcome is uncertain. Contact support before placing another order.'); }
        this.cart.finishCheckout();
      }
    }); } catch { if (this.valid(generation,version)) { this.blocked.set(true); this.error.set('Checkout could not be safely coordinated. Contact support before trying again.'); } }
    finally { if (this.valid(generation,version)) this.busy.set(false); }
  }
}
