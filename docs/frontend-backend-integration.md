# Frontend–backend integration foundation

Frontend baseline: `d771c403aa58be3419e0b661f0a46c0043a39f44`, branch `feature/frontend-backend-integration`. Backend inspected read-only at `9ef24ec2be6cb4de9fbec6c492b3574b9458b12a`, branch `feature/ai-shopping-chatbot`; local `origin/develop` contains this commit. No remote fetch was performed. The backend working tree already had modified build artifacts.

## Phase 01 acceptance scope

Phase 01 establishes and verifies the integration transport foundation. The real browser category probe verifies connectivity through Angular HttpClient, HTTPS and the configured CORS policy; it does not constitute completed catalogue or other business integration. The existing inventory of 77 operations is sufficient for initial integration planning, but it is not an exhaustive source-level review of all 77 contracts. Complete the business rules, conditional validation, failure behavior and authorization review for each module before integrating that module.

## Configuration and operation

Run the frontend using `npm install` only if dependencies are missing, then `npm start` (default Angular origin `http://localhost:4200`). `npm run build` uses production configuration. Development URL is in `src/environments/environment.development.ts`, production URL in `src/environments/environment.ts`; configure the production `/api` reverse proxy or replace that value with the deployment API URL at build time. No deployment origin is assumed. Angular development file replacement is in `angular.json`. Never put secrets in these files.

Backend Development launch profile: from the backend directory use `dotnet run --launch-profile https`. The profile listens at `https://localhost:7279` and `http://localhost:5152`; trust the development certificate using `dotnet dev-certs https --trust` if necessary. Do not disable certificate validation. Startup also registers cleanup workers; check local configuration and database before starting. On 2026-12-07, Swagger UI, Swagger JSON and the public categories endpoint returned 200 over HTTPS with certificate verification enabled. After the user corrected CORS, a temporary headless Chrome run executed the actual Angular category service from http://localhost:4200: the HTTPS request returned 200, validated one Electronics category, and carried no Authorization header. The temporary diagnostic was removed.

CORS uses `Cors:AllowedOrigins` (no origins means none allowed); configure the exact Angular origin, for example the process environment key `Cors__AllowedOrigins__0` as `http://localhost:4200`. Default policy allows GET, POST, PUT, PATCH, DELETE and Authorization, Content-Type, X-CSRF-Protection, If-Match and Idempotency-Key; credentials are allowed only for listed origins. Supplier profile and Admin document policies are narrower. Authentication also validates `AuthSession:AllowedOrigin` and Google validates `GoogleAuth:AllowedOrigin`: inspect backend validation and configure compatible origins before Phase 02, including its HTTPS requirements. Live GET and GET/POST/PUT/PATCH/DELETE preflights allowed the Angular origin, requested Authorization and Content-Type headers, and credentials; the GET exposed ETag. An untrusted origin received no allow-origin header. HTTPS certificate validation passed. A read-only SQL Server session query showed that the backend listener process had sessions connected to Bidlify_LocalDevelopment, which has 26 migrations.

## Client boundaries

`provideHttpClient` registers an interceptor; regular Angular HttpClient supports caller options, query parameters, multipart boundaries, blobs and empty responses without mutation retries. `ApiUrl` resolves only configured API paths, including backend relative `/api/...` resource URLs; reject external origins. Public images may be loaded anonymously; protected document and image previews require authenticated HTTP blob requests, never exposed storage paths. In-memory `ApiAccessToken` is independent of mock `AuthService`, is empty by default, and only attaches Bearer tokens to the configured API origin/path while preserving explicit Authorization. There is no persistent token storage or automatic cookie sending. Future login/refresh/logout must explicitly use credentials and the backend CSRF/origin contract. Client role guards do not authorize backend resources.

`normalizeApiError` preserves HTTP status and validation dictionaries and uses fixed messages instead of raw server details; consumers must call it when handling an error. `PublicCategoriesService.list()` is a read-only integration probe; it is not wired into the existing catalogue UI and rejects malformed responses. No requests are made merely by bootstrapping the app.

## Frontend inventory and status

AuthService uses simulated Buyer, Supplier and Admin users, with no real authentication. CatalogService uses mock categories, products and reviews. CartService uses local state and mock pickup branches. OrderService uses mock orders/payment configuration. PortalService uses mock portal data. AiAssistantService generates mock replies. SponsoredPromotionService and SponsoredPaymentGatewayService simulate promotions and payment validation. No frontend HttpClient, fetch, localStorage or sessionStorage usages were found before this foundation. Bidding/reverse bidding, sponsored promotions and payment gateways have no matching backend contract. Backend payments are manual confirmation, not gateway settlement. Assistant endpoints exist but Gemini remains unconfigured. Existing UI features are not integrated by this phase.

## Contract inventory

The [live OpenAPI inventory](api-openapi-inventory.md) covers all 77 operations with declared request fields, parameters, responses, and source acceptance notes. Swagger does not capture every validator or service rule; check source before implementation. The backend acceptance inventory follows for additional behavioral context.



`Buyer`, `Supplier`, and `Admin` mean the matching current JWT role and a valid current server session. Protected handlers also use current account/session state and resource ownership checks where listed. Public routes do not require a JWT. Success statuses and primary response types are shown; failures use the controller's documented validation, authorization, not-found, conflict, or sanitized infrastructure responses.

### Public catalogue and reviews — 5 routes

| Method and route | Access | Input → success contract and key rule |
|---|---|---|
| `GET /api/categories` | Public | No input → `200 IReadOnlyList<CategoryResponse>`; only publicly eligible categories. |
| `GET /api/products` | Public | `ProductListQuery` → `200 ProductPageResponse`; bounded paging, validated sort/search/category/price filters, published and eligible products only. |
| `GET /api/products/{productId:int}` | Public | Product ID → `200 ProductDetailResponse`; returns only a publicly eligible product, otherwise 404. |
| `GET /api/products/{productId:int}/images/{imageId:int}` | Public | Product/image IDs → `200 image/jpeg` or `image/png`; image must be approved and belong to the currently visible product. |
| `GET /api/products/{productId:int}/reviews` | Public | `ProductReviewsQuery` → `200 ProductReviewsResponse`; paged, reviewer identity is presented as Anonymous, product must be public. |

### Authentication and supplier entry — 11 routes

| Method and route | Access | Input → success contract and key rule |
|---|---|---|
| `POST /api/auth/password-reset` | Public | `PasswordResetRequest` → generic `200 PasswordResetResponse`; does not disclose whether an account exists. Email is queued only when SMTP is enabled. |
| `POST /api/auth/password-reset/confirm` | Public | `PasswordResetConfirmRequest` → `200 PasswordResetConfirmResponse`; reset token is one-use, short-lived, and successful reset invalidates prior sessions. |
| `POST /api/auth/login` | Public | `LoginRequest` plus HTTPS, configured Origin, and `X-CSRF-Protection` → `200 LoginResponse` and secure refresh cookie. |
| `POST /api/auth/refresh` | Public | Secure refresh cookie plus HTTPS, configured Origin, and CSRF header → `200 LoginResponse`; rotates the single-use refresh token. |
| `POST /api/auth/logout` | Public | Refresh cookie plus HTTPS, configured Origin, and CSRF header → `204`; revokes the associated session when valid and clears the cookie. |
| `POST /api/auth/register/buyer` | Public | `RegisterBuyerRequest` → `201 RegistrationResponse`; server assigns Buyer identity and profile. |
| `POST /api/auth/google/sign-in` | Public | `GoogleLoginRequest` and browser challenge binding → `200 LoginResponse` and secure refresh cookie; Google token validation is external-auth infrastructure, not an AI call. |
| `POST /api/auth/google/challenge` | Public | No body; HTTPS and configured Google Origin → `200 GoogleChallengeResponse` and browser-bound challenge cookie. |
| `POST /api/supplier/login` | Public | `LoginRequest` → `200 LoginResponse` and secure refresh cookie; only eligible approved Suppliers receive an authenticated session. |
| `POST /api/supplier/register` | Public | `multipart/form-data` `RegisterSupplierRequest`, including the two NIC images; 12 MiB request bound → `201 RegisterSupplierResponse`; duplicate/busy/scan failures do not silently approve. |
| `POST /api/supplier/reapply` | Public | `multipart/form-data` `ReapplySupplierRequest`; 12 MiB request bound → `200 SupplierReapplicationResponse`; limited to eligible rejected Supplier accounts. |

### Buyer, shared notification, and Assistant operations — 19 routes

| Method and route | Access | Input → success contract and key rule |
|---|---|---|
| `GET /api/buyer/profile` | Buyer | No input → `200 BuyerProfileResponse`; current user's profile only. |
| `PUT /api/buyer/profile` | Buyer | `UpdateBuyerProfileRequest` JSON → `200 BuyerProfileResponse`; current user's profile only. |
| `GET /api/cart` | Buyer | No input → `200 CartViewResponse`; current user's cart and current product availability. |
| `POST /api/cart/items` | Buyer | `AddCartItemRequest` → `200 CartItemResponse`; published, active, approved Supplier product and available stock required. |
| `PUT /api/cart/items/{productId}` | Buyer | Product ID and `UpdateCartItemRequest` → `200 CartItemResponse`; operates only on current user's cart. |
| `DELETE /api/cart/items/{productId}` | Buyer | Product ID → `204`; deletes only current user's cart row. |
| `POST /api/checkout` | Buyer | `CheckoutRequest` and one non-empty UUID `Idempotency-Key` → `200 CheckoutResponse`; serializable checkout groups by Supplier, locks products, consumes stock and cart atomically. |
| `GET /api/orders` | Buyer | `BuyerOrderHistoryQuery` → `200 BuyerOrderHistoryResponse`; current user's orders only. |
| `GET /api/orders/{orderId:guid}` | Buyer | Order ID → `200 OrderDetailsResponse`; foreign and missing orders are not disclosed. |
| `PUT /api/orders/{orderId:guid}/payment/submission` | Buyer | `SubmitPaymentReferenceRequest` → `200 PaymentResponse`; current buyer's eligible order only. |
| `GET /api/orders/{orderId:guid}/pickup` | Buyer | Order ID → `200 PickupDetailsResponse`; current buyer's order only, with checkout-time collection snapshot. |
| `POST /api/orders/{orderId:guid}/review` | Buyer | `CreateReviewRequest` → `201 ProductReviewResponse`; order must contain the product, be paid and collected, and have no prior review for that order/product. |
| `PUT /api/reviews/{reviewId:long}` | Buyer | `UpdateReviewRequest` → `200 ProductReviewResponse`; current review owner only and purchase eligibility is rechecked. |
| `DELETE /api/reviews/{reviewId:long}` | Buyer | Review ID → `204`; current review owner only. |
| `GET /api/notifications` | Buyer, Supplier, Admin | `NotificationListQuery` → `200 NotificationListResponse`; only caller's notifications. |
| `PUT /api/notifications/{notificationId}/read` | Buyer, Supplier, Admin | Notification ID → `204`; only caller's notification can be changed. |
| `POST /api/assistant/conversations` | Buyer | Exactly `{}` JSON → `201` conversation metadata; Buyer ID comes from authenticated identity. |
| `GET /api/assistant/conversations/{conversationId:guid}` | Buyer | `pageSize` and exclusive `beforeSequence` query → `200 AssistantConversationHistoryResponse`; owned conversation only, bounded persisted history, no provider call. |
| `POST /api/assistant/conversations/{conversationId:guid}/messages` | Buyer | Strict one-field JSON message, 16 KiB body cap → `201 AssistantMessageSubmissionResponse`; owned conversation, rate limited, atomic pair persistence. |

### Supplier operations — 19 routes

| Method and route | Access | Input → success contract and key rule |
|---|---|---|
| `GET /api/supplier/categories` | Supplier | No input → `200 SupplierCategoryResponse`; caller's current category selection. |
| `PUT /api/supplier/categories` | Supplier | `ReplaceSupplierCategoriesRequest` → `200`; replaces selection only with eligible categories. |
| `PUT /api/supplier/collection-information` | Supplier | `SupplierCollectionInformationRequest` → `200 SupplierCollectionInformationResponse`; current Supplier only; collection details are explicitly attested. |
| `GET /api/supplier/profile` | Supplier | No input → `200 SupplierProfileResponse`; current approved Supplier only. |
| `PUT /api/supplier/profile` | Supplier | `UpdateSupplierProfileRequest`, strong `If-Match` ETag → `200 SupplierProfileResponse`; row-version concurrency protection. |
| `GET /api/supplier/orders` | Supplier | Paged order-history query → `200 SupplierOrderListResponse`; caller's Supplier orders only. |
| `PUT /api/supplier/orders/{orderId:guid}/progress` | Supplier | Optional `OrderProgressRequest` → `200 OrderProgressResponse`; Supplier-owned order and valid progress transition only. |
| `POST /api/supplier/orders/{orderId:guid}/payment/confirm` | Supplier | `ConfirmPaymentRequest` → `200 PaymentResponse`; owned order, approved Supplier, exact amount, and pending payment required. |
| `PUT /api/supplier/orders/{orderId:guid}/pickup/ready` | Supplier | Empty body → `200 PickupTransitionResponse`; owned order, collection location, and required payment state. |
| `PUT /api/supplier/orders/{orderId:guid}/pickup/confirm` | Supplier | Empty body → `200 PickupTransitionResponse`; owned order must be ready and paid. |
| `GET /api/supplier/products` | Supplier | `SupplierProductListQuery` → `200 SupplierProductPageResponse`; caller's products only. |
| `GET /api/supplier/products/{productId:int}` | Supplier | Product ID → `200 SupplierProductDetailResponse`; caller's product only. |
| `POST /api/supplier/products` | Supplier | `CreateProductRequest` JSON → `201 SupplierProductDetailResponse`; approved Supplier and eligible category required; creates a draft. |
| `PUT /api/supplier/products/{productId:int}` | Supplier | `UpdateProductRequest` JSON → `200 SupplierProductDetailResponse`; owned product, current stock/version expectation, eligible category. |
| `PUT /api/supplier/products/{productId:int}/publish` | Supplier | Product ID → `200 SupplierProductStateResponse`; publication requirements include active category and approved image. |
| `PUT /api/supplier/products/{productId:int}/deactivate` | Supplier | Product ID → `200 SupplierProductStateResponse`; caller's product only. |
| `POST /api/supplier/products/{productId:int}/images` | Supplier | One multipart image; 6 MiB request limit and content validation/scanning → `201 SupplierProductImageResponse`; owned product only. |
| `DELETE /api/supplier/products/{productId:int}/images/{imageId:int}` | Supplier | Product/image IDs → `204`; owned association and primary-image rules apply. |
| `PUT /api/supplier/products/{productId:int}/images/order` | Supplier | `ReorderProductImagesRequest` JSON, 4 KiB limit → `200 IReadOnlyList<SupplierProductImageResponse>`; exact owned image set/order required. |

### Admin operations — 23 routes

| Method and route | Access | Input → success contract and key rule |
|---|---|---|
| `GET /api/admin/orders` | Admin | `AdminOrderListQuery` → `200 AdminOrderListResponse`; read-only order administration. |
| `GET /api/admin/users` | Admin | `AdminUserListQuery` → `200 AdminUserListResponse`; bounded user listing. |
| `GET /api/admin/users/{userId:guid}` | Admin | User ID → `200 AdminUserResponse`; restricted projection, 404 if missing. |
| `PUT /api/admin/users/{userId:guid}/account-status` | Admin | `AdminAccountStatusRequest` → `200 AdminAccountStatusResponse`; protected target classes only, deactivation increments token version and revokes sessions, audited. |
| `GET /api/admin/profile` | Admin | No input → `200 AdminProfileResponse`; current Admin only. |
| `PUT /api/admin/profile` | Admin | `UpdateAdminProfileRequest` JSON → `200 AdminProfileResponse`; current Admin only, concurrency checked. |
| `GET /api/admin/categories` | Admin | No input → `200 IReadOnlyList<CategoryResponse>`. |
| `GET /api/admin/categories/{id:int}` | Admin | Category ID → `200 CategoryResponse`, 404 if missing. |
| `POST /api/admin/categories` | Admin | `CreateCategoryRequest` → `201 CategoryResponse`; category validation and hierarchy constraints. |
| `PUT /api/admin/categories/{id:int}` | Admin | `UpdateCategoryRequest` → `200 CategoryResponse`; category hierarchy and eligibility constraints. |
| `PATCH /api/admin/categories/{id:int}/deactivate` | Admin | Category ID → `200 CategoryResponse`; prevents use by new public Products. |
| `PATCH /api/admin/categories/{id:int}/reactivate` | Admin | Category ID → `200 CategoryResponse`; root/subcategory rules apply. |
| `PUT /api/admin/suppliers/{supplierId:int}/approval-status` | Admin | `SupplierApprovalRequest` → `200 SupplierApprovalResponse`; approved state transitions audited and concurrency checked. |
| `GET /api/admin/suppliers` | Admin | `AdminSupplierListQuery` → `200 AdminSupplierListResponse`; bounded filtering/paging. |
| `GET /api/admin/suppliers/{id:int}` | Admin | Supplier ID → `200 AdminSupplierDetailsResponse`; review metadata only, not raw document bytes. |
| `GET /api/admin/suppliers/{id:int}/documents/{documentType}` | Admin | NIC document type → `200 image/jpeg` or `image/png`; only scan-passed verified document; each read must be audited before bytes are returned. |
| `GET /api/admin/suppliers/pending` | Admin | No input → `200 IReadOnlyList<SupplierManagementResponse>`. |
| `POST /api/admin/suppliers/{id:int}/approve` | Admin | Supplier ID → `200 SupplierManagementResponse`; valid current approval transition only. |
| `POST /api/admin/suppliers/{id:int}/reject` | Admin | `RejectSupplierRequest` → `200 SupplierManagementResponse`; rejection reason and transition validation. |
| `GET /api/admin/products/images/pending` | Admin | `AdminPendingProductImagesQuery` → `200 AdminPendingProductImagesResponse`; bounded pending-image listing. |
| `GET /api/admin/products/{productId:int}/images/{imageId:int}` | Admin | Product/image IDs → `200 image/jpeg` or `image/png`; private preview, verified database-owned key, no filename input. |
| `PUT /api/admin/products/{productId:int}/images/{imageId:int}/moderation-status` | Admin | Strict JSON `AdminProductImageModerationRequest`, 8 KiB limit → `200 AdminProductImageModerationResponse`; current product/image association and moderation transition checked. |
| `PUT /api/admin/products/{productId:int}/moderation-status` | Admin | `ProductModerationRequest` → `200 ProductModerationResponse`; reason and moderation-state constraints apply. |

Runtime verification asserts these are exactly **77 distinct HTTP-method/route-pattern pairs**, with no duplicate pair. The Supplier management `pending` literal and integer-ID route are constraint-separated. No controller route was added by this review.



## Remaining phases

Before implementing Phase 02 authentication, fully inspect the backend authentication controllers, DTOs, validators and services, including session rules, cookies, CSRF, refresh behavior and account-state restrictions. Phase 02 also requires verified HTTPS origins and CORS, real backend session handling and explicitly provisioned test accounts. Business API integration remains future work.
