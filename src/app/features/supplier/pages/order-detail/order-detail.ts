import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
@Component({selector:'app-supplier-order-detail',standalone:true,imports:[RouterLink],template:'<div><h1>Order details unavailable</h1><p>Supplier order details are not available. The order list shows the authorized summary.</p><a routerLink="/supplier/orders">Back to orders</a></div>'})
export class SupplierOrderDetailComponent {}
