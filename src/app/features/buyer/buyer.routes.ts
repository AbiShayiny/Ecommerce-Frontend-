import { Routes } from '@angular/router';
import { NotificationInboxComponent } from '../../shared/components/notifications/notification-inbox';
import { buyerAuthGuard } from '../../core/guards/auth.guards';
import { AiAssistantPageComponent } from './pages/ai-assistant/ai-assistant';
import { BiddingSettingsComponent } from './pages/bidding-settings/bidding-settings';
import { CartComponent } from './pages/cart/cart';
import { CategoriesComponent } from './pages/categories/categories';
import { CheckoutComponent } from './pages/checkout/checkout';
import { HomeComponent } from './pages/home/home';
import { MyOrdersComponent } from './pages/my-orders/my-orders';
import { OrderConfirmationComponent } from './pages/order-confirmation/order-confirmation';
import { OrderDetailComponent } from './pages/order-detail/order-detail';
import { PublicProductDetailComponent } from './pages/product-detail/public-product-detail';
import { ProductsComponent } from './pages/products/products';
import { BuyerProfileComponent } from './pages/profile/profile';
import { SavedProductsComponent } from './pages/saved-products/saved-products';

export const BUYER_ROUTES: Routes = [
  {
    path: '',
    component: HomeComponent,
    title: 'BIDLIFY â€” Electronics E-Commerce (Click & Collect)',
  },
  {
    path: 'products',
    component: ProductsComponent,
    title: 'Shop All Electronics â€” BIDLIFY',
  },
  {
    path: 'products/:id',
    component: PublicProductDetailComponent,
    title: 'Product Details â€” BIDLIFY',
  },
  {
    path: 'categories',
    component: CategoriesComponent,
    title: 'Electronics Categories â€” BIDLIFY',
  },
  {
    path: 'categories/:slug',
    component: ProductsComponent,
    title: 'Electronics Category â€” BIDLIFY',
  },
  { path: 'notifications', component: NotificationInboxComponent, canActivate: [buyerAuthGuard], title: 'Notifications' },
  { path: 'bidding', component: BiddingSettingsComponent, canActivate: [buyerAuthGuard], title: 'Bidding Requests' },
  { path: 'saved-products', component: SavedProductsComponent, canActivate: [buyerAuthGuard], title: 'Saved Products' },
  { path: 'profile', component: BuyerProfileComponent, canActivate: [buyerAuthGuard], title: 'Buyer Profile' },
  {
    path: 'cart',
    component: CartComponent,
    canActivate: [buyerAuthGuard],
    title: 'Shopping Cart â€” BIDLIFY',
  },
  {
    path: 'checkout',
    component: CheckoutComponent,
    canActivate: [buyerAuthGuard],
    title: 'Checkout (Click & Collect) â€” BIDLIFY',
  },
  {
    path: 'order-confirmation/:id',
    component: OrderConfirmationComponent,
    canActivate: [buyerAuthGuard],
    title: 'Order Confirmation â€” BIDLIFY',
  },
  {
    path: 'orders',
    component: MyOrdersComponent,
    canActivate: [buyerAuthGuard],
    title: 'My Orders â€” BIDLIFY',
  },
  {
    path: 'orders/:id',
    component: OrderDetailComponent,
    canActivate: [buyerAuthGuard],
    title: 'Order Details â€” BIDLIFY',
  },
  {
    path: 'ai-assistant',
    component: AiAssistantPageComponent,
    title: 'AI Assistant â€” BIDLIFY',
  },
];
