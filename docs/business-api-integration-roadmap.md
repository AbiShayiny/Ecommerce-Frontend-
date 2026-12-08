# Business API integration roadmap

Baseline: frontend `feature/business-api-integration` at `6a32ce6`; merged Backend `origin/develop` at `c9f7057`. Source-only planning; no business API implementation or runtime acceptance in this phase. All 77 distinct controller method-and-route pairs reconstructed from the merged source match the earlier Swagger inventory after route-constraint normalization; 26 migration files were independently counted. Program's extra mapped endpoints are isolated authorization self-test routes, not business API operations. Source equality with the merged commit was checked excluding pre-existing generated bin/obj files.

## Counting rules

An operation is integrated only when an actual frontend flow invokes it; a typed transport alone is insufficient. Profile GETs count as integrated because the account profile service invokes them. Public categories is integrated across the Supplier registration selector, category page, home and navbar. Remaining includes partial, blocked, and absent UI operations; it is not a claim that all require a new endpoint. Google and AI status describe current configuration, not impossibility of implementing UI. The exact operation-level contract details and source-review caveats are in [the API inventory](api-openapi-inventory.md).

| Module | Merged operations | Integrated | Partial | Remaining including partial |
|---|---:|---:|---:|---:|
| Categories | 9 | 9 | 0 | 0 |
| Orders, checkout and pickup | 9 | 7 | 1 | 2 |
| Products and images | 16 | 13 | 3 | 3 |
| Account profiles | 6 | 6 | 0 | 0 |
| Admin users and suppliers | 10 | 9 | 0 | 1 |
| AI assistant | 3 | 0 | 2 | 3 |
| Authentication | 11 | 9 | 0 | 2 |
| Cart | 4 | 4 | 0 | 0 |
| Notifications | 2 | 2 | 0 | 0 |
| Payments | 2 | 0 | 0 | 2 |
| Reviews | 4 | 2 | 2 | 2 |
| Supplier collection | 1 | 0 | 0 | 1 |

## Endpoint-level mapping

The UI column names candidate integration locations; portal shells intentionally suppress business routes, and presence of a page does not mean the endpoint is integrated. Authenticated routes still require Backend ownership and state checks.

| Operation | Module | Access in existing inventory | Classification | Frontend mapping |
|---|---|---|---|---|
| `GET /api/admin/categories` | Categories | Admin | Integrated | src/app/features/admin/pages/categories |
| `POST /api/admin/categories` | Categories | Admin | Integrated | src/app/features/admin/pages/categories |
| `GET /api/admin/categories/{id}` | Categories | Admin | Integrated | src/app/features/admin/pages/categories |
| `PUT /api/admin/categories/{id}` | Categories | Admin | Integrated | src/app/features/admin/pages/categories |
| `PATCH /api/admin/categories/{id}/deactivate` | Categories | Admin | Integrated | src/app/features/admin/pages/categories |
| `PATCH /api/admin/categories/{id}/reactivate` | Categories | Admin | Integrated | src/app/features/admin/pages/categories |
| `GET /api/admin/orders` | Orders, checkout and pickup | Admin | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `GET /api/admin/products/images/pending` | Products and images | Admin | Integrated | src/app/features/admin/pages/products |
| `PUT /api/admin/products/{productId}/images/{imageId}/moderation-status` | Products and images | Admin | Partial: pending-queue context only | src/app/features/admin/pages/products |
| `GET /api/admin/products/{productId}/images/{imageId}` | Products and images | Admin | Partial: pending-queue context only | src/app/features/admin/pages/products |
| `PUT /api/admin/products/{productId}/moderation-status` | Products and images | Admin | Partial: pending-queue context only | src/app/features/admin/pages/products |
| `GET /api/admin/profile` | Account profiles | Admin | Integrated | src/app/core/services/account-profile.service.ts; supplier/pages/profile |
| `PUT /api/admin/profile` | Account profiles | Admin | Integrated | src/app/features/admin/pages/profile |
| `GET /api/admin/suppliers` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/suppliers |
| `GET /api/admin/suppliers/{id}` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/suppliers |
| `GET /api/admin/suppliers/{id}/documents/{documentType}` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/suppliers |
| `GET /api/admin/suppliers/pending` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/suppliers |
| `POST /api/admin/suppliers/{id}/approve` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/suppliers |
| `POST /api/admin/suppliers/{id}/reject` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/suppliers |
| `PUT /api/admin/suppliers/{supplierId}/approval-status` | Admin users and suppliers | Admin | Not integrated | src/app/features/admin/pages/users; admin/pages/suppliers |
| `GET /api/admin/users` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/users |
| `GET /api/admin/users/{userId}` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/users |
| `PUT /api/admin/users/{userId}/account-status` | Admin users and suppliers | Admin | Integrated | src/app/features/admin/pages/users |
| `POST /api/assistant/conversations` | AI assistant | Buyer | Partial: provider-gated empty conversations | shared assistant conversation; Buyer assistant page and widget |
| `GET /api/assistant/conversations/{conversationId}` | AI assistant | Buyer | Partial: current-session conversations only | shared assistant conversation; Buyer assistant page and widget |
| `POST /api/assistant/conversations/{conversationId}/messages` | AI assistant | Buyer | Blocked: AI provider unconfigured | src/app/core/services/ai-assistant.service.ts; buyer/pages/ai-assistant |
| `POST /api/auth/password-reset` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/auth/password-reset/confirm` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/auth/login` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/auth/refresh` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/auth/logout` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/auth/register/buyer` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/auth/google/sign-in` | Authentication | Public | Blocked: Google unconfigured | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/auth/google/challenge` | Authentication | Public | Blocked: Google unconfigured | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `GET /api/buyer/profile` | Account profiles | Buyer | Integrated | src/app/core/services/account-profile.service.ts; buyer/pages/profile |
| `PUT /api/buyer/profile` | Account profiles | Buyer | Integrated | buyer/pages/profile |
| `GET /api/cart` | Cart | Buyer | Integrated | buyer/pages/cart; public product detail; buyer-cart.store |
| `POST /api/cart/items` | Cart | Buyer | Integrated | buyer/pages/cart; public product detail; buyer-cart.store |
| `PUT /api/cart/items/{productId}` | Cart | Buyer | Integrated | buyer/pages/cart; public product detail; buyer-cart.store |
| `DELETE /api/cart/items/{productId}` | Cart | Buyer | Integrated | buyer/pages/cart; public product detail; buyer-cart.store |
| `GET /api/categories` | Categories | Public | Integrated | Public home, navbar, categories and catalogue filter; supplier registration |
| `POST /api/checkout` | Orders, checkout and pickup | Buyer | Integrated | buyer/pages/checkout |
| `GET /api/notifications` | Notifications | Buyer, Supplier, Admin | Integrated | shared notification inbox |
| `PUT /api/notifications/{notificationId}/read` | Notifications | Buyer, Supplier, Admin | Integrated | shared notification inbox |
| `PUT /api/orders/{orderId}/payment/submission` | Payments | Buyer | Not integrated: production gated | buyer/pages/order-detail (development tests only) |
| `POST /api/supplier/orders/{orderId}/payment/confirm` | Payments | Supplier | Not integrated: gated | No active UI consumer |
| `POST /api/orders/{orderId}/review` | Reviews | Buyer | Integrated | buyer/pages/order-detail |
| `GET /api/orders` | Orders, checkout and pickup | Buyer | Integrated | buyer/pages/my-orders |
| `GET /api/orders/{orderId}` | Orders, checkout and pickup | Buyer | Integrated | buyer/pages/order-detail |
| `GET /api/orders/{orderId}/pickup` | Orders, checkout and pickup | Buyer | Integrated | buyer/pages/order-detail and pickup |
| `GET /api/products/{productId}/reviews` | Reviews | Public | Integrated | buyer/pages/product-detail/public-product-detail |
| `GET /api/products/{productId}` | Products and images | Public | Integrated | Buyer product-detail route; invalid and legacy IDs show not found |
| `GET /api/products/{productId}/images/{imageId}` | Products and images | Public | Integrated | Buyer product-detail route uses image IDs from detail response |
| `GET /api/products` | Products and images | Public | Integrated | Buyer catalogue and category-filtered product listings |
| `PUT /api/reviews/{reviewId}` | Reviews | Buyer | Partial | buyer/pages/order-detail (newly created review only) |
| `DELETE /api/reviews/{reviewId}` | Reviews | Buyer | Partial | buyer/pages/order-detail (newly created review only) |
| `POST /api/supplier/login` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `GET /api/supplier/categories` | Categories | Supplier | Integrated | supplier/pages/profile |
| `PUT /api/supplier/categories` | Categories | Supplier | Integrated | supplier/pages/profile |
| `PUT /api/supplier/collection-information` | Supplier collection | Supplier | Not integrated | supplier/pages/profile |
| `PUT /api/supplier/orders/{orderId}/progress` | Orders, checkout and pickup | Supplier | Integrated | supplier/pages/orders |
| `GET /api/supplier/orders` | Orders, checkout and pickup | Supplier | Integrated | supplier/pages/orders and dashboard |
| `PUT /api/supplier/orders/{orderId}/pickup/ready` | Orders, checkout and pickup | Supplier | Integrated | supplier/pages/orders |
| `PUT /api/supplier/orders/{orderId}/pickup/confirm` | Orders, checkout and pickup | Supplier | Partial: production gated; no secure handover verification | supplier/pages/orders (development tests only) |
| `POST /api/supplier/products/{productId}/images` | Products and images | Supplier | Integrated | supplier/pages/product-detail and product-images |
| `DELETE /api/supplier/products/{productId}/images/{imageId}` | Products and images | Supplier | Integrated | supplier/pages/product-detail and product-images |
| `PUT /api/supplier/products/{productId}/images/order` | Products and images | Supplier | Integrated | supplier/pages/product-detail and product-images |
| `GET /api/supplier/products` | Products and images | Supplier | Integrated | supplier/pages/products |
| `POST /api/supplier/products` | Products and images | Supplier | Integrated | supplier/pages/product-create |
| `GET /api/supplier/products/{productId}` | Products and images | Supplier | Integrated | supplier/pages/product-detail |
| `PUT /api/supplier/products/{productId}` | Products and images | Supplier | Integrated | supplier/pages/product-edit |
| `PUT /api/supplier/products/{productId}/publish` | Products and images | Supplier | Integrated | supplier/pages/product-detail |
| `PUT /api/supplier/products/{productId}/deactivate` | Products and images | Supplier | Integrated | supplier/pages/product-detail |
| `GET /api/supplier/profile` | Account profiles | Supplier | Integrated | src/app/core/services/account-profile.service.ts; supplier/pages/profile |
| `PUT /api/supplier/profile` | Account profiles | Supplier | Integrated | supplier/pages/profile |
| `POST /api/supplier/register` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `POST /api/supplier/reapply` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |

## Dependency-ordered implementation boundaries

1. **Categories and public products** - typed category and product reads, pagination/filtering, approved public image URLs, loading/empty/error states; migrate `core/services/catalog.service.ts` and Buyer catalogue/detail pages. Tests: query encoding, errors, stale results, image access and inactive/missing records. This is the recommended first business commit; public read paths unblock later Supplier and cart work. Supplier registration already consumes category selection, so preserve its eligible hierarchy contract.
2. **Admin management and moderation** - typed users, suppliers, category writes, product moderation and protected document/image preview; migrate Admin management pages and `portal.service.ts`. Tests: roles, paging, invalid transitions, distinct approval endpoints, protected media, 403/404/409 and no retry on mutations. Document access requires approved storage/scanning; fixtures and approval are live-test dependencies, not permission to bypass checks.
3. **Supplier catalogue and profile** - supplier categories, collection information, product lifecycle and image upload/reorder/delete, profile edit; migrate Supplier profile, inventory, product forms and list. Tests: ownership, pending/approved eligibility, file limits, failed/uncertain uploads, ordering, scan and moderation states. Product/document storage and scanner can block live upload, while mocks support transport tests.
4. **Buyer profile and cart** - profile update and server-backed cart; add typed services, replace `cart.service.ts` mocks and enable gated buyer outlet only after integration. Tests: account isolation, stock/price changes, invalid quantities, logout and mutation uncertainty.
5. **Checkout, orders, payments and pickup** - implement Backend's checkout, order lists/detail, supplier progress, payment reference submission/confirmation and pickup workflows across Buyer/Supplier/Admin pages. Tests: ownership, order/payment state transitions, concurrency, pagination, duplicate submission and conflict paths. These APIs describe reference submission and Supplier confirmation; do not infer a gateway charge or settlement API. A real external payment gateway is a separate capability/configuration decision.
6. **Reviews and notifications** - own-order review create/update/delete, public product reviews and current-user notification list/read; tests for purchase eligibility, ownership, paging, state conflicts and inaccessible users. Admin review moderation is not implied by Buyer review endpoints.
7. **AI assistant** - typed conversation create/read/message with owner isolation and failure states; replace `ai-assistant.service.ts` mock. Unit tests can mock provider responses, but the merged application registers `UnconfiguredAssistantAiProvider`; real AI requires an authorized Backend provider registration/configuration and runtime acceptance.
8. **Deferred unsupported functionality** - sponsored promotions/payment gateway, reverse bidding/auction, admin analytics/reporting and any admin review-moderation UI have no matching controller operations in this merged inventory. Do not fabricate contracts; keep simulations clearly labelled or unavailable until merged capabilities exist.

Each numbered boundary is a reviewable commit/PR. Run focused contract, state, authorization and error tests during implementation; defer comprehensive browser acceptance until the available integrations are complete.

## Security and external dependencies

Reuse `ApiUrl`, `AuthenticationApi`, the scoped bearer interceptor, in-memory access token, Web Locks/BroadcastChannel generation fencing, guards, credentialed CSRF-protected refresh/logout and uncertain-operation marker. Keep backend authorization authoritative; never automatically retry non-idempotent mutations or expose protected bytes as public URLs. Use explicit loading, empty, error, success and uncertain mutation states, and clear account-bound data on session changes.

Supplier approval gates approved-only operations. Scanner and storage configuration affect real document/image operations; SMTP affects reset delivery; Google OAuth is not configured and Facebook has no matching auth API; AI provider registration/configuration is absent in the merged runtime. External payment gateway processing is not established by the two payment-reference APIs. These are distinct from frontend implementation and automated testing, which can proceed with mocked contracts. No services should be activated or database records changed as part of this planning.

## Frontend feature inventory

| Feature | Current implementation and gap |
|---|---|
| Authentication | Password login, Buyer/Supplier registration, reapplication, refresh, logout and reset transport use real APIs; social sign-in is unavailable. Manual Supplier and reset acceptance is pending. |
| Profiles and documents | Header identity reads use real role-specific profile GETs. Supplier profile page is mock-driven/hidden; Buyer/Admin profile editing needs UI. Admin document access needs a protected client and review UI. |
| Admin dashboard and management | Admin pages exist for dashboard, categories, users, suppliers, products, orders, reviews, notifications, promotions and reports; portal outlet suppresses business content and management data remains mock-driven. Analytics and review-moderation endpoints are not established in the merged inventory. |
| Categories, products and images | Buyer home, catalogue and category-filtered listings use public APIs. The navbar, categories page and Supplier registration use public categories. Supplier product forms and Admin moderation pages require typed clients; image operations require protected/public treatment appropriate to each route. |
| Buyer cart, orders and payments | Buyer cart, checkout and order pages exist but account-specific content is gated and local services are simulated. The API offers cart, checkout, order, payment-reference and pickup operations; a gateway charge or settlement API is not established. |
| Supplier workflows | Product, inventory, orders, payments and profile pages exist but portal business content is gated. Approved-account eligibility, state transitions and ownership remain server-authoritative. |
| Reviews and notifications | Buyer-facing reviews and portal notification interfaces are mock-driven. Backend has order-review, public review and notification operations; no Admin review moderation controller was found. |
| Sponsored promotions | Supplier/Admin promotion pages and mock gateway service exist, but no matching merged controller operations were found. |
| AI assistant | Chat UI and local service exist; Backend conversation operations exist but are not wired to the frontend, and the registered provider is unconfigured. |
| Reverse bidding | No matching controller operation or dedicated frontend feature route was found in the inspected merged source. Do not infer an API from earlier project naming. |

## Limitations of this inventory

The historical endpoint inventory contains Swagger response metadata and partial source extracts. Controller attributes and counts have been checked, but not every service branch, DTO field, validator condition, middleware status, ownership rule or external dependency has been independently revalidated in this phase. The detailed source and backend integration tests remain authoritative and must be checked for each module before implementation. Do not treat the matrix as an exhaustive verified contract or infer currently unmerged endpoints.

## Phase 04 public catalogue targeted audit

The following merged controllers and their DTOs, validator, service, repository, public image mapper and relevant backend image/visibility integration tests were inspected read-only at `c9f7057`. The four public operations are implemented in the scoped storefront; unrelated endpoints still require their own audits:

- `GET /api/categories` is anonymous and returns category id, code, name, optional description, parent aliases and active flag. The service admits only active paths rooted at Electronics.
- `GET /api/products` is anonymous. Query keys are `page`, `pageSize`, `search`, `categoryId`, `minPrice`, `maxPrice`, `sort`; defaults are page 1, size 20 and `newest`. Size is 1ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ100, search at most 100 characters, and sort is `newest`, `priceAsc`, `priceDesc` or `nameAsc`. Price bounds are nonnegative decimal(18,2). Results include items, page, pageSize, totalCount and totalPages. Each item includes id, name, categoryId, price, isInStock, warrantyDurationMonths and createdAt, but no image, rating, brand or discount. Invalid query is 400; temporary persistence failure 503; unexpected failure 500.
- `GET /api/products/{productId}` is anonymous and requires a positive integer. Detail adds description, category summary, Supplier business name, specifications and approved image metadata. Missing or non-visible products return 404; invalid ID 400; temporary database failure 503; unexpected failure 500.
- `GET /api/products/{productId}/images/{imageId}` is anonymous and requires positive IDs. Only approved images of visible products are returned as JPEG or PNG; missing, unapproved or non-visible images return 404, invalid IDs 400, storage/database unavailability 503 and invalid stored content or other failure 500. It sends `no-store` and `nosniff`. Backend integration tests cover authorization/visibility, malformed files and storage errors.

Product visibility requires published and active moderation state, an active eligible Electronics category path, an approved Supplier with an active, unlocked account and exactly the Supplier role. Search matches product name or description; category filter matches the exact category ID. Detail and public image reads apply the same visibility rules. Backend storage keys must never be passed to the UI.

A typed anonymous product transport now feeds the Buyer home, catalogue, category-filtered product listings, numeric product-detail routes and approved image IDs. The catalogue sends supported search, exact category ID, price, sort and pagination parameters; it handles loading, empty, error, retry and cancellation states. Home uses a bounded newest-products query. List summaries have no image references, so cards show placeholders without per-product requests. Public categories feed home, navbar, category page, catalogue filter and Supplier registration. Product routes reject legacy and invalid IDs without falling back to mock data; simulated AI suggestions remain explicitly labelled as demo content. Counts are **16 fully integrated and 61 remaining**. Manual browser acceptance remains outstanding.

## Phase 05A Admin users

Three user endpoints now feed the Admin Users page: listing, detail and account-status update. The total is **19 integrated, 58 remaining** of 77. Supplier approval, supplier documents and other account actions remain outside this phase. See the integration notes and inventory for the audited contract and verification.

## Phase 05B Admin suppliers

Five distinct operations now feed the supplier management page: paginated list, pending list, details, approve and reject. The Admin users and suppliers module has eight integrated operations and two remaining (document retrieval and the duplicate approval-status PUT). Across the inventory, **24 are integrated and 53 remain**. The compatibility PUT uses the same decision service but has no separate UI consumer and is not counted. The unpaginated pending route may be costly for large datasets. Manual browser and live backend acceptance remain outstanding.

## Phase 05C supplier document preview

The Admin supplier detail page now invokes the private current-document preview operation. The count is **25 integrated and 52 remaining** out of 77; the duplicate compatibility PUT remains unintegrated. The backend exposes no Admin document list, metadata/scan-status endpoint, or document-review mutation. Approval remains subject to the backend's independent checks. Live storage, scanning, CORS and browser acceptance remain outstanding.

## Phase 05D Admin categories

Six Admin category operations now feed the category management page. The public category read was already counted. Categories now have seven integrated operations and two remaining Supplier operations; overall **31 of 77 are integrated and 46 remain**. There is no Admin category deletion endpoint. Public category calls are uncached at the service layer, but mounted consumers including the navbar hold their fetched data; an Admin mutation does not broadcast a refresh to already mounted public views. Reopening or reloading those views fetches the public, server-filtered list again.

## Phase 05E Admin product and image moderation

The pending-image queue is fully connected. Image preview and image decisions are available from pending entries, and product suspension/reinstatement is available for products represented in that queue. The backend has no general Admin product list, product details, or approved/rejected image discovery endpoint; therefore those three operations are recorded as partial rather than fully integrated. **32 of 77 operations are fully integrated and 45 remain**, including three partial operations. Public product and approved-image endpoints retain their previous counts.

## Phase 05F Admin profile and dashboard

The Admin profile page connects the previously unintegrated phone update; profile GET was already counted. The dashboard consumes bounded metadata from already integrated user, supplier and pending-image lists. **33 of 77 operations are fully integrated and 44 remain, including the three partially integrated moderation operations.** No dashboard endpoint was invented. Future backend requirements include Admin product and approved/rejected image discovery for the partial moderation flows, plus dedicated dashboard summaries if revenue, sales, product totals or activity are required.

## Phase 05G final Admin acceptance

The 77-operation matrix contains **33 fully integrated, three partial and 41 other remaining**; 17 operations were added to the integrated count during Phase 05. The three partial operations are Admin product moderation, image moderation and private image preview, all accessible only from pending-image queue context. The compatibility supplier approval-status PUT remains uncounted. Notifications are deferred to a shared module.

Future backend requirements: Admin product list/detail and approved/rejected image discovery; supplier document metadata and review decisions if those workflows are desired; category branch descendant-depth enforcement; and dedicated dashboard summaries for metrics not currently available. Category deletion is not supported. Mounted public category consumers retain their last snapshot until recreated or reloaded. Dashboard counts are independent snapshots, not a transactionally consistent summary. Live storage, scanning, CORS, moderation and cross-tab/browser acceptance remain deferred.


### Phase 06A ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Supplier profile and categories

The supplier profile page consumes profile GET and PUT, assignment GET and PUT, and the previously integrated public categories GET. Three operations are newly integrated: profile PUT and supplier categories GET and PUT. The 77-operation matrix now has **36 fully integrated, three partial, and 38 other remaining**. The three partial Admin moderation operations remain unchanged. Collection-information PUT has no corresponding merged GET and is deferred; product, order and dashboard operations remain outside this phase. See the integration log for verification and limitations.


### Phase 06B ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Supplier product listing and creation

The supplier product list, detail and draft-creation pages consume three new operations: `GET /api/supplier/products`, `GET /api/supplier/products/{productId}` and `POST /api/supplier/products`. The 77-operation matrix now has **39 fully integrated, three partial and 35 other remaining**. The three partial Admin moderation operations are unchanged. Supplier category GET and public categories GET are reused, not counted again. Collection information PUT and account-menu refresh remain limited as documented in Phase 06A. Product editing, image management, publication, deletion, orders and dashboards are not integrated by this phase.

### Phase 06C ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Supplier product editing and publication

The supplier edit and detail pages now consume `PUT /api/supplier/products/{productId}`, `PUT /api/supplier/products/{productId}/publish` and `PUT /api/supplier/products/{productId}/deactivate`. Previously integrated detail GET and category GETs are reused. The 77-operation matrix now has **42 fully integrated, three partial and 32 other remaining**. The partial Admin moderation operations are unchanged. Supplier product deletion is unsupported by the merged backend; deactivation is unpublication, not deletion. Image management, supplier orders and dashboard integrations remain outside this phase. The collection-information retrieval and account-menu refresh limitations remain open.

### Phase 06D ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Supplier product images

The product detail image panel consumes supplier upload, delete and reorder operations. The previously integrated supplier detail GET supplies metadata and is not recounted; no supplier private-preview operation exists. Three operations are newly integrated, producing **45 fully integrated, three partial and 29 other remaining** of 77. The three partial Admin moderation operations are unchanged. Category-assignment enforcement, general product concurrency, product deletion, collection-information retrieval and account-menu refresh remain backend or integration limitations documented in earlier phases.

### Phase 06E ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Supplier dashboard

The dashboard reuses the supplier product list's page-size-one `totalCount` metadata, supplier profile, supplier category assignment and public categories. Six count requests show total, draft, published, suspended, in-stock and out-of-stock products as independent reads. Order summaries exist in the merged backend but remain outside this phase; no dedicated supplier dashboard endpoint was found. Other financial and activity metrics remain unavailable. The account summary is invalidated on a confirmed profile update and refreshed from the authoritative profile GET, with business email kept separate from authentication identity. No new operation was integrated: **45 fully integrated, three partial and 29 other remaining** out of 77. The limitations documented in Phase 06D remain, except that the stale account-summary limitation is resolved when the authoritative reload succeeds.

### Phase 06F ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Final Supplier acceptance

The 77-operation matrix was reconciled: **45 integrated, three partial and 29 other remaining**, with 12 newly integrated during Phase 06. The final frontend suite passed **246 tests across 52 files** and production build passed with 11 existing stylesheet budget warnings. Supplier orders, collection information UI, live storage/scanner verification and manual browser acceptance remain deferred. Counts on the Supplier dashboard are independent snapshots. Successful profile updates refresh the account summary from an authoritative GET; failed reloads leave it unavailable until retry.

**High-priority release requirements:** backend enforcement of supplier category assignments for create, update and publish under concurrent changes; and general product-update concurrency protection beyond expected stock. Supplier product deletion/archive, private-image preview, primary-image selection, collection-information retrieval and, if needed, dedicated dashboard summaries remain absent. Existing Admin discovery gaps and three partial moderation integrations are unchanged. This is frontend integration acceptance for commit and PR review, not production release approval.

### Phase 07A ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Buyer profile

The Buyer profile page now consumes `GET /api/buyer/profile` and `PUT /api/buyer/profile`. GET was already counted for the shared account profile; PUT is newly integrated. The 77-operation matrix now has **46 fully integrated, three partial and 28 other remaining**. Previously documented backend gaps and the three partial Admin moderation integrations remain unchanged. Buyer cart, checkout, orders, payments, reviews and notifications are outside this phase.

### Phase 07B Ã¢â‚¬â€ Buyer cart

The authenticated Buyer cart page uses the merged cart GET, quantity PUT and DELETE, and the public product detail page invokes cart POST. All four cart operations are newly integrated; counts are **50 fully integrated, three partial and 24 other remaining** of 77. The existing legacy mock cart is isolated to unintegrated legacy components and gated checkout; it is never treated as the Buyer cart or synchronized into it. Guest cart synchronization is deferred to Phase 07C; no local cart is silently replayed. Checkout, orders, payments and the earlier documented backend limitations remain outside this phase.

### Phase 07C Ã¢â‚¬â€ Storefront cart synchronization

Home, catalogue/search/category listings, public product detail, cart page and desktop/mobile cart navigation share the authenticated Buyer cart store. Guests must sign in and explicitly click again; no anonymous backend cart or merge operation exists. Cart counts are current-tab snapshots, and manual cart refresh is available for changes made in another tab. The legacy mock cart remains isolated to deferred components and gated checkout. No operation was newly integrated: **50 fully integrated, three partial and 24 other remaining** of 77. Full frontend tests passed **264 across 57 files**, and production build passed with 11 existing stylesheet budget warnings. Existing backend gaps and the three partial Admin moderation operations remain.

### Phase 07D Ã¢â‚¬â€ Buyer acceptance

The Buyer profile and cart integration is ready for commit and PR review with documented limitations. A session-switch mutation race was corrected and the frontend suite passed **266 tests across 57 files**; production build passed with 11 existing stylesheet budget warnings. API accounting remains **50 integrated, three partial and 24 other remaining** out of 77, including five new operations in Phase 07. Guest cart merge and automatic cross-tab cart synchronization are unsupported, and checkout/orders/payments remain deferred. Buyer profile versioning and cart ETag/idempotency are absent; Supplier category-assignment enforcement and general product-update concurrency protection remain high-priority backend release requirements. Live backend and manual browser acceptance are deferred; this is not production release approval.

### Phase 08A â€” Buyer checkout

The Buyer checkout page consumes `POST /api/checkout`; existing cart and Buyer-profile GETs are reused. No other operation is newly counted. The 77-operation matrix now has **51 fully integrated, three partial and 23 other remaining**. Full Buyer order history, Supplier order management, pickup and payment-reference flows remain deferred. Checkout uncertainty cannot be resolved by a checkout-key lookup because the merged backend exposes none; the UI fails closed and directs the user to support. Prior Supplier and Admin backend release requirements and three partial Admin moderation integrations remain.

### Phase 08B — Buyer order history and details

The Buyer order history and detail pages consume `GET /api/orders` and `GET /api/orders/{orderId}`; checkout results link to each returned Supplier order and to history. Two operations are newly integrated, giving **53 fully integrated, three partial and 21 other remaining** of 77. The order list cannot correlate an order to a checkout idempotency key, so it does not resolve an uncertain checkout or clear its pending marker. A backend lookup by checkout key is a high-priority release requirement. Supplier order management, pickup, cancellation and payment mutations remain deferred; previous Buyer profile, cart, Supplier and Admin gaps remain.

### Phase 08C — Supplier orders

The Supplier order page uses `GET /api/supplier/orders` and `PUT /api/supplier/orders/{orderId}/progress`. The dashboard reuses the list operation with page-size-one metadata for total orders. No Supplier general order-detail operation exists; Buyer identity and historical item snapshots are not present in the Supplier summary response. Pickup, collection confirmation and payment operations remain deferred. Two operations are newly integrated, giving **55 fully integrated, three partial and 19 other remaining** of 77. Prior checkout-outcome lookup, Supplier category-assignment, product and Buyer profile concurrency, cart ETag/idempotency and Admin moderation gaps remain.

### Phase 08D — Collection and pickup

Buyer order detail consumes `GET /api/orders/{orderId}/pickup`; Supplier orders consume `PUT /api/supplier/orders/{orderId}/pickup/ready` and `/pickup/confirm`. The first two operations are newly fully integrated. Supplier confirmation is **partial**: the endpoint is connected, but the merged backend provides neither pickup-code verification nor a Supplier order-detail/Buyer-identity contract for an independently verifiable handover. The three existing partial Admin operations remain unchanged. The matrix now contains **57 fully integrated, four partial and 16 other remaining** of 77. Collection-information PUT remains unintegrated because no GET exists to review existing values before replacement. Prior release requirements remain.


### Phase 08E interrupted work and payment audit (not accepted)

Backend baseline c9f7057 exposes Buyer-only PUT /api/orders/{orderId}/payment/submission with {transactionReference:string}; nonempty, non-whitespace input is required and trimmed by the domain. The owned order must await payment, its payment amount and method must match the order, and the method must be OnlinePaymentAndCollect with Unpaid or PendingSupplierVerification status. A submission replaces the previous reference and sets PendingSupplierVerification. The 200 PaymentResponse contains orderId, method, status, amountDue, currency and confirmedAtUtc; it does not contain the reference. Invalid requests return 400, missing or foreign orders 404, ineligible state 409, and authentication/role failures 401/403.

Supplier-only POST /api/supplier/orders/{orderId}/payment/confirm takes {fundsReceived:true,receivedAmount:number}; the supplier must be approved and own the order, the amount must equal the total, and the payment must be consistent and awaiting payment. Online payment must have a pending reference; pay-on-collection must be Unpaid. Success marks the payment Paid and the order PaymentConfirmed. Invalid request/amount returns 400, ineligible supplier 403, missing/foreign order 404 and ineligible state 409. This is manual acknowledgement, not independent bank verification. Supplier order and pickup responses do not expose the submitted reference or other sufficient evidence. Supplier confirmation remains gated; collection confirmation remains partial.

The in-progress Buyer order-detail component submits a reference with explicit confirmation, refreshes order and pickup after success, prevents duplicate in-flight requests and fences stale session responses. Its uncertainty fence is in memory only: a reload, another tab, another device or an application restart can bypass it. A durable, cross-tab coordinated, non-identifying fail-closed mechanism and authoritative outcome resolution are required before the payment workflow can be accepted or released. The reference itself is not stored in browser storage, URLs, analytics or logs by this implementation. No mutation is automatically retried. Additional payment-specific regression coverage is still required for validation, account switching, stale responses and gating. The operation is not counted as fully integrated; accounting remains 57 fully integrated, four partial and 16 other remaining out of 77. Prior checkout, pickup, concurrency and other release requirements remain in effect.

The full suite passed 291 tests across 62 files and the production build passed with 11 existing stylesheet budget warnings. No live payments, orders, collections, external services or browser acceptance tests were performed.


### Phase 08E.1 payment safety follow-up

The preceding Phase 08E interruption note is historical; its in-memory-only fence has been replaced. The Buyer order page now shows a production-disabled payment reference control. Its injection-token default is false and no production provider enables it. The API transport and workflow are exercised only by tests that explicitly override the gate; they do not count as an available production UI integration. Supplier payment confirmation remains gated, and Supplier collection confirmation remains partial. Accounting remains **57 fully integrated, four partial, and 16 other remaining**, totaling 77.

The dormant workflow coordinates attempts using an exclusive browser Web Lock and a browser-wide localStorage marker established before dispatch. The marker contains only the constant value pending: no account or order identity, reference, amount, token, or private order data. Coordination/storage failure fails closed, and concurrent supported tabs cannot dispatch simultaneously. A pending marker blocks all payment-reference submissions in that browser, including other accounts and orders. The marker survives component destruction, logout, reload and browser restart while browser storage is retained; clearing site data, storage partitioning, other browsers/devices, or direct API calls are outside its protection. The workflow never automatically retries.

Only a valid response to that actual submission, or a definitive rejected response, permits marker removal while the original session and component remain current. Unknown, malformed or stale outcomes retain it. A GET, PendingSupplierVerification status, amount match, timeout, reload or new login cannot establish which replacement reference was committed and cannot clear the marker. The current backend exposes no authoritative submission-outcome lookup, and the UI has no self-service uncertainty reset; contact support for investigation. Support cannot infer the submitted reference from these APIs.

High-priority backend release requirements: payment-submission idempotency, authoritative outcome retrieval for a specific submission, and server-side version or equivalent concurrency protection for reference replacement across devices and API clients. The repository's database transaction and order lock serialize operations but do not provide those client-visible guarantees. Supplier receipt confirmation is a manual acknowledgement and neither backend nor frontend independently verifies a bank transaction; supplier responses lack the submitted reference or sufficient verification context. All earlier checkout-outcome lookup, collection handover, concurrency, and other release requirements remain.

Focused payment/order/checkout/pickup regression: **35 tests passed across 5 files**. Complete frontend suite: **305 tests passed across 63 files**. Production build passed with **11 existing stylesheet budget warnings**. Tests use synthetic data and mocked HTTP; no live payments, orders, collections, external service activation or manual browser testing was performed. Phase 08E is not accepted for production pending the backend capabilities and end-to-end verification.


### Phase 08F ? development integration acceptance

The staged checkout and order implementation was reviewed against merged backend c9f7057. The seven newly fully integrated operations in Phase 08 are checkout, Buyer order list and detail, Supplier order list and Preparing, Buyer pickup details, and Supplier ready-for-pickup. Phase 07 added five operations. The 77 operation rows reconcile to **57 fully integrated, four partial and 16 other remaining**. The four partial operations are the three Admin moderation/discovery flows and the Supplier collection confirmation development integration; it is production-gated because the backend does not verify collector identity or a secure handover. The Buyer reference mutation is dormant and Supplier receipt confirmation has no active UI consumer; neither is counted as integrated.

The Supplier order page now defaults collection confirmation to disabled at both the visible control and the mutation handler, including for paid, ready orders. Development tests explicitly override the gate to exercise the existing integration; no production provider enables it. Preparing checks a consistent payment record but does not require Paid. Online payment requires Paid for ready; pay-on-collection may be ready unpaid; both require Paid for collection confirmation. Payment and fulfillment remain separate. No pickup code or identity verification is simulated.

Checkout uses the current Buyer cart, explicit confirmation, a UUID Idempotency-Key, a browser lock and a non-identifying pending marker, and does not automatically retry. Successful responses render each returned Supplier order and trigger a cart reload; order details use stored line snapshots. An uncertain checkout stays blocked and order history cannot correlate it to a key. Buyer and Supplier route guards, in-memory bearer tokens, session-version/request-generation checks, and backend ownership/active-account/approved-Supplier checks remain applicable. No private order or reference is intentionally persisted in coordination metadata. Payment submission is disabled by default; its dormant coordination uses a Web Lock and durable browser-wide marker. A pending payment status cannot identify a replacement request. Storage clearing, partitioned browser storage, another device and direct API clients remain outside browser coordination. Supplier receipt acknowledgement is manual, not independent bank verification.

Production release requires authoritative checkout lookup by idempotency key; payment submission idempotency and authoritative submission-outcome retrieval; server-side concurrency protection for reference replacement; sufficient authorized Supplier payment-verification context; a clear manual-acknowledgement versus independent-verification distinction; secure collector identity or handover verification; server-side Supplier category-assignment enforcement; and general product-update concurrency protection. Buyer profile concurrency and cart ETag/idempotency limitations remain. Supplier order detail and collection-information GET remain absent, as do Admin product and approved/rejected image discovery; the three Admin moderation integrations remain partial. Live storage and malware-scanning acceptance, live backend acceptance and manual browser testing are deferred.

Focused checkout, payment, orders and pickup regression: **40 tests across 6 files passed**. Complete frontend suite: **307 tests across 63 files passed**, followed by a production build with **11 existing stylesheet budget warnings**. Pattern checks of the staged diff found no matching credential-like additions and no staged generated or credential artifact paths; pattern checks cannot prove secrets or sensitive data are absent. All fixtures were synthetic and no live payments, orders or collections were performed. This is development-branch acceptance for commit and PR review, not production payment or collection approval.

## Phase 09A ? public product reviews

The routed public product-detail page consumes GET /api/products/{productId}/reviews; one operation is newly integrated. The 77-operation accounting is **58 fully integrated, four partial and 15 other remaining**. Product detail GET was already counted. Home, catalogue, search and category listings use public summaries without review aggregates, and do not make per-card review requests. The legacy mock review and rating components remain isolated to non-routed legacy/mock flows; they are not used by the integrated public product-detail path. Buyer review creation, editing and deletion, Admin moderation, notifications and AI integration are deferred. Existing payment and collection gates and all earlier backend release requirements remain in effect.

The backend c9f7057 public GET accepts a positive Int32 product ID and page (default 1, minimum 1) and pageSize (default 20, range 1?100), each query value supplied once and nonempty. Results are ordered by createdAtUtc descending then ID descending. ProductReviewsResponse contains items, page, pageSize, totalReviewCount, totalPages and nullable averageRating; each item has id, rating, nullable comment, createdAtUtc and reviewerDisplayName, currently always Anonymous. Count and average cover all product reviews, not just the page; no reviews yields count zero and null average. Only published, active-moderation products in eligible public categories with approved, active, unlocked and correctly roled suppliers are visible. Missing, deleted or hidden products yield 404. Invalid IDs or pagination produce 400 validation details; transient database failure produces 503 and unexpected errors 500 problem details. The endpoint permits anonymous access and sends no-store response headers.

For later planning, Buyer POST /api/orders/{orderId}/review requires productId, rating and nullable comment; Buyer PUT /api/reviews/{reviewId} requires rating and nullable comment; DELETE uses the review ID. Rating is 1?5 and comment at most 1000 characters. Ownership, session, purchase eligibility and concurrency checks remain server-authoritative; these operations are not integrated.

The review panel uses the anonymous transport, cancels and generation-fences requests on product changes and destruction, renders comments through Angular text interpolation, and stores no review data in browser storage. It shows loading, empty, unavailable, retry and pagination states. Synthetic mocked tests cover the request contract, parent consumption, rendering, pagination, stale responses and failure states. Full suite: **312 tests in 65 files passed**; production build passed with **11 existing stylesheet budget warnings**. No live backend or manual browser test was performed.

## Phase 09B - Buyer reviews

Backend c9f7057 audit: Buyer POST /api/orders/{orderId:guid}/review takes {productId:int,rating:int,comment:string|null} and returns 201 ProductReviewResponse {id:long,rating,comment,createdAtUtc,reviewerDisplayName}; PUT /api/reviews/{reviewId:long} takes {rating,comment} and returns that DTO with 200; DELETE on the same review route returns 204. Order IDs must be non-empty, product and review IDs positive. There is no order-item ID in the request: the backend identifies the purchase by order and product, and enforces uniqueness for that pair. Rating is 1-5, comment is optional and at most 1000 characters; whitespace-only comments normalize to null. Invalid input returns 400, missing or foreign purchase/review 404, unauthorized 401, forbidden 403, conflicts 409, temporary persistence failure 503 and unexpected failure 500. Create conflicts identify PurchaseNotEligible or ReviewAlreadyExists; update and delete may report concurrent changes.

Creation checks the owned order contains the product, paid status and a consistent payment method, amount, currency and confirmed order payment state, and collected pickup status. Review writes require an active, unlocked, correctly roled Buyer, current token and session. Creation serializes purchase writes and protects uniqueness; update and deletion lock and recheck ownership. Product public visibility is not a condition of these writes; the separate public listing still hides unavailable products. Backend tests cover these rules and no backend files were changed.

Owned order detail exposes productId and payment and fulfillment information, but no review ID, review contents, per-item reviewed flag or authoritative review eligibility flag. There is no owned-review discovery operation; anonymous public reviews do not establish ownership. The order-detail UI offers create for apparently paid and collected items, with final eligibility enforced by the backend. Confirmation, validation and in-flight guards are applied. Only a successful create response enables update and delete of its returned ID while the same order view and session remain active. Thus create is integrated and update and delete are partial; existing reviews cannot be managed after navigating away or reloading. No ownership or draft information is persisted.

Unknown write outcomes block further mutations in the current view and advise support; no automatic retry or public-list inference is used. This in-memory block does not survive reload, navigation, a new tab or a new session. Backend-owned review discovery and a safe outcome-reconciliation contract are needed for reliable recovery, cross-device management and complete edit/delete integration. Auth session version and request generations discard stale responses; account switching clears the review and draft. Payment and collection safety gates and all previously documented release requirements remain unchanged.

After a confirmed mutation the UI links to the affected product, whose normal anonymous public review load obtains fresh backend page, count and average. An already mounted product detail retains its snapshot; no live broadcast or per-card requests are added. The full frontend suite passed 320 tests in 67 files; production build passed with 11 existing stylesheet budget warnings. Tests used synthetic data and mocked responses; no manual browser or live backend testing was performed. Accounting: 59 fully integrated, 6 partial and 12 other remaining, of 77.

## Phase 09C - notifications inbox

Backend c9f7057 provides GET /api/notifications and PUT /api/notifications/{notificationId}/read for Buyer, Supplier and Admin. JWT validation requires a current session and active account/token version; Supplier validation additionally requires an active approved Supplier with exactly the Supplier role. The controller scopes both operations to the authenticated recipient. IDs are decimal strings for positive Int64 values. GET accepts pageSize 1-100 (default 20), read=all|unread|read (default all), and an optional nonempty opaque cursor of at most 512 characters. Cursors are protected and tied to recipient and filter; invalid input or cursor returns 400. Results are ordered by creation time descending then ID descending. NotificationListResponse is {items,unreadCount,nextCursor}; each item has string id, notificationType, title, message, isRead, createdAtUtc, nullable readAtUtc, nullable relatedEntityType and nullable relatedEntityId. Unread count is an authoritative recipient-wide query, though count and page can reflect different committed instants. Types include order, payment, Supplier decision and product moderation events; related types are Order, Supplier and Product.

PUT has no request DTO, returns 204 for a recipient-owned notification whether newly or already read, and 404 for a missing or foreign ID. The backend atomically sets read status and timestamp only for unread records, preserving the first timestamp on repetition. 400 validation, 401/403 authorization and 503/500 service failures are possible. No mark-all, unread, delete, push, streaming or navigation URL contract was found; the UI does not construct links from related metadata. Notification-specific backend tests were not located in the merged tree; controller, services, DTOs and JWT validation were inspected read-only.

The shared authenticated, session-bound inbox is available at Buyer /notifications, Supplier /supplier/notifications, and Admin /admin/notifications. The old signed-out Buyer mock dropdown and Admin mock sender are not used in these routes. Buyer desktop/mobile navigation and Supplier/Admin portal navigation expose the inbox. Its bounded requests show server unread count in the inbox, cursor next/first navigation, all/read/unread filters, safe text, timestamps, loading, empty, error and retry states. No global badge is shown and no per-card requests, polling or realtime claims are added. Read mutations disable duplicate writes and always reload the first filtered page on confirmed or uncertain outcomes; failed reloads keep mutations disabled until a successful retry. State is held only in memory and fenced by session version, role and user ID; account changes hide old data immediately and stale responses are discarded. Multiple mounted consumers share the same store. Inbox snapshots do not automatically synchronize across tabs or update while idle; reopening an existing store may retain its snapshot until refreshed.

Complete frontend suite: 330 tests across 70 files passed, followed by a successful production build with 11 existing stylesheet budget warnings. Fixtures and responses were synthetic; no live backend or manual browser test was performed. Both shared operations are integrated once each: 61 fully integrated, 6 partial and 10 other remaining of 77. Prior Buyer review discovery and uncertainty requirements, checkout outcome lookup, payment and collector verification gates, Supplier category enforcement, concurrency requirements and Admin/Supplier discovery gaps remain unchanged.

## Phase 09D - development acceptance

The 77 unique endpoint matrix was reconciled to 61 integrated, 6 partial and 10 other remaining. Phase 09 adds four fully integrated operations (public product review GET, Buyer review POST, notification inbox GET and mark-as-read PUT) and two partial operations (Buyer review PUT and DELETE). This is development integration acceptance for commit and PR review, not production release approval.

Review creation is serialized and unique by order/product; update and deletion recheck ownership and serialize writes. The backend does not expose a Buyer-owned review list, review outcome lookup or version precondition. Anonymous public reviews cannot prove ownership or an uncertain write. The current in-memory uncertainty block does not survive navigation, reload or other tabs; an uncertain creation may later be rejected as a duplicate, while update/delete ownership mappings are lost on leaving the view. Backend uniqueness, ownership and transaction locking prevent duplicate purchase reviews and foreign writes, but do not provide outcome reconciliation or prevent sequential last-writer-wins edits. Owned-review discovery, review mutation outcome reconciliation and review version/concurrency protection remain backend requirements. Ordinary conflicts are not made into durable browser-wide blocks.

Product detail now rejects a mismatched product ID before requesting reviews. Tests navigate from the Buyer review control to the real public product page after create, update and delete, and assert fresh server-provided review content, count and average. Already mounted public pages remain snapshots and do not receive live invalidation. Notification IDs stay strings, including values beyond JavaScript safe integer precision. Recipient/session changes discard stale responses; filter changes restart cursor pagination, and write completion or uncertainty requires an authoritative first-page reload before more writes. Inbox page and unread count may represent different database instants, and inbox data is not real-time. Dedicated notification backend tests were not found in the merged tree; backend behavior was source-audited, not tested live.

Focused review, notification, order and payment/collection regression: 62 tests across 12 files passed. Full frontend suite: 338 tests across 71 files passed; production build passed with 11 existing stylesheet budget warnings. Only synthetic fixtures and mocked responses were used. Staged additions and paths were checked for selected private-key, cloud-key, credential-assignment and generated/sensitive-file patterns with no matches. Pattern checks are incomplete and cannot establish that no secrets or sensitive data exist. No live backend or manual browser acceptance was performed.

Previously documented release requirements remain: checkout-outcome lookup; payment submission idempotency and outcome retrieval, reference concurrency protection and authorized Supplier verification context; secure collector verification; Supplier category-assignment enforcement; general product-update, Buyer profile and cart concurrency protection; Supplier order detail and collection-information retrieval; Admin product and image discovery; and live storage and malware-scanning acceptance. Existing payment-reference, payment-confirmation and collection-confirmation production gates remain in place.

## Phase 10A - Buyer assistant conversations and provider gate

Merged backend c9f7057 has three Buyer-only operations. POST /api/assistant/conversations accepts exactly an empty JSON object, returning 201 {conversationId:guid,createdAtUtc}; GET /api/assistant/conversations/{conversationId:guid} returns {conversationId,createdAtUtc,messages,pagination:{pageSize,hasMore,nextBeforeSequence}}. Messages contain {messageId:guid,sequenceNumber:long,role,content,createdAtUtc}. History accepts pageSize 1-100 (default 20) and optional positive beforeSequence; the exclusive sequence cursor returns the selected page in ascending order. Unknown, duplicate or blank query parameters are invalid. Missing or foreign conversations return 404; access rechecks active, unlocked Buyer account, sole Buyer role, profile, token version and live session.

POST /api/assistant/conversations/{conversationId}/messages accepts exactly {message:string}; trimmed nonblank text is at most 2000 characters and control characters other than newline, carriage return and tab are rejected. JSON body limit is 16 KiB. A 201 response contains conversationId, buyerMessage and assistantMessage metadata plus recommendations {productId,name,category,price,isInStock,warrantyDurationMonths,imageUrl}. Create and submit are each limited to five requests per Buyer per minute. Inputs/auth/ownership may return 400/401/403/404, unsupported media 415, oversized message 413, rate limit 429; submission may return 409 for busy/concurrency or catalogue conflict, 502 for invalid provider response, 503 for unavailability or unknown persistence, 504 for provider timeout, and 500 for unexpected failure. Creation can return 503 for unknown persistence. History can return 400/401/403/404/503/500. Routes require valid GUIDs and messages have no client idempotency key.

Message handling leases a conversation for 35 seconds, rejects concurrent submissions, uses a 20-second provider timeout, checks the expected sequence and commits the Buyer/Assistant message pair atomically. Provider context is limited to 10 prior messages and 8000 characters; recommendations are checked against current public catalogue data and at most five are returned. Provider failure normally persists no pair; commit uncertainty can remain unresolved. An available Gemini-compatible implementation and options exist, but Program.cs registers only UnconfiguredAssistantAiProvider, whose IsConfigured is false; provider options are not registered or bound. Real replies require authorized backend provider registration/configuration and separate runtime acceptance. No provider or external service was activated.

The Buyer assistant page and floating widget share an in-memory session-bound conversation store. A Buyer can explicitly create a conversation and fetch its history, including older pages and retries; content is displayed as text. No private messages or ownership mappings are stored in browser storage, logged, used as links or passed to actions. The page and widget no longer use simulated replies or product suggestions. Message submission is effectively unavailable: no input or mutation transport is exposed while the merged provider is unconfigured. No message-validation or mutation-success behavior is claimed as integrated.

No conversation-list endpoint exists. Only a conversation created in the current session is accessible; reloading or account switching loses its ID. A possibly successful creation whose response is uncertain is blocked from automatic or repeat creation in the current session, but that block is not durable across reloads or tabs and the backend cannot rediscover the resulting empty conversation. The history GET is partial because only newly created current-session conversations can be reached and message creation is gated; create is fully integrated and message POST remains blocked. The 77-operation accounting is 62 fully integrated, 7 partial and 8 other remaining.

The full frontend suite passed 348 tests across 73 files, followed by a successful production build with 11 existing stylesheet budget warnings. Tests use synthetic data and mocked HTTP; no live backend, real provider or manual browser testing was performed. Existing Phase 09 review and notification limitations, payment and collection gates, and all previously documented backend release requirements remain unchanged.

## Phase 10B - development acceptance

The Phase 10A count is superseded: conversation creation is classified partial because, although explicitly available on the page and widget, the merged provider gate prevents using a newly created empty conversation to exchange messages. History is also partial because only a current-session ID is reachable and no conversation discovery exists. Message submission remains blocked. The 77 unique endpoint matrix is therefore 61 fully integrated, 8 partial and 8 other remaining. Phase 10 adds no fully integrated and two partial operations; Phases 09 and 10 together add four fully integrated and four partial integrations.

Backend source confirms Buyer-only ownership and current-session checks; empty-object creation, sequence-based history pagination, 2000-character message validation, five-per-Buyer-per-minute create and submit limits, a 35-second processing lease, 20-second provider timeout and atomic message-pair persistence. The merged application registers UnconfiguredAssistantAiProvider. The Gemini-compatible implementation is not registered or configured. No message composer or message submission transport is exposed in the integrated UI, and no provider activation or live request was performed. There is no conversation discovery or client message idempotency key. An uncertain creation cannot be reconciled after its ID is lost; its in-memory block is not durable across reloads or tabs. Provider integration, outcome reconciliation and live runtime acceptance remain backend/release requirements.

The page and floating widget share a Buyer-bound in-memory store and never create conversations automatically. A same-account token refresh previously reset the conversation; it now preserves the state when the session generation and identity are unchanged. Logout, role or account changes invalidate it. History validation now rejects duplicate message identifiers across pages. Messages render through text interpolation; no external links or actions are generated and private chat data is not stored in browser storage.

Focused assistant, authentication and payment/collection regression: 77 tests in 11 files passed. Complete frontend suite: 351 tests in 74 files passed; production build passed with 11 existing stylesheet budget warnings. Synthetic fixtures and mocked HTTP were used; no manual browser, live backend or provider testing was performed. Staged additions and paths matched none of the selected private-key, cloud-key, credential-assignment and sensitive/generated-path patterns; such checks cannot prove sensitive data is absent. This is development integration acceptance, not production AI-service approval.

All prior backend requirements remain, including review ownership discovery and reconciliation, notification backend test coverage, checkout outcome lookup, payment idempotency and reconciliation, reference concurrency and Supplier verification context, secure handover, Supplier category enforcement, product/profile/cart/review concurrency, Supplier order and collection information, Admin product/image discovery and live storage/scanning acceptance. Phase 09 remains in its separate local commit.
