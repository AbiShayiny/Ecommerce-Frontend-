import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicProductsService } from '../../../../core/api/public-products.service';
import { BuyerCartStore } from '../../../../core/services/buyer-cart.store';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';
@Component({selector:'app-cart',standalone:true,imports:[RouterLink,DecimalPipe,BackButtonComponent],templateUrl:'./cart.html',styleUrl:'./cart.scss'})
export class CartComponent {
  protected readonly cart=inject(BuyerCartStore); private readonly products=inject(PublicProductsService); protected readonly failedImages=signal<number[]>([]);
  protected change(id:number,quantity:number):void { this.cart.update(id,quantity); }
  protected remove(id:number):void { this.cart.remove(id); }
  protected imageUrl(id:number,image:number,value:string|null):string { return value ? this.products.resolveImageUrl(value) : this.products.imageUrl(id,image); }
  protected imageFailed(id:number):void { this.failedImages.update(values=>[...values,id]); }
}
