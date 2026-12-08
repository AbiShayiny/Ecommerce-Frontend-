import { Injectable, signal } from '@angular/core';

/** Search text shared by the navbar and public catalogue. */
@Injectable({ providedIn: 'root' })
export class CatalogSearchService {
  readonly query = signal('');
}
