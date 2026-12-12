import { Component, output } from '@angular/core';
import { QuickViewCartAction } from '../product-quick-view-modal/product-quick-view-modal';

@Component({
  selector: 'app-sponsored-carousel',
  standalone: true,
  templateUrl: './sponsored-carousel.html',
  styleUrl: './sponsored-carousel.scss',
})
export class SponsoredCarouselComponent {
  readonly addToCart = output<QuickViewCartAction>();
  readonly buyNow = output<QuickViewCartAction>();
}
