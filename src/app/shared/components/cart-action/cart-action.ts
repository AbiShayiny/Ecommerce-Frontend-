import { Component, Injector, inject, input } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { BuyerCartStore } from '../../../core/services/buyer-cart.store';
@Component({selector:'app-cart-action',standalone:true,template:`
  @if (auth.isBuyerSignedIn()) {
    <button type="button" [disabled]="!inStock() || cart().busy() || cart().status() !== 'ready' || !cart().cart()" (click)="add()">{{ cart().busy() ? 'Updating cart...' : 'Add to cart' }}</button>
    @if (cart().message()) { <span role="status">{{ cart().message() }}</span> }
    @if (cart().status() === 'loading') { <span role="status">Loading cart...</span> }
    @if (cart().status() === 'error') { <span role="alert">Cart unavailable. <button type="button" (click)="cart().load()">Retry</button></span> }
    @if (cart().error() && cart().status() !== 'error') { <span role="alert">{{ cart().error() }}</span> }
  } @else if (auth.session().status === 'authenticated') {
    <p>Sign in as a Buyer to use the cart.</p>
  } @else {
    <button type="button" [disabled]="!inStock()" (click)="signIn()">Sign in to add to cart</button>
  }
`})
export class CartActionComponent {
  readonly productId=input.required<number>(); readonly inStock=input.required<boolean>(); protected readonly auth=inject(AuthService); private readonly injector=inject(Injector);
  protected cart():BuyerCartStore { return this.injector.get(BuyerCartStore); }
  protected add():void { if (this.auth.isBuyerSignedIn() && this.inStock()) this.cart().add(this.productId(),1); }
  protected signIn():void { if (this.auth.session().status !== 'authenticated') this.auth.openGoogleSignIn(); }
}
