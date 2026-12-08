# Business API integration roadmap

Baseline: frontend `feature/business-api-integration` at `6a32ce6`; merged Backend `origin/develop` at `c9f7057`. Source-only planning; no business API implementation or runtime acceptance in this phase. All 77 distinct controller method-and-route pairs reconstructed from the merged source match the earlier Swagger inventory after route-constraint normalization; 26 migration files were independently counted. Program's extra mapped endpoints are isolated authorization self-test routes, not business API operations. Source equality with the merged commit was checked excluding pre-existing generated bin/obj files.

## Counting rules

An operation is integrated only when an actual frontend flow invokes it; a typed transport alone is insufficient. Profile GETs count as integrated because the account profile service invokes them. Public categories is integrated across the Supplier registration selector, category page, home and navbar. Remaining includes partial, blocked, and absent UI operations; it is not a claim that all require a new endpoint. Google and AI status describe current configuration, not impossibility of implementing UI. The exact operation-level contract details and source-review caveats are in [the API inventory](api-openapi-inventory.md).

| Module | Merged operations | Integrated | Partial | Remaining including partial |
|---|---:|---:|---:|---:|
| Categories | 9 | 9 | 0 | 0 |
| Orders, checkout and pickup | 9 | 0 | 0 | 9 |
| Products and images | 16 | 13 | 3 | 3 |
| Account profiles | 6 | 6 | 0 | 0 |
| Admin users and suppliers | 10 | 9 | 0 | 1 |
| AI assistant | 3 | 0 | 0 | 3 |
| Authentication | 11 | 9 | 0 | 2 |
| Cart | 4 | 4 | 0 | 0 |
| Notifications | 2 | 0 | 0 | 2 |
| Payments | 2 | 0 | 0 | 2 |
| Reviews | 4 | 0 | 0 | 4 |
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
| `POST /api/assistant/conversations` | AI assistant | Buyer | Not integrated | src/app/core/services/ai-assistant.service.ts; buyer/pages/ai-assistant |
| `GET /api/assistant/conversations/{conversationId}` | AI assistant | Buyer | Not integrated | src/app/core/services/ai-assistant.service.ts; buyer/pages/ai-assistant |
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
| `POST /api/checkout` | Orders, checkout and pickup | Buyer | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `GET /api/notifications` | Notifications | Buyer, Supplier, Admin | Not integrated | src/app/shared/components/navbar; admin/pages/notifications |
| `PUT /api/notifications/{notificationId}/read` | Notifications | Buyer, Supplier, Admin | Not integrated | src/app/shared/components/navbar; admin/pages/notifications |
| `PUT /api/orders/{orderId}/payment/submission` | Payments | Buyer | Not integrated | buyer/pages/checkout and order-detail; supplier/pages/payments and order-detail |
| `POST /api/supplier/orders/{orderId}/payment/confirm` | Payments | Supplier | Not integrated | buyer/pages/checkout and order-detail; supplier/pages/payments and order-detail |
| `POST /api/orders/{orderId}/review` | Reviews | Buyer | Not integrated | buyer/pages/product-detail; admin/pages/reviews |
| `GET /api/orders` | Orders, checkout and pickup | Buyer | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `GET /api/orders/{orderId}` | Orders, checkout and pickup | Buyer | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `GET /api/orders/{orderId}/pickup` | Orders, checkout and pickup | Buyer | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `GET /api/products/{productId}/reviews` | Reviews | Public | Not integrated | buyer/pages/product-detail; admin/pages/reviews |
| `GET /api/products/{productId}` | Products and images | Public | Integrated | Buyer product-detail route; invalid and legacy IDs show not found |
| `GET /api/products/{productId}/images/{imageId}` | Products and images | Public | Integrated | Buyer product-detail route uses image IDs from detail response |
| `GET /api/products` | Products and images | Public | Integrated | Buyer catalogue and category-filtered product listings |
| `PUT /api/reviews/{reviewId}` | Reviews | Buyer | Not integrated | buyer/pages/product-detail; admin/pages/reviews |
| `DELETE /api/reviews/{reviewId}` | Reviews | Buyer | Not integrated | buyer/pages/product-detail; admin/pages/reviews |
| `POST /api/supplier/login` | Authentication | Public | Integrated | src/app/core/api/authentication-api.ts; login, registration and password-reset pages |
| `GET /api/supplier/categories` | Categories | Supplier | Integrated | supplier/pages/profile |
| `PUT /api/supplier/categories` | Categories | Supplier | Integrated | supplier/pages/profile |
| `PUT /api/supplier/collection-information` | Supplier collection | Supplier | Not integrated | supplier/pages/profile |
| `PUT /api/supplier/orders/{orderId}/progress` | Orders, checkout and pickup | Supplier | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `GET /api/supplier/orders` | Orders, checkout and pickup | Supplier | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `PUT /api/supplier/orders/{orderId}/pickup/ready` | Orders, checkout and pickup | Supplier | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
| `PUT /api/supplier/orders/{orderId}/pickup/confirm` | Orders, checkout and pickup | Supplier | Not integrated | buyer/pages/checkout and my-orders; supplier/pages/orders; admin/pages/orders |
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
- `GET /api/products` is anonymous. Query keys are `page`, `pageSize`, `search`, `categoryId`, `minPrice`, `maxPrice`, `sort`; defaults are page 1, size 20 and `newest`. Size is 1ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ100, search at most 100 characters, and sort is `newest`, `priceAsc`, `priceDesc` or `nameAsc`. Price bounds are nonnegative decimal(18,2). Results include items, page, pageSize, totalCount and totalPages. Each item includes id, name, categoryId, price, isInStock, warrantyDurationMonths and createdAt, but no image, rating, brand or discount. Invalid query is 400; temporary persistence failure 503; unexpected failure 500.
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


### Phase 06A ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Supplier profile and categories

The supplier profile page consumes profile GET and PUT, assignment GET and PUT, and the previously integrated public categories GET. Three operations are newly integrated: profile PUT and supplier categories GET and PUT. The 77-operation matrix now has **36 fully integrated, three partial, and 38 other remaining**. The three partial Admin moderation operations remain unchanged. Collection-information PUT has no corresponding merged GET and is deferred; product, order and dashboard operations remain outside this phase. See the integration log for verification and limitations.


### Phase 06B ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Supplier product listing and creation

The supplier product list, detail and draft-creation pages consume three new operations: `GET /api/supplier/products`, `GET /api/supplier/products/{productId}` and `POST /api/supplier/products`. The 77-operation matrix now has **39 fully integrated, three partial and 35 other remaining**. The three partial Admin moderation operations are unchanged. Supplier category GET and public categories GET are reused, not counted again. Collection information PUT and account-menu refresh remain limited as documented in Phase 06A. Product editing, image management, publication, deletion, orders and dashboards are not integrated by this phase.

### Phase 06C ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Supplier product editing and publication

The supplier edit and detail pages now consume `PUT /api/supplier/products/{productId}`, `PUT /api/supplier/products/{productId}/publish` and `PUT /api/supplier/products/{productId}/deactivate`. Previously integrated detail GET and category GETs are reused. The 77-operation matrix now has **42 fully integrated, three partial and 32 other remaining**. The partial Admin moderation operations are unchanged. Supplier product deletion is unsupported by the merged backend; deactivation is unpublication, not deletion. Image management, supplier orders and dashboard integrations remain outside this phase. The collection-information retrieval and account-menu refresh limitations remain open.

### Phase 06D Ã¢â‚¬â€ Supplier product images

The product detail image panel consumes supplier upload, delete and reorder operations. The previously integrated supplier detail GET supplies metadata and is not recounted; no supplier private-preview operation exists. Three operations are newly integrated, producing **45 fully integrated, three partial and 29 other remaining** of 77. The three partial Admin moderation operations are unchanged. Category-assignment enforcement, general product concurrency, product deletion, collection-information retrieval and account-menu refresh remain backend or integration limitations documented in earlier phases.

### Phase 06E Ã¢â‚¬â€ Supplier dashboard

The dashboard reuses the supplier product list's page-size-one `totalCount` metadata, supplier profile, supplier category assignment and public categories. Six count requests show total, draft, published, suspended, in-stock and out-of-stock products as independent reads. Order summaries exist in the merged backend but remain outside this phase; no dedicated supplier dashboard endpoint was found. Other financial and activity metrics remain unavailable. The account summary is invalidated on a confirmed profile update and refreshed from the authoritative profile GET, with business email kept separate from authentication identity. No new operation was integrated: **45 fully integrated, three partial and 29 other remaining** out of 77. The limitations documented in Phase 06D remain, except that the stale account-summary limitation is resolved when the authoritative reload succeeds.

### Phase 06F Ã¢â‚¬â€ Final Supplier acceptance

The 77-operation matrix was reconciled: **45 integrated, three partial and 29 other remaining**, with 12 newly integrated during Phase 06. The final frontend suite passed **246 tests across 52 files** and production build passed with 11 existing stylesheet budget warnings. Supplier orders, collection information UI, live storage/scanner verification and manual browser acceptance remain deferred. Counts on the Supplier dashboard are independent snapshots. Successful profile updates refresh the account summary from an authoritative GET; failed reloads leave it unavailable until retry.

**High-priority release requirements:** backend enforcement of supplier category assignments for create, update and publish under concurrent changes; and general product-update concurrency protection beyond expected stock. Supplier product deletion/archive, private-image preview, primary-image selection, collection-information retrieval and, if needed, dedicated dashboard summaries remain absent. Existing Admin discovery gaps and three partial moderation integrations are unchanged. This is frontend integration acceptance for commit and PR review, not production release approval.

### Phase 07A â€” Buyer profile

The Buyer profile page now consumes `GET /api/buyer/profile` and `PUT /api/buyer/profile`. GET was already counted for the shared account profile; PUT is newly integrated. The 77-operation matrix now has **46 fully integrated, three partial and 28 other remaining**. Previously documented backend gaps and the three partial Admin moderation integrations remain unchanged. Buyer cart, checkout, orders, payments, reviews and notifications are outside this phase.

### Phase 07B — Buyer cart

The authenticated Buyer cart page uses the merged cart GET, quantity PUT and DELETE, and the public product detail page invokes cart POST. All four cart operations are newly integrated; counts are **50 fully integrated, three partial and 24 other remaining** of 77. The existing legacy mock cart is isolated to unintegrated legacy components and gated checkout; it is never treated as the Buyer cart or synchronized into it. Guest cart synchronization is deferred to Phase 07C; no local cart is silently replayed. Checkout, orders, payments and the earlier documented backend limitations remain outside this phase.

### Phase 07C — Storefront cart synchronization

Home, catalogue/search/category listings, public product detail, cart page and desktop/mobile cart navigation share the authenticated Buyer cart store. Guests must sign in and explicitly click again; no anonymous backend cart or merge operation exists. Cart counts are current-tab snapshots, and manual cart refresh is available for changes made in another tab. The legacy mock cart remains isolated to deferred components and gated checkout. No operation was newly integrated: **50 fully integrated, three partial and 24 other remaining** of 77. Full frontend tests passed **264 across 57 files**, and production build passed with 11 existing stylesheet budget warnings. Existing backend gaps and the three partial Admin moderation operations remain.

### Phase 07D — Buyer acceptance

The Buyer profile and cart integration is ready for commit and PR review with documented limitations. A session-switch mutation race was corrected and the frontend suite passed **266 tests across 57 files**; production build passed with 11 existing stylesheet budget warnings. API accounting remains **50 integrated, three partial and 24 other remaining** out of 77, including five new operations in Phase 07. Guest cart merge and automatic cross-tab cart synchronization are unsupported, and checkout/orders/payments remain deferred. Buyer profile versioning and cart ETag/idempotency are absent; Supplier category-assignment enforcement and general product-update concurrency protection remain high-priority backend release requirements. Live backend and manual browser acceptance are deferred; this is not production release approval.
