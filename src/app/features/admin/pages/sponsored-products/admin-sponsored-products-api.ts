import { Component } from '@angular/core';

@Component({
  selector: 'app-admin-sponsored-products-api',
  standalone: true,
  template: `
    <main class="adm-page">
      <h1>Sponsored Product Management</h1>
      <section class="panel card" role="status">
        <h2>Sponsored promotions are unavailable</h2>
        <p>
          The configured backend does not provide promotion review, payment
          verification, approval, or rejection operations. No promotion action
          was submitted.
        </p>
      </section>
    </main>
  `
})
export class AdminSponsoredProductsApiComponent {}
