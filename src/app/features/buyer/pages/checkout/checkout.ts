import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BuyerCart } from '../../../../core/api/buyer-cart-api';
import { BuyerProfile, BuyerProfileApi } from '../../../../core/api/buyer-profile-api';
import { CheckoutPaymentMethod } from '../../../../core/api/checkout-api';
import { AuthService } from '../../../../core/services/auth.service';
import { BuyerCartStore } from '../../../../core/services/buyer-cart.store';
import { CheckoutCoordinator } from '../../../../core/services/checkout-coordinator';
@Component({selector:'app-checkout',standalone:true,imports:[RouterLink,DecimalPipe,FormsModule],templateUrl:'./checkout.html',styleUrl:'./checkout.scss'})
export class CheckoutComponent {
  private readonly auth=inject(AuthService); private readonly profileApi=inject(BuyerProfileApi); private readonly destroy=inject(DestroyRef); private sessionKey: string | undefined; private generation=0; private profileVersion=-1; private reviewedVersion=-1; private read=0; private reviewed:BuyerCart|null=null;
  protected readonly cart=inject(BuyerCartStore); protected readonly checkout=inject(CheckoutCoordinator); protected readonly profile=signal<BuyerProfile|null>(null); protected readonly profileState=signal<'loading'|'ready'|'error'>('loading'); protected readonly confirm=signal(false); protected paymentMethod:CheckoutPaymentMethod=2;
  constructor(){ effect(()=>{const session=this.auth.session(), version=this.auth.sessionVersion(); const key=JSON.stringify([session.status, session.status==='authenticated' ? session.userId : null, session.status==='authenticated' ? session.role : null, version]); if(this.sessionKey===key)return; this.sessionKey=key;const allowed=this.auth.isBuyerSignedIn();this.generation++;this.read++;this.profile.set(null);this.profileState.set('loading');this.confirm.set(false);this.reviewed=null;this.paymentMethod=2;if(allowed) untracked(()=>{this.cart.load();this.loadProfile();});});this.destroy.onDestroy(()=>this.generation++); }
  protected loadProfile():void { if (!this.auth.isBuyerSignedIn()) return; const g=this.generation,v=this.auth.sessionVersion(),r=++this.read;this.profile.set(null);this.profileState.set('loading');this.profileApi.get().subscribe({next:p=>{if(this.destroy.destroyed||g!==this.generation||v!==this.auth.sessionVersion()||r!==this.read||!this.auth.isBuyerSignedIn())return;if(!p || !['fullName','email','phone','address','district'].every(k=>{const x=(p as unknown as Record<string,unknown>)[k];return x===null||typeof x==='string';})){this.profileState.set('error');return;}this.profileVersion=v;this.profile.set(p);this.profileState.set('ready');},error:()=>{if(!this.destroy.destroyed&&g===this.generation&&v===this.auth.sessionVersion()&&r===this.read&&this.auth.isBuyerSignedIn())this.profileState.set('error');}}); }
  protected canReview():boolean { const c=this.cart.cart();return this.auth.isBuyerSignedIn() && !this.checkout.busy() && !this.checkout.blocked() && !this.checkout.result() && this.profileVersion===this.auth.sessionVersion() && this.profileState()==='ready' && !this.cart.busy() && this.cart.status()==='ready' && !!c && c.items.length>0 && c.items.every(i=>i.isAvailable); }
  protected review():void { if (!this.canReview()) return; this.reviewed=this.cart.cart();this.reviewedVersion=this.auth.sessionVersion();this.confirm.set(true); }
  protected submit():void { if (this.reviewedVersion!==this.auth.sessionVersion() || !this.confirm() || !this.canReview() || this.cart.cart()!==this.reviewed) {this.confirm.set(false);return;}this.confirm.set(false);void this.checkout.submit(Number(this.paymentMethod) as CheckoutPaymentMethod); }
  protected paymentStatus(value:number|string):string { return value===1||value==='Unpaid'?'Unpaid':String(value); }
  protected paymentLabel(value:number|string):string { return value===1||value==='OnlinePaymentAndCollect'?'Online payment and collect':value===2||value==='PayOnCollection'?'Pay on collection':'Unknown'; }
}
