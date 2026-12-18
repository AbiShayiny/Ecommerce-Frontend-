import { Component } from '@angular/core';

@Component({
  selector: 'app-supplier-promotions-api',
  standalone: true,
  template: `
    <main class="sup-page">
      <h1>Promote My Product</h1>
      <section class="panel card" role="status">
        <h2>Sponsored promotions are unavailable</h2>
        <p>
          The configured backend does not provide promotion plans, requests, or
          payment operations. No promotion or payment request was submitted.
        </p>
      </section>
    </main>
  `
})
export class SupplierPromotionsApiComponent {}
