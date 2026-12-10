# Frontend–backend integration foundation

Frontend baseline: `d771c403aa58be3419e0b661f0a46c0043a39f44`, branch `feature/frontend-backend-integration`. Backend inspected read-only at `9ef24ec2be6cb4de9fbec6c492b3574b9458b12a`, branch `feature/ai-shopping-chatbot`; local `origin/develop` contains this commit. No remote fetch was performed. The backend working tree already had modified build artifacts.

## Phase 01 acceptance scope

Phase 01 establishes and verifies the integration transport foundation. The real browser category probe verifies connectivity through Angular HttpClient, HTTPS and the configured CORS policy; it does not constitute completed catalogue or other business integration. The existing inventory of 77 operations is sufficient for initial integration planning, but it is not an exhaustive source-level review of all 77 contracts. Complete the business rules, conditional validation, failure behavior and authorization review for each module before integrating that module.

## Phase 02D2 session core and limitations

Authentication has one reactive session state: initializing, unauthenticated, authenticated or invalidated. A validated backend login or refresh response sets role, user ID, expiration and an in-memory access token. Guards await initialization through refresh and check the backend role; mock identities cannot authorize routes. Admin, Buyer and Supplier password login forms call the session core. The Supplier form distinguishes confirmed Pending and Rejected responses from a generic 403. Role-specific profile details come from protected backend profile endpoints and are fenced to the session generation. Google sign-in remains unavailable.

Login, refresh and logout use the CSRF-protected credentialed transport. A single-flight refresh and a local queue serialize cookie-changing operations; Web Locks serialize them across tabs and BroadcastChannel invalidates other tabs when account state changes. Browsers without either capability fail closed rather than risk concurrent use of a rotating refresh cookie. Network or server failures with uncertain cookie effects quarantine further cookie operations in that page; a reload does not establish whether an earlier request committed, so real browser recovery and multi-tab behavior still require acceptance testing. Logout clears local state immediately and reports whether the request completed; a successful empty response alone does not prove revocation of a previously authenticated session. Before a new login, the core clears the existing shared cookie under the lock; it does not submit credentials if that cleanup has an uncertain outcome. Wrong-role logins and stale successful cookie responses attempt cleanup before releasing the lock. Automatic retries are limited to GET and HEAD, once, and never cross a local account-change generation.

Access tokens are held in memory only. Authentication requests are anonymous to the bearer interceptor, which never enables credentials globally or forwards backend tokens to external origins. Subsequent user-reported browser verification is recorded below; cookie attributes and rotation remain pending. Google OAuth and SMTP are not configured. Do not provision identities until separately authorized.

## Phase 02D3 login UI limitations

Password login is connected to the session core for Admin, Buyer and Supplier. Account profile reads use the matching protected endpoint; loading or failure never substitutes a mock identity, and stale account responses are discarded. Logout immediately clears local state; the UI distinguishes a completed server request from an uncertain outcome without claiming revocation. Google sign-in remains unconfigured. Admin and Buyer browser checks were subsequently reported as described below; Supplier acceptance remains pending.

Account-specific cart and order views and portal business content are temporarily unavailable to prevent mock records crossing real accounts. The local cart is cleared on session changes; public catalogue content remains simulated. These restrictions can be removed when those modules are integrated with the backend.

## Phase 02D4 registration

Buyer registration posts the source-defined JSON fields to /api/auth/register/buyer, validates required fields and the 8 to 128 character password policy, and returns to sign-in without creating a session. Supplier registration and reapplication post multipart data with repeated CategoryIds fields; no multipart Content-Type is set manually. The forms use the public categories endpoint and offer only active second-level subcategories under the active Electronics root. The backend accepts an empty category collection, but this UI requires a selection; the backend remains authoritative for eligibility.

Initial Supplier registration requires distinct JPEG or PNG front and back NIC images, each nonempty and at most 5 MiB. Reapplication accepts optional replacements; omitted images must pass backend checks for a reusable existing document. Passwords, NIC values and file references stay in memory and are cleared on successful submission or form disposal. A successful backend Pending response does not create an authenticated session. An uncertain network or server outcome is not automatically retried; contact support before attempting again. Supplier scanner and storage availability, actual Supplier account creation, category data and Supplier browser workflows have not been verified live. No accounts were created for frontend tests. The production build passed with 11 existing SCSS budget warnings; the frontend suite passed 125 tests across 32 files at that phase.

## Phase 02D5 password reset

Admin, Buyer and Supplier sign-in screens link to /forgot-password. The request form posts an email to /api/auth/password-reset and displays the same conditional message for every accepted request. HTTP 200 does not confirm that an account exists or an email was sent. The confirmation route is /reset-password; the backend constructs links with URI-escaped email and token query parameters. On a direct link, the frontend decodes once, removes the query from browser history before Angular starts, and retains the token temporarily in memory. The reset page uses a no-referrer policy, does not use browser storage and clears credentials on completion or disposal. The initial HTTP request still reaches the frontend host with the query, so hosting access logs must be configured not to retain reset-link parameters.

Confirmation posts email, token, newPassword and confirmPassword to /api/auth/password-reset/confirm. The Identity policy requires 8 to 128 characters, with no mandatory character classes; reset tokens expire after 30 minutes. A successful reset revokes the reset account's backend sessions. Since the response does not identify that account, the frontend revalidates an existing session rather than logging out an unrelated account. Network and server failures with uncertain confirmation outcomes are not retried automatically.

For a future local SMTP-enabled run, a proposed process setting is PasswordReset__FrontendResetUrl=https://localhost:4200/reset-password. The backend requires an absolute HTTPS URL without a query or fragment. This setting and SMTP were not activated here; no reset email was sent and no live reset was performed. Automated frontend tests use synthetic values; the production build passed with 11 existing SCSS budget warnings and 144 tests passed across 36 files.

## Phase 02D6 security review and Phase 02E preparation

Final verification: production build passed with 11 existing SCSS budget warnings and no new warnings; 152 frontend tests passed across 36 files. The initial production bundle was 457.94 kB raw (113.64 kB estimated transfer), compared with 457.34 kB raw in Phase 02D5. Backend test counts remain historical and were not rerun.

Source review corrected four issues: an uncertain cookie operation previously blocked only its originating tab; a delayed read could be replayed using a later account's token; reused Admin/Supplier parent routes did not rerun role checks for child navigation; and cached role computations could report an expired session as signed in. Cookie-changing operations now write a non-sensitive pending marker in localStorage under the shared Web Lock before sending a request, remove it only after a definite outcome, and broadcast uncertainty. The marker contains no credentials, tokens, identity or role. Storage, Web Locks and BroadcastChannel must all be available; otherwise cookie operations fail closed. The interceptor checks the original session generation after refresh before replay, and child routes check the current role. These controls do not replace backend authorization.

A pending marker can remain after a tab crash or an uncertain network/server response, including after a reload. Do not repeatedly retry, automatically clear the marker, or assume the server rolled back. Close application tabs, allow in-flight requests to finish, and have an authorized operator verify and, if needed, revoke the relevant server sessions. Only after that review, clear the frontend origin's site data or remove the bidlify-cookie-operation-pending-v1 localStorage marker in the browser. Clearing site data may remove other local preferences. Browser cross-tab and recovery behavior still require live acceptance.

| Operation | Frontend / backend contract | Acceptance status |
|---|---|---|
| auth/login | Credentialed JSON login, CSRF header, role-checked response and refresh cookie | Automated; user reports Admin and Buyer login passed |
| supplier/login | Credentialed JSON login; approved, pending and rejected responses distinguished | Automated; live pending |
| auth/register/buyer | Anonymous JSON, returns Buyer registration without session | Automated; user reports 201 registration and 409 duplicate email |
| supplier/register | Anonymous multipart, repeated category IDs and both NIC images, Pending response | Automated; scanner/storage live pending |
| supplier/reapply | Anonymous multipart with account credentials and conditional replacement documents | Automated; scanner/storage live pending |
| auth/refresh | Credentialed, CSRF-protected rotation; shared Web Lock and single flight | Automated; live cookie rotation pending |
| auth/logout | Credentialed and CSRF-protected; local state clears immediately | Admin revocation correlated; Buyer cross-tab UI and refresh 401 reported, Buyer revocation pending |
| auth/password-reset | Anonymous JSON; generic response, no claim of email delivery | Automated; SMTP unconfigured |
| auth/password-reset/confirm | Anonymous JSON, 30-minute token and session revocation | Automated; live reset pending SMTP |
| auth/google/challenge | HTTPS and Google origin; browser-bound challenge cookie | Frontend unavailable; Google unconfigured |
| auth/google/sign-in | HTTPS, Google origin and credential plus challenge binding | Frontend unavailable; Google unconfigured |

Phase 02E requires explicit authorization for disposable identities, the verified HTTPS origins and CORS/CSRF settings, the intended LocalDB database, and accessible scanner/storage for Supplier registration. No accounts were created during review. If an Admin role is absent, the authorized operator may run the backend's role-provisioning command; if an Admin account is absent, run the fresh isolated assembly interactively with --seed-admin --environment Development. The command prompts for email and a masked password (15–128 characters for the historical Phase 02E runtime; 8–128 for merged Backend commit c9f7057); do not pass credentials on a command line or through chat. Supplier Pending/Rejected/Approved fixtures must follow real registration, document scanning and authorized approval/rejection workflows, or use ownership-verified isolated integration fixtures. Do not insert Identity records directly or bypass approval/scanning. The following are proposed commands from the isolated backend build directory, only after explicit authorization and verification of the target database; neither was executed in this review:

```powershell
dotnet bin/Debug/net10.0/Ecommerce-Backend.dll --seed-roles --environment Development
dotnet bin/Debug/net10.0/Ecommerce-Backend.dll --seed-admin --environment Development
```

| Browser acceptance scenario | Fixture / configuration | Required browser and API evidence | Current readiness |
|---|---|---|---|
| Admin login and protected access | Authorized Admin | Login response, role and protected profile/guard behavior | Account required |
| Buyer registration and login | Disposable Buyer | Registration 201 without session, then Buyer login | Account creation authorization required |
| Supplier Pending and Rejected | Eligible Supplier applications | Correct response and no dashboard access | Scanner and authorized decisions required |
| Approved Supplier login | Approved Supplier | Dedicated login, Supplier role and profile | Fixture and scanner/approval required |
| Refresh-cookie issuance | Any eligible account | Browser cookie attributes and credentialed response | Account required |
| Reload restoration | Eligible account and issued cookie | Refresh request and restored role after reload | Account required |
| Rotation | Eligible active session | One refresh, cookie replacement, no reuse | Account required |
| Cross-tab coordination | Two same-origin tabs | Lock ordering and invalidation without token reuse | Account required |
| Account switching | Two authorized accounts | Old state cleared and new account only | Accounts required |
| Logout and cookie clearing | Active session | Local clear, logout response and cookie removal | Account required |
| Revoked session denial | Authorized revocation fixture | Protected endpoint rejects revoked token and refresh | Fixture required |
| Wrong-role access | Accounts of different roles | No protected access and safe cookie cleanup | Accounts required |
| Uncertain logout recovery | Controlled network interruption | Local clear, retained marker, no retry before operator review | Account and controlled fault required |
| Public browsing after logout | No account | Public navigation and anonymous categories request | Previously verified; rerun in acceptance |
| Password reset and registration | Authorized fixtures; SMTP for real email | Generic request, token handling, session revocation, registration response | SMTP/scanner and authorization required |

## Configuration and operation

Development authentication requires HTTPS on both origins. `npm start` serves HTTP and is incompatible with the authentication session policy. Production continues to use same-origin `/api`; development uses `https://localhost:7279/api`.

On Windows, check trust with `dotnet dev-certs https --check --trust`. If necessary, run `dotnet dev-certs https --trust` and complete the operating-system confirmation. Export the trusted development certificate to a private directory outside both repositories, restricted to your account. The private key below is unencrypted; protect it and never commit, share or publish it.

```powershell
$certDir = '<private directory outside both repositories>'
dotnet dev-certs https --export-path (Join-Path $certDir 'localhost.pem') --format PEM --no-password
$env:BIDLIFY_HTTPS_CERT = Join-Path $certDir 'localhost.pem'
$env:BIDLIFY_HTTPS_KEY = Join-Path $certDir 'localhost.key'
npm run start:https
```

The frontend is `https://localhost:4200`. The startup script passes Angular's supported SSL options and fails when a path is absent. Do not disable TLS validation.

Build current backend source before startup: restored root artifacts may be stale. Copy the intended backend commit to an isolated directory outside both repositories, excluding `.git`, `bin`, `obj` and test outputs, and run `dotnet build Ecommerce-Backend.csproj -m:1 -p:BuildInParallel=false` in that copy. With the existing local User Secrets CORS index 0, the following process settings add HTTPS without replacing HTTP. Inspect effective CORS keys and choose an unused index on other machines.

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ASPNETCORE_URLS = 'https://localhost:7279'
$env:Cors__AllowedOrigins__1 = 'https://localhost:4200'
$env:AuthSession__AllowedOrigin = 'https://localhost:4200'
$env:GoogleAuth__AllowedOrigin = 'https://localhost:4200'
dotnet bin/Debug/net10.0/Ecommerce-Backend.dll
```

These variables apply only to this process and its children. Preserve the existing database, signing key, storage and session settings in User Secrets. Startup includes background cleanup workers. Google origin alone does not configure Google credentials; password-reset email requires SMTP configuration.

On 2026-12-07, a freshly built isolated copy of backend commit `d9bc0f7` ran in Development. Its loaded assembly was verified from the running process. A read-only LocalDB query identified `Bidlify_LocalDevelopment` with 26 migrations. Swagger JSON and categories returned 200 over trusted HTTPS. In headless Chrome with normal TLS validation, a temporary Angular probe invoked the existing `PublicCategoriesService`: DevTools recorded an anonymous GET from `https://localhost:4200` to `https://localhost:7279/api/categories`, status 200, without an Authorization header. The service validated the actual Electronics DTO. No browser CORS, mixed-content, TLS or network errors were observed. The temporary probe was removed.

A caller-specific credentialed Angular refresh request produced an actual browser OPTIONS preflight, requesting Content-Type and X-CSRF-Protection. The backend returned 204 with the exact frontend allow-origin, credentials and permitted headers; the browser then sent the POST, which returned the expected unauthenticated 401. The default CORS policy also permits Authorization, If-Match and Idempotency-Key and exposes ETag; an unrelated origin received no CORS grant. Supplier profile and Admin document CORS policies are narrower.

The session policy requires HTTPS, exact `Origin: https://localhost:4200`, and one `X-CSRF-Protection: 1` header. The following unauthenticated HTTPS checks used synthetic inputs. All six rejected cases returned 403 for each endpoint; the final column is not successful authentication or proof of session revocation.

| Endpoint | Missing Origin | Untrusted HTTPS Origin | HTTP Origin | Missing CSRF | Incorrect CSRF | Duplicate CSRF | Trusted origin and valid CSRF |
|---|---:|---:|---:|---:|---:|---:|---:|
| POST /api/auth/login | 403 | 403 | 403 | 403 | 403 | 403 | 401 |
| POST /api/supplier/login | 403 | 403 | 403 | 403 | 403 | 403 | 401 |
| POST /api/auth/refresh | 403 | 403 | 403 | 403 | 403 | 403 | 401, no cookie |
| POST /api/auth/logout | 403 | 403 | 403 | 403 | 403 | 403 | 204, no cookie |

The refresh cookie is `__Host-refresh`, Secure, HttpOnly, SameSite=Strict, Path=/, without Domain. The HTTPS localhost origins are same-site, but cross-origin Angular session calls must individually use `withCredentials: true` to receive and send cookies. Do not enable credentials globally or store refresh tokens in JavaScript. Actual issuance, rotation and clearing with legitimate accounts remain for Phase 02D/02E. The temporary unencrypted exported key was restricted to the current user, SYSTEM and administrators; remove it when no longer needed.

Backend PRs #38 and #39 corrected supplier session cookies and added Buyer password login. Admin, eligible Supplier and password-bearing Buyer login, Buyer and Supplier registration/reapplication, shared refresh/logout and password reset are available; Google Buyer sign-in additionally depends on configuration. The session core and guards are implemented; authenticated browser acceptance remains future work.

## Client boundaries

`provideHttpClient` registers an interceptor; regular Angular HttpClient supports caller options, query parameters, multipart boundaries, blobs and empty responses without mutation retries. `ApiUrl` resolves only configured API paths, including backend relative `/api/...` resource URLs; reject external origins. Public images may be loaded anonymously; protected document and image previews require authenticated HTTP blob requests, never exposed storage paths. In-memory `ApiAccessToken` is controlled by the real session core and only attaches Bearer tokens to the configured API origin/path for a valid session while preserving explicit Authorization. There is no persistent token storage or global cookie sending. Login/refresh/logout use caller-specific credentials and the backend CSRF/origin contract. Client role guards do not authorize backend resources.

`normalizeApiError` preserves HTTP status and validation dictionaries and uses fixed messages instead of raw server details; consumers must call it when handling an error. `PublicCategoriesService.list()` is a read-only integration probe; it is not wired into the existing catalogue UI and rejects malformed responses. No requests are made merely by bootstrapping the app.

## Frontend inventory and status

Real password forms use backend login and refresh responses; simulated Google sign-in is unavailable. CatalogService uses mock categories, products and reviews. CartService uses local state and mock pickup branches. OrderService uses mock orders/payment configuration. PortalService uses mock portal data. AiAssistantService generates mock replies. SponsoredPromotionService and SponsoredPaymentGatewayService simulate promotions and payment validation. No frontend HttpClient, fetch, localStorage or sessionStorage usages were found before this foundation. Bidding/reverse bidding, sponsored promotions and payment gateways have no matching backend contract. Backend payments are manual confirmation, not gateway settlement. Assistant endpoints exist but Gemini remains unconfigured. Existing UI features are not integrated by this phase.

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
| `POST /api/supplier/login` | Public | `LoginRequest` plus HTTPS, configured Origin and CSRF header → `200 LoginResponse` and secure refresh cookie for eligible approved Suppliers. |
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

Further live acceptance requires authorized fixtures and the dependencies listed below. Business API integration remains future work.
## Phase 02E logout investigation and controlled retest

The original Admin logout followed by successful refresh has no established root cause. Source inspection confirmed that existing portal shells did not react when a cross-tab session invalidation arrived. They now hide their protected content and navigate to login on loss of the required role. A tab receiving an invalidation also refuses refresh until an explicit login attempt. Existing generation fencing, the shared Web Lock and the pending-operation marker remain in place.

Logout uses credentialed POST `auth/logout` with `X-CSRF-Protection: 1`. Backend source attempts revocation using the refresh cookie and responds 204 even if no matching session is revoked; its cookie deletion uses the same host-only, Secure, HttpOnly, SameSite=Strict, root-path policy as issuance. A successful response alone therefore does not establish revocation. Refresh rotates the credential. These are source observations, not proof of browser cookie inclusion, cookie deletion, database revocation, or the cause of the reported successful refresh.

The user reports a controlled Incognito retest: all Admin tabs reached Admin Login after logout, direct dashboard navigation was denied with refresh 401 and preflight 204, and Chrome's cookie table was empty without manual clearing. This is reported browser evidence; it was not independently observed by the agent.

For targeted server-side acceptance, read-only process inspection resolved the port 7279 listener's launched assembly to `C:\Users\grsha\AppData\Local\Temp\bidlify-phase02c-backend\bin\Debug\net10.0\Ecommerce-Backend.dll`. Its embedded metadata contains the full `d9bc0f7` commit hash, and the isolated checkout is at that commit with no tracked non-generated changes. SQL connection metadata showed the backend process connected to `Bidlify_LocalDevelopment`. These observations establish the runtime provenance for this test, while the embedded commit is build metadata rather than independent proof of a reproducible build.

Before the user signed in, a read-only baseline of Admin sessions was held in memory. Exactly one new Admin session appeared after the controlled login, and it was unrevoked. After the user completed logout, read-only inspection of that same correlated session showed a persisted revocation timestamp and logout revocation reason. No session identifier was recorded. Together with the reported browser result, this satisfies the targeted logout acceptance check. A two-instance automated test covers a delayed refresh racing with cross-tab logout; existing tests cover uncertain-operation fail-closed behavior. The earlier successful post-logout refresh remains unexplained, and the retest does not establish its original cause.

## Password policy alignment

Backend PR #40, merged as `c9f7057`, sets new Buyer and Supplier registration passwords and reset passwords to 8–128 characters. Existing-credential login and Supplier reapplication do not impose this new-password minimum. Password handling and session protections remain unchanged. A shorter minimum permits more easily guessed passwords; longer, unique passwords are recommended.

Frontend verification: 177 tests passed across 36 files, with no failures or skips; the production build passed with existing stylesheet budget warnings. The user subsequently reported live Buyer registration; password reset and Supplier registration against the merged Backend remain pending.

## Authentication integration finalization

The user reports successful HTTPS frontend and Backend connectivity and CORS, Admin login and targeted cross-tab logout, Buyer registration (201), duplicate-email rejection (409), Buyer login (200), authenticated profile retrieval (200), reload restoration through refresh (200), Buyer cross-tab session restoration and logout UI, and refresh rejection (401) after logout. The Buyer results are user-reported and were not independently observed during this review. The previous targeted Admin session revocation check is described above.

Deferred acceptance includes refresh-cookie attributes and rotation, Buyer database persistence and server-session revocation, Supplier registration/approval/login/reapplication and document scanning, password-reset email delivery, and remaining authentication scenarios. A Buyer refresh 401 or local logout UI alone does not establish database revocation. Google OAuth is unconfigured and Facebook has no Backend integration; both controls are disabled. SMTP delivery is unconfigured, and Supplier document-scanning and storage availability require live verification. Historical tables above describe earlier phase readiness where not superseded by these results.


## Phase 03 planning status

Frontend baseline `6a32ce6` and merged Backend `origin/develop` `c9f7057` were checked read-only. The merged source contains 77 controller operations and 26 migrations. The [business API roadmap](business-api-integration-roadmap.md) provides the endpoint matrix, counting definitions, dependencies, implementation boundaries and explicit contract-review limitations. No business integration is implemented in this planning phase; authentication and the Supplier-registration category lookup remain as implemented. Public catalogue and portal business content must remain honestly identified as mock-driven or unavailable.

Phase 04 connects public categories and the product list across home, navbar, category and catalogue pages. The catalogue supports search, exact category IDs, price filters, sort and pagination. Numeric product-detail routes use the anonymous public product and approved image endpoints with retry and image fallback; invalid and legacy IDs show not found. List cards show placeholders because summaries have no image references. Sponsored promotions and account cart/order features remain unavailable; simulated AI suggestions are labelled as demo content. The targeted four-endpoint source audit is recorded in the roadmap. The fully integrated count is 16 of 77, with 61 remaining. Automated verification passed 192 tests in 39 files and the production build passed with existing stylesheet budget warnings; manual browser acceptance remains deferred.

## Phase 05A: Admin user management

The guarded `/admin/users` page uses the three Admin user endpoints for email search, role and account-status filtering, paginated results, detail reads and confirmed activation/deactivation. It no longer reads buyers or suppliers from `PortalService` mock data. Optional deactivation reasons are limited to 500 characters. List and detail requests expose loading, empty, error and retry states; mutation outcomes show feedback. Requests use the existing bearer interceptor; mutations are not automatically retried. Session generation and request ordering fence delayed responses, and the backend remains authoritative for role and target eligibility. No Supplier management or document review was implemented.

The merged backend commit `c9f7057` was audited directly from Git because the backend working tree was on another branch with pre-existing generated changes. No backend files or database records were changed. The full frontend suite passed **194 tests in 40 files**; production build passed with 11 existing stylesheet budget warnings. Manual browser acceptance and live backend verification were not performed. The integrated count is **19 of 77**, with **58 remaining**.

## Phase 05B: Admin supplier management

The guarded `/admin/suppliers` page consumes the paginated list, unpaginated pending list, supplier detail and dedicated approve/reject POST operations. It supports prefix filters, approval and account status, pagination, detail, validated rejection reasons, confirmation and duplicate submission protection. It refreshes list and detail after success and fences late responses by request and session generation. Supplier mock data is no longer used by this page. Both documents must pass the backend's current verification and scanning checks for approval; no private document preview is implemented here. The compatibility approval-status PUT remains uncounted because no distinct UI uses it. Other simulated portal paths are outside this phase.

Automated verification: **198 tests passed across 41 files**, including the existing Admin user and authentication tests; production build passed with 11 existing stylesheet budget warnings. No live backend or manual browser acceptance was performed. **24 of 77** operations are integrated and **53 remain**.

## Phase 05C: private supplier document preview

The Admin supplier details view requests current NIC front or back through the authenticated document endpoint as a blob. It renders only nonempty JPEG or PNG blobs up to 5 MiB, never embeds bearer tokens in URLs, and uses temporary object URLs which are revoked on close, document or supplier change, session change and destruction. Pending requests are cancelled and fenced by supplier and session generation. No browser persistence or document-content logging is used. The UI does not infer scan status or approval eligibility from a preview; the server rechecks both documents on approval. Document metadata, history and individual review decisions are not exposed by this backend.

Automated synthetic-fixture verification passed **202 tests in 42 files**, including the existing Admin user, supplier and authentication tests. The production build passed with 11 existing stylesheet budget warnings. Live browser, CORS, document storage and scanning acceptance remain deferred; no scanner was activated or real document used. **25 of 77 operations are integrated and 52 remain**, including the unused compatibility approval-status PUT.

## Phase 05D: Admin category management

The guarded Admin category page consumes all six Admin category list, detail, create, update, deactivate and reactivate operations. It displays hierarchy and parent/child navigation, validates supported input and parent selection, sends the fetched row version for edits, confirms changes and refreshes after success. It no longer consumes CatalogService mock categories or offers unsupported deletion. Backend hierarchy, concurrency and authorization checks remain authoritative. Requests and mutation outcomes are fenced against stale sessions, and writes are not automatically retried.

PublicCategoriesService issues a fresh public request per call and was not changed. Existing mounted components, including the navbar, retain their loaded category snapshot until recreated or reloaded; Admin writes do not propagate instantly. The backend filters inactive or ineligible paths for public reads. Full frontend verification passed **208 tests across 43 files**; production build passed with 11 existing stylesheet budget warnings. No live backend or manual browser testing was performed. The API inventory now has **31 integrated and 46 remaining** of 77.

## Phase 05E: Admin product and image moderation

The Admin product page now uses the paginated pending-image queue, shows its product and supplier context, previews private image blobs and submits confirmed image decisions. It also suspends or reinstates products represented in that queue. Runtime CatalogService and PortalService product mocks and simulated product approval/publication actions were removed. Image rejections require a reason of at most 1000 characters; product suspension requires a nonblank reason. Mutations are guarded against duplicate submission, never automatically retried and refresh the queue after success. Request/session generation fences stale responses.

Preview requests use the authenticated interceptor with no token in a URL. Only nonempty JPEG/PNG blobs up to 5 MiB are rendered with temporary object URLs that are revoked on close, selection/session change or destruction. The UI does not infer publication or replace an existing public image. No general Admin product list/detail or approved/rejected image discovery exists in the merged backend; preview, image moderation and product moderation are partial integrations because only pending-queue context can be selected. The pending list itself is fully integrated. **32 of 77 operations are fully integrated, 45 remain including three partial**.

The full frontend suite passed **214 tests across 45 files** and the production build passed with 11 existing stylesheet budget warnings. Browser acceptance and live storage/scanning verification remain outstanding; no external services were activated and synthetic fixtures were used.

## Phase 05F: Admin profile and dashboard

The guarded `/admin/profile` page reads the current Admin profile and sends the only supported edit, phoneNumber, through the authenticated transport. It distinguishes a blank entry from explicit null removal, confirms changes, prevents duplicate submission and reloads after success. The backend remains authoritative for phone format and eligibility. The existing shared profile service and session infrastructure are unchanged; component requests are fenced to the session generation and returned Admin user ID.

The dashboard no longer reads mock users, suppliers, products, orders, revenue, sales charts or activity. It displays bounded, independently loaded counts for Buyer-role accounts, Supplier profiles, Pending Supplier applications and Pending Product Images; unavailable metrics are labelled. Counts come from separate requests and are not a single transactional snapshot. Other dashboard metrics remain unavailable. Admin notifications exist as an account-scoped inbox, not a dashboard summary; the notifications UI remains outside this phase.

The full frontend suite passed **218 tests across 47 files** and production build passed with 11 existing stylesheet budget warnings. **33 of 77 operations are fully integrated and 44 remain, including three partial moderation operations.** No live backend, manual browser acceptance or external service activation was performed.

## Phase 05G: final Admin acceptance

The integrated Admin users, suppliers, supplier document preview, categories, pending-image moderation, profile and dashboard paths were reviewed against the merged contracts. The user filter now clears a pending detail loading state when it invalidates the detail response. The focused user tests passed 3 tests; the complete suite passed **219 tests across 47 files**, and the production build passed with 11 existing stylesheet budget warnings. The API matrix was reconciled to **33 fully integrated, three partial and 41 other remaining**, out of 77. No additional operation was counted in this acceptance phase.

The three partial moderation operations depend on future Admin product and approved/rejected image discovery. Supplier document metadata and independent review-decision APIs, Admin category deletion and a dashboard summary API are absent; the supplier compatibility PUT has no separate UI consumer. Backend category branch moves do not check descendant depth. Already mounted public category consumers need recreation or reload to see changes, and dashboard counts are independent snapshots. Notifications are deferred to the shared inbox module. Other Admin routes outside the integrated paths can still contain simulated data and are not represented as completed by this acceptance.

Manual browser and live backend acceptance, including authorized role checks, cross-tab/account switching, storage/CORS, document and image scanning, and approval/moderation behavior against real configured services, remains outstanding. No backend source or database records were changed and no external services were activated.

### Phase 06A — Supplier profile and categories

Backend source was inspected read-only at origin/develop c9f7057. The supplier profile now reads its real profile and category assignments, allows only supported profile fields, and confirms writes. Profile PUT uses the ETag from GET and reloads after success; 412 requires reload. Category replacement shows active eligible subcategories and retains existing unavailable IDs unless explicitly removed, with server-side validation authoritative. Both writes prevent duplicate submission and are not retried automatically. Session-version and request-generation checks discard stale responses; no supplier data is persisted in browser storage. The account menu still uses the previously integrated profile GET and may show its old email until its account profile is reloaded. Collection-information PUT is deferred because there is no corresponding GET in the merged API. Identity document management, products, orders and dashboards remain outside this phase.

The full frontend test suite passed **221 tests across 48 files**; production build passed with 11 existing stylesheet budget warnings. Tests include actual profile UI consumption, request DTO/ETag, duplicate writes, a concurrency failure, category assignment and account-switch stale responses, alongside existing authorization and Admin regression tests. No manual browser or live backend testing was performed. Three operations were newly integrated, giving **36 fully integrated, three partial and 38 other remaining** of 77; the three partial Admin operations are unchanged.

### Phase 06B — Supplier product listing and creation

The supplier product list uses its authenticated owned-products endpoint for filtering, sorting and pagination; selecting a row reads only that product's private detail. The create page uses supported fields and specifications, reloads assigned and public categories before submission, confirms the draft and prevents duplicate submissions. No image upload or publication mutation is performed. The create response supplies the product ID and the destination reloads the actual status. Ambiguous failures stop resubmission and direct the user to check the list. Session-version and request-generation checks clear and discard data on account changes. Backend product reads and writes recheck active approved supplier identity and ownership. No product data is stored in browser storage.

The backend creation service checks the active electronics hierarchy but does not check the supplier's assigned categories; frontend intersection and pre-submit recheck reduce accidental selection but cannot enforce this policy against direct calls or concurrent changes. Backend enforcement is needed. The legacy mock edit route remains outside this integration. Collection-information PUT remains deferred without a corresponding GET, and the account menu may retain an old email until refreshed. No manual browser or live backend testing was performed.

Complete frontend tests: **227 passed across 49 files**, including list filtering/pagination, detail, exact creation DTO, assigned-category restriction, stale requests/session change, duplicate prevention, and validation/conflict handling, plus existing profile, Admin, authentication and public storefront regressions. Production build passed with 11 existing stylesheet budget warnings. Three newly integrated operations yield **39 fully integrated, three partial and 35 other remaining** of 77; the partial Admin moderation operations are unchanged.

### Phase 06C — Supplier product editing and publication

The product edit route now loads owned details and assigned eligible categories, edits the supported fields and complete specification set, confirms submission and sends the loaded stock as `expectedStockQuantity`. It rereads category assignment before saving and reloads authoritative product details after success. The product detail page confirms publish and unpublish, displays moderation and approved-image requirements, blocks publish for suspended products or absent approved images, and refreshes after a successful response. Deactivation is unpublication; product deletion is unavailable. Neither route manages images. Mutations are not retried automatically; conflicts and uncertain responses require a detail reload. Session-generation checks discard stale results and clear state after account changes.

Backend updates and publication do not enforce supplier category assignments, a gap also found in creation. The update UI's assigned-category intersection and recheck cannot enforce policy against direct clients or concurrent changes. The backend has no general version precondition for non-stock fields, so concurrent edits can overwrite them. The previous collection-information retrieval and account-menu refresh limitations remain. No manual browser or live backend testing was performed.

Full frontend suite: **233 tests passed across 50 files**, including form prepopulation, exact mutation DTO and stock precondition, specification validation, category recheck, publication and deactivation, approved-image and moderation restrictions, conflicts, duplicate submissions and account switches, plus existing regressions. Production build passed with 11 existing stylesheet budget warnings. Three operations were newly integrated: **42 fully integrated, three partial, 32 other remaining** of 77; the three partial Admin moderation operations are unchanged.

### Phase 06D — Supplier product image management

The supplier product-detail page displays image IDs, order, primary flags, moderation and rejection reasons from its existing authoritative detail response. There is no supplier private-image preview; the UI does not use Admin preview or expose storage paths. It offers one-file JPEG/PNG upload with a bounded temporary local preview, confirmation, real multipart transport and refresh after success. Object URLs and selected files are cleared on cancellation, replacement, session change and destruction. Delete and complete-list reorder use confirmation and refresh; the UI blocks deletion of the last approved image on a published product. Reorder does not set the primary flag. Duplicate mutations are blocked, and uncertain or conflicting outcomes require a product reload; the backend may direct the user to contact support for unresolved outcomes. The backend remains authoritative for ownership, account/session state, image verification, scanning, moderation and publication invariants.

Full frontend suite: **239 tests passed across 51 files**, including parent product-detail consumption, multipart file upload, supported format/size/count restrictions, moderation metadata, reorder, delete and last-approved protection, scanner/storage failure handling, duplicate prevention, preview cleanup and account switching. Production build passed with 11 existing stylesheet budget warnings. No live backend, storage/scanner activation or manual browser testing was performed. Three newly integrated operations give **45 fully integrated, three partial and 29 other remaining** of 77. Category-assignment enforcement, general product concurrency, product deletion, collection-information retrieval, account-menu refresh and three partial Admin moderation integrations remain as documented above.

### Phase 06E — Supplier dashboard

The supplier dashboard replaces mock product and order services with bounded reads of existing supplier product-list metadata: total, draft, published, suspended, in-stock and out-of-stock. Counts are independent snapshots and each can fail independently. Existing account-profile data supplies business name, owner and business official email; assigned category IDs and public category names use existing APIs. Loading, empty, error and retry states are shown. Revenue, earnings, sales, orders, growth, activity, reverse bidding and sponsored promotion metrics are explicitly unavailable. No order integration or simulated zero values were introduced.

After a successful profile PUT, the shared supplier account summary is invalidated and populated from the profile page's authoritative GET; an older in-flight account-profile response cannot overwrite it, and an unsuccessful reload leaves the summary unavailable. The business official email is labelled as business email and is not treated as an authentication email. Session versions and request generations prevent cross-account data from remaining visible. No profile information is persisted. This resolves the Phase 06A account-summary refresh limitation for successful reloads; a failed reload requires retry.

The full frontend suite passed **244 tests across 52 files**, including dashboard bounded queries, filters, metadata, error/empty states, session switching and account-summary refresh, along with existing supplier, Admin, authentication and public storefront regressions. Production build passed with 11 existing stylesheet budget warnings. No manual browser or live backend testing was performed. No operation was newly counted: **45 fully integrated, three partial, 29 other remaining** of 77. Category-assignment enforcement, general product concurrency, product deletion, supplier private-image preview, supplier primary-image selection, collection-information retrieval, the three partial Admin moderation operations and live storage/scanning verification remain limitations.

### Phase 06F — Supplier integration acceptance

The staged Supplier profile, category, product, image, dashboard and account-summary paths were reviewed against the merged backend. A confirmed defect allowed another profile save attempt using an old ETag after a missing precondition or other failure; all failed profile updates now require a fresh GET before another save, with explicit 412 and 428 messages. Tests cover the 428 and uncertain failure paths and empty category replacement. Account-summary refresh is resolved when the authoritative reload succeeds; on failure the summary remains unavailable until refreshed. No authentication identity is changed. Dashboard counts remain independent snapshots.

The full frontend suite was run after this correction: **246 tests passed across 52 files**. Production build then passed with 11 existing stylesheet budget warnings. The 77-operation matrix was reconciled to **45 fully integrated, three partial and 29 other remaining**, with 12 newly integrated operations during Phase 06. Supplier orders, collection-information UI, live storage and malware-scanning verification, and manual browser acceptance are deferred. The frontend is ready for commit and PR review subject to the documented limitations, not production release approval. Before release, the backend must enforce supplier category assignment for create, update and publication under concurrent changes and provide general product-update concurrency protection beyond expected stock. Product deletion/archive, Supplier private-image preview, primary-image selection, collection-information retrieval and dedicated dashboard summaries remain unavailable. Existing Admin gaps and three partial Admin moderation operations remain.

### Phase 07A — Buyer profile integration

A Buyer-guarded profile page, linked from the signed-in account navigation, displays authoritative profile information and the read-only authentication account email. It replaces full name, Buyer phone, address and district only; incomplete profiles can be completed. Required fields and length limits are checked locally, with final phone validation by the backend. Updates require confirmation, prevent duplicates and trigger an authoritative GET; failures require reload before another submission. The shared account summary is invalidated after an update or uncertain failure and refreshed from the current session's GET, without changing authentication identity. Session-version and request-generation checks discard stale responses. No Buyer profile information is persisted in browser storage.

The backend has no Buyer profile ETag or general version precondition, so concurrent edits may overwrite each other. No email change, password change, account deletion or address book was added. The complete suite passed **252 tests across 53 files**, followed by a successful production build with 11 existing stylesheet budget warnings. No live backend or manual browser acceptance was performed. GET was already integrated; PUT is the sole new operation, giving **46 fully integrated, three partial and 28 other remaining** of 77. Previously documented Supplier and Admin backend gaps remain.

### Phase 07B — Buyer cart integration

The Buyer-guarded cart page now displays the authenticated backend cart, including server-provided prices, totals, availability and stock; it can replace quantities and remove rows. Public product detail provides an authenticated add action. Cart mutations use product IDs, run one at a time, clear stale snapshots and reload authoritative state on both success and failure. There is no optimistic success, mutation retry, automatic removal of unavailable rows or invented checkout total. The cart route is no longer hidden by the Buyer layout; checkout and orders remain gated. Session identity and generation checks isolate accounts, and no authenticated cart data is persisted in browser storage.

The legacy mock CartService still exists for unintegrated legacy UI and gated checkout but does not feed or synchronize with the authenticated cart. Guest cart behavior and comprehensive storefront synchronization are deferred to Phase 07C; no old local cart is merged. The backend has no cart ETag/idempotency key; serializable server transactions do not make separate client requests a single snapshot. Existing Buyer profile concurrency and Supplier/Admin release limitations remain. No live backend or manual browser acceptance was performed.

The complete frontend suite passed **259 tests across 56 files**, followed by a successful production build with 11 existing stylesheet budget warnings. Four newly connected operations give **50 fully integrated, three partial and 24 other remaining** of 77.

### Phase 07C — Storefront and cart synchronization

Home latest products, catalogue/search/category product cards and public product detail now share the authenticated cart action. The cart page and desktop/mobile navigation use the same in-memory cart store; the badge only shows server-confirmed current counts. Mutations are serialized and followed by a fresh cart read. Guest add actions open the existing Buyer authentication interface and require another click after sign-in; there is no automatic replay or guest-cart import. Non-Buyer sessions cannot mutate the cart. The backend has no guest cart or merge contract.

Authentication changes invalidate private cart state and stale responses are fenced by session generation. Cart updates in other tabs are not broadcast or polled: use the cart page's refresh control for a fresh snapshot. Checkout and orders remain gated; the legacy mock cart remains isolated to deferred legacy components and gated checkout and is not authoritative. Existing Buyer profile concurrency, missing cart ETag/idempotency, Supplier category-assignment and product concurrency requirements, and three partial Admin moderation integrations remain unchanged.

The complete frontend suite passed **264 tests across 57 files**, followed by a successful production build with 11 existing stylesheet budget warnings. Tests cover storefront product IDs, guest sign-in and no replay, role restrictions, desktop/mobile badge updates and prior cart/session regressions. No live backend or manual browser testing was performed. No new operation was counted: **50 fully integrated, three partial and 24 other remaining** of 77.

### Phase 07D — Buyer profile and cart acceptance

Buyer profile, account-summary synchronization, authoritative cart retrieval and mutations, storefront cart actions and desktop/mobile counts were reviewed. A confirmed account-switch race allowed an add or previously confirmed profile write to start before the new Buyer's state was loaded; mutations now explicitly require the current session's loaded state. The full frontend suite passed **266 tests across 57 files**, followed by a successful production build with 11 existing stylesheet budget warnings. Cart reconciliation must succeed before another mutation; checkout, orders and payments remain gated or deferred.

Guests must authenticate and explicitly add products afterward. There is no anonymous backend cart, guest merge or automatic replay. Cart changes in other tabs are not automatically synchronized; manual refresh is available. Buyer profile updates have no ETag/version precondition and cart mutations have no ETag/idempotency key. Legacy cart dependencies remain only in deferred components. Supplier category-assignment enforcement and general product-update concurrency protection remain high-priority backend release requirements; previously documented Admin and Supplier gaps remain. No live backend or manual browser acceptance was performed. This is frontend implementation acceptance for commit and PR review, not production release approval.

The 77-operation matrix was reconciled to **50 integrated, three partial and 24 other remaining**; five operations were newly integrated during Phase 07.

A staged-diff pattern check found no credential-like matches or sensitive/generated file-path matches; email-pattern matches used example domains. Pattern and filename checks cannot prove the absence of secrets, private data or generated content and do not replace review.

### Phase 08A — Checkout and order placement

After fetching both origins, frontend origin/develop remained f11825b and backend origin/develop remained c9f7057. Buyer commit ebff211 remains on the requested branch; backend working branch and 25 generated modifications were preserved. The checkout route now uses the existing Buyer cart and profile APIs, requires a current nonempty available cart and explicit confirmation, and calls the merged checkout operation with a UUID idempotency key. It displays the backend-returned order IDs, totals, methods and Unpaid status and refreshes the cart after a confirmed result. No payment confirmation or reference submission is performed. Cart prices are estimates until the backend rechecks them; order grouping and totals are server-authoritative.

For uncertain outcomes, the frontend does not retry. It blocks further checkout with a browser-wide lock and non-identifying pending marker until the issue is resolved outside the UI. The backend lacks a checkout-key lookup; an order-ID detail endpoint cannot identify a lost response. The marker contains no account, order, cart or payment details but persists across reloads in the same browser. It cannot coordinate other devices or survive storage clearing, and there is no self-service unlock. Browser lock/storage availability is required. Supplier collection data may be absent and is not fabricated. Full order history, pickup and payments remain gated or deferred.

The complete suite passed **273 tests across 59 files**, followed by a successful production build with 11 existing stylesheet budget warnings. Tests used mocked HTTP responses and synthetic orders; no real order, payment, live backend or manual browser test was performed. One operation was newly integrated: **51 fully integrated, three partial and 23 other remaining** of 77. Existing Supplier and Admin release requirements remain.

### Phase 08B — Buyer order history and details

The Buyer-guarded history page reads paginated owned-order summaries with order ID, payment-state, payment-method and payment-status filters; it does not fan out to details. The detail page reads a single owned order and displays its persisted product-name, quantity and price snapshots, Supplier, payment state and fulfillment timestamps. Collection address is not present in the detail contract. Checkout success links each returned Supplier order to its detail and provides a history link. No cancellation, payment-reference or pickup mutation is exposed. Session-version and request-generation checks isolate account switches and stale responses; order data is not persisted in browser storage.

Order history does not expose the checkout key and cannot authoritatively resolve an uncertain checkout. The pending marker is preserved and no heuristic matching is used. **Backend checkout-outcome lookup by idempotency key is a high-priority release requirement.** Existing category-assignment, product concurrency, Buyer profile concurrency, cart ETag/idempotency and three partial Admin moderation limitations remain. Live backend, real orders/payments and manual browser acceptance were not performed.

The complete frontend suite passed **279 tests across 60 files**, followed by a successful production build with 11 existing stylesheet budget warnings. Two operations were newly integrated, giving **53 fully integrated, three partial and 21 other remaining** of 77.

### Phase 08C — Supplier order summaries and preparation

The Supplier order page reads authorized summaries with supported filters and pagination, displays payment and fulfillment separately, and confirms the supported Received-to-Preparing action. It reloads the list after success and requires reload after failures or conflicts. It does not use the Buyer order-detail endpoint, fabricate Buyer identities or historical lines, or expose pickup/payment actions. The dashboard reads only page-size-one totalCount and does not infer revenue. The Supplier portal now projects its guarded routed pages; unfinished inventory, payment and promotion routes remain explicitly unavailable rather than displaying mock behavior. The unavailable Supplier order-detail route explains the backend limitation.

Session generation and current-account snapshots prevent old Supplier responses from populating a new session. Backend authorization, ownership and payment-record consistency remain authoritative. The complete frontend suite passed **284 tests across 61 files**, followed by a successful production build with 11 existing stylesheet budget warnings. No real orders, payments, live backend or manual browser testing was performed. Two newly integrated operations give **55 fully integrated, three partial and 19 other remaining** of 77. Checkout-outcome lookup, Supplier category assignment, product/Buyer concurrency, cart ETag/idempotency and partial Admin moderation limitations remain.

### Phase 08D — Collection and pickup

Buyer order detail displays authoritative pickup status, eligibility, payment information and collection location/instructions when returned. Supplier order summaries offer confirmed ready and collection transitions with backend-authoritative payment and location checks; no automatic mutation retries occur, and failures require an order reload. Pay-on-collection may be marked ready while unpaid, but collection confirmation requires Paid. Online-payment orders require Paid before readiness. Preparing remains separate.

The merged backend has no pickup-code lifecycle or verification, nor a Supplier order-detail/Buyer-identity endpoint. Supplier confirmation is connected but recorded **partial** because the handover cannot be independently verified through these contracts. No code is generated, logged or stored. Supplier collection-information replacement remains unintegrated because no GET allows review of existing values. No real collections, orders, payments, live backend or manual browser tests were performed.

The complete frontend suite passed **289 tests across 62 files**, followed by a successful production build with 11 existing stylesheet budget warnings. Accounting is **57 fully integrated, four partial and 16 other remaining** of 77; the three partial Admin moderation operations are preserved. Checkout-outcome lookup and the previously documented Supplier, Buyer and cart concurrency requirements remain.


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

## Phase 11A — targeted reconciliation (incomplete)

Frontend commit `26f986732bce74524d9744840e151962d172f417` equals local `origin/develop`; merged backend audited at `c9f70572949a533c79aedcdc0d52dfb12a3ec1c6`. Backend working HEAD was `389b337009815e55a1240c8a8942402956aa89bd` with the 25 pre-existing generated-file changes. No backend working-tree changes were made. Remote references were inspected locally without fetching. Both Phase 09 and Phase 10 are in frontend develop.

The independent controller-attribute comparison found 77 unique normalized method/route pairs, exactly matching the existing 77 inventory headings. It did not independently complete a contract, authorization, UI, route-guard and test trace for every operation, so the historical 61/8/8 integration totals remain historical evidence, not a fully revalidated result. Under the requested taxonomy the default-disabled Supplier collection confirmation belongs in implemented-but-gated; if all other historical classifications hold, the provisional accounting is 61 full, 7 partial, 9 other (79.2% full), but this is not an independently certified coverage result.

`GET /api/admin/orders` is a previously documented remaining operation absent from the preliminary list. The role-guarded Admin order component uses `OrderService` and `MOCK_ORDERS`; its local status update is not a backend operation. The actual merged Admin order endpoint is read-only. Replace the mock list with a typed, paged backend read and remove or clearly disable unsupported local status changes in a later phase. The Supplier collection confirmation token defaults to false, with no non-test override found; its test checks both the hidden control and direct handler invocation. Buyer payment reference also defaults to disabled. The merged assistant registers the unconfigured provider and the frontend assistant API only exposes creation and history. Do not enable any gate in this audit.

Prior acceptance records (351 tests in 74 files; production build with 11 existing stylesheet budget warnings) are historical and were not rerun. Previously recorded checkout outcome lookup, payment idempotency and outcome reconciliation, payment-reference concurrency and Supplier verification context, secure collector verification, category assignment, product/profile/cart/review concurrency, review discovery, Admin product/image discovery, Supplier order and collection-information retrieval, notification tests, storage/scanner and live service acceptance requirements remain in force.

## Phase 11A.1 — Admin route and orders source trace

**Confirmed frontend routing defect:** `src/app/features/admin/admin-shell.ts` declares only `PortalLayoutComponent` and renders a self-closing `<app-portal-layout />`; it imports no `RouterOutlet` and projects no `<router-outlet>`. `src/app/shared/layouts/portal-layout/portal-layout.html` renders `<ng-content />`, not a router outlet. The guarded child routes in `src/app/features/admin/admin.routes.ts` therefore lack an outlet in which to activate their components. This affects Admin management, categories, product moderation, profile editing and dashboard routes; individual component tests do not prove routed reachability. `GET /api/admin/profile` has a separate actual consumer, `AccountProfileService`, injected into the shell. Admin notifications is a separate guarded top-level route, with its own projected inbox, and is not under the defective shell. Supplier shell explicitly projects a router outlet. Restore an outlet in the Admin shell and add a routed integration regression test in a later implementation phase; assess the backend safety gates separately before exposing any dormant controls. This finding invalidates the prior 61/7/9 provisional reachability accounting; a replacement total requires tracing the affected operations and alternate consumers.

Merged backend `Ecommerce.API/Controllers/Admin/AdminOrdersController.cs`, action `List`, exposes `GET /api/admin/orders` under Admin authorization with no-store responses. Its `AdminOrderListQuery` uses DataAnnotations and `IValidatableObject`: optional nonempty GUID `OrderId` and `BuyerUserId`, positive `SupplierId`, valid `OrderPaymentState`, `PaymentMethod` and `PaymentStatus` enum values, `Page` >= 1 (default 1), and `PageSize` 1–100 (default 25). `AdminOrderReadService` applies those filters, uses no-tracking reads, orders by order ID and returns total count plus the requested page. The `AdminOrderListResponse` contains `items`, `page`, `pageSize`, `totalCount`; each `AdminOrderSummary` has `orderId`, `buyerUserId`, `supplierId`, `total`, `currency`, `orderPaymentState`, `paymentMethod`, and nullable `paymentStatus`. It does not include Buyer/Supplier names, line items, order date, or fulfillment state. Declared responses are 200, validation 400, 401, 403 and 503; do not treat that metadata as a complete list of runtime errors. Admin authorization is required; the query is global to Admin rather than scoped to one Buyer or Supplier. Active account and session validation still apply.

The frontend `src/app/features/admin/pages/orders/orders.ts` and `orders.html` bind to `src/app/core/services/order.service.ts`, which initializes from `MOCK_ORDERS`; the status selector only changes its in-memory signal. No Admin order API transport or relevant Admin order component/API regression test was found by source search (the navigation-history test uses a dummy route). The mock page is currently also unreachable because of the shell defect. A useful paged read-only listing of the returned fields can be implemented without a backend change after restoring routing; names, line items, creation time, fulfillment state, corresponding filters, and actual status changes require additional authoritative backend contracts or a redesigned UI. Never label the local status selector as a persisted mutation.

The 351 frontend tests across 74 files and the build with 11 stylesheet warnings are historical; none were run for this audit. No backend source, generated file, or database was modified.

## Phase 11A.2 — Admin routing correction

The Admin shell now projects a `RouterOutlet` into the existing portal layout. The previous self-closing layout provided no child outlet. The real routed regression covers the guarded pages and supplier detail/document controls; notifications retains its separate guarded layout. Default `/admin` redirects to login, whose successful default is the dashboard. The Admin orders page is explicitly unavailable; mock records and local-only status mutations are no longer exposed. See [the 20-operation reassessment](business-api-integration-roadmap.md#phase-11a2--admin-route-correction) for consumers, gates and test evidence. Route reachability does not establish end-to-end API integration. Conditional accounting is 61 full / 7 partial / 9 other, pending the comprehensive 77-operation audit. Supplier collection confirmation remains gated. Full suite: 358 tests in 75 files; production build passed with 11 stylesheet budget warnings.

## Phase 11A.3 — Bounded evidence audit

[Operation-level evidence](api-openapi-inventory.md#phase-11a3--authentication-evidence) completes 11 authentication, six profile and nine category operations, each individually audit-complete for source review. Of this batch, 17 are fully integrated, seven partial, and two not integrated (Google challenge/sign-in have no frontend transports or working consumers). Seven formerly full mutation operations are partial because profile/category confirmation state is not synchronously bound to the session generation at dispatch; same-role account changes can send stale confirmed actions with a new actor's token. The precise source locations and recommended corrections are in the inventory. No app code was changed and no live mutation was performed.

Conditional overall accounting is **54 full / 14 partial / 9 other**; the remaining 51 operations await independent audit. Buyer profile has no concurrency precondition, category descendant depth and Supplier product-assignment enforcement remain Backend requirements, and existing release requirements and gates remain in force. Authentication origin/cookie behavior, SMTP, storage and scanning require live acceptance. The prior 358 tests and production build with 11 budget warnings are historical evidence, not rerun in this phase.

## Phase 11A.3.1 — Session mutation isolation correction

The seven profile/category mutations downgraded in Phase 11A.3 now bind loaded data and confirmations to the existing session generation and check it immediately before dispatch. Same-session refresh preserves drafts; old mutation responses cannot update the new session or trigger reconciliation. Supplier ETags, Admin category rowVersions and hierarchy checks remain intact. [Operation-level correction and regression evidence](api-openapi-inventory.md#phase-11a31--session-mutation-isolation-correction) supersedes the prior partial classifications. Synthetic pre-fix tests reproduced the dispatches; focused tests passed 54/54, the full frontend suite passed 369/369 across 75 files, and the production build passed with 11 existing stylesheet budget warnings. No live mutations or manual browser tests were performed.

The audited batch is **24 full / 0 partial / 2 other**. Conditional provisional overall accounting is **61 full / 7 partial / 9 other**, with 26/77 audited and 51 still pending. Frontend session isolation does not resolve Buyer profile concurrency, Supplier category replacement concurrency, hierarchy depth or Backend Supplier assignment enforcement. Earlier release requirements and gates remain in effect.

## Phase 11A.4 — Bounded products and Admin management audit

The [26-operation evidence record](api-openapi-inventory.md#phase-11a4--public-product-catalogue-evidence) covers public products, Supplier products/images, Admin moderation, users and Suppliers. Each row is complete for source audit; no live mutations, private file retrieval, tests or build were performed in this phase. Cumulative coverage is **52/77**, with 25 operations pending.

This batch is **11 full / 14 partial / 1 compatibility**. Ten previously full mutations are partial because a same-role account change before asynchronous cleanup can leave stale confirmed data available for dispatch; Supplier identity-document retrieval is partial because protected preview and selected input are not synchronously bound to session authority. These are source-level findings, not newly reproduced behavior. Existing response fencing and temporary blob URL cleanup do not establish pre-dispatch isolation or immediate clearing before effects run. Admin moderation remains limited to pending-queue discovery. Conditional provisional overall accounting is **50 full / 18 partial / 9 other** pending the other 25 audits. The inventory records affected source paths, evidence and recommended corrections. Existing Backend concurrency, Supplier category enforcement, category hierarchy, storage/scanning and live acceptance requirements remain; earlier safety gates and corrections were preserved.

## Phase 11A.4.1 — Product, image and Admin session isolation

The seven Supplier mutation races were reproduced with mocked pre-fix tests. Supplier product/image and Admin user/Supplier/moderation mutations now bind loaded state and confirmation to session generation and check authority before dispatch; asynchronous category rechecks are fenced. Private image/document previews receive their parent data authority and guard retrieval and visible URLs. Same-session refresh retains drafts, and old responses cannot initiate reconciliation. Object URL cleanup runs on session effects, close, replacement and destroy; DOM removal occurs on Angular render rather than synchronously at the instant of session change. See the [14-operation reassessment](api-openapi-inventory.md#phase-11a41--product-image-and-admin-session-isolation-correction).

Focused tests: **84 passed in 10 files**. Full frontend suite: **389 passed in 75 files**, with jsdom canvas messages. Production build passed with **11 existing stylesheet budget warnings**. No live private data, mutations or manual browser tests were used. Phase 11A.4 is **22 full / 3 partial / 1 other**, cumulative audited accounting **46 full / 3 partial / 3 other**, and overall provisional accounting **61 full / 7 partial / 9 other**. Audit progress remains 52/77; 25 operations are pending. Existing Backend concurrency, category enforcement, hierarchy, discovery and other release requirements remain.

## Phase 11A.5 — Cart, checkout, orders, pickup and payments audit

The [16-operation source evidence](api-openapi-inventory.md#phase-11a5--shopping-cart-evidence) covers cart, checkout, Buyer/Supplier/Admin orders, pickup, payment and Supplier collection information. The batch is **11 full / 0 partial / 5 other**; cumulative independent evidence is **57 full / 3 partial / 8 other**, or **68/77**, with nine pending. Provisional overall accounting remains **61 full / 7 partial / 9 other** pending the remaining audit.

Cart writes are session-bound and reconciled, but lack client version/idempotency and cross-device synchronization. Checkout's browser lock and non-identifying pending marker fail closed for uncertain outcomes; a read-only authoritative checkout-key lookup is still absent. Supplier order state uses a version-bound snapshot; no same-role pre-dispatch bypass was confirmed in source, but dedicated before-effect confirmation coverage is missing. Same-session refresh can unnecessarily reset state or conservatively retain a checkout marker. Pickup collection confirmation and Buyer reference submission remain disabled by default; Supplier payment confirmation, Admin order read and Supplier collection-information editing remain unintegrated. Secure handover, authorized payment-verification context, payment idempotency/outcome lookup and reference concurrency remain Backend release requirements. No live payments, orders, collections, tests or builds were performed; the prior 389-test/build result is historical. All earlier release requirements and safety gates remain.

## Phase 11A.6 — Final bounded evidence audit

The [nine-operation evidence](api-openapi-inventory.md#phase-11a6--product-review-evidence) covers reviews, notifications and Assistant. All **77 unique merged operations** now have source-audit entries; the separately identified 24 reverse-bidding operations remain unmerged. Final classification is **59 full / 9 partial / 9 other**, with the [complete non-full list and module totals](api-openapi-inventory.md#phase-11a6--final-independent-accounting-and-checklist). This is not live end-to-end or production-release verification.

Two historical full classifications changed: public review retrieval and Buyer review creation are partial because Backend numeric `long` review IDs cannot always be represented exactly by frontend JavaScript numbers. Review editing/deletion also lack owned-review discovery and version/outcome reconciliation; the current-view uncertainty block is not durable across navigation, reload or tabs. Notifications preserve decimal-string IDs and opaque recipient/filter-bound cursors, although notification-specific Backend test coverage was not found. Assistant creation/history remain partial without rediscovery and usable replies; message submission is blocked because no frontend composer/transport exists and merged startup registers the unconfigured provider. No provider was enabled.

The previous 389-test pass and production build with 11 budget warnings are historical; no tests, builds or live requests were performed in this documentation-only phase. Existing transaction-state refresh and conservative checkout-marker limitations, the missing before-effect Supplier order-confirmation test, production gates and all earlier Backend release requirements remain. Reverse-bidding merge compatibility remains unverified.


## Phase 11B ? Frontend continuity and Admin order summaries

This section supersedes the Phase 11A.6 classification and continuity findings while preserving the historical audit evidence. The routed Admin orders page now consumes the existing Admin-only GET /api/admin/orders. It accepts optional nonempty GUID orderId and buyerUserId, positive Int32 supplierId, valid orderPaymentState, paymentMethod and paymentStatus, page >= 1 (default 1), and pageSize 1?100 (default 25). The response is {items,page,pageSize,totalCount}; each item has orderId, buyerUserId, supplierId, total, currency, orderPaymentState, paymentMethod and nullable paymentStatus. Declared responses include 200, 400, 401, 403 and 503. The read-only consumer validates identifiers, provides filters, pagination, loading, empty, retry and error states, and fences snapshots and responses by Admin session. Names, order dates, line items, fulfillment details, order-detail retrieval and status changes are unavailable; no per-order discovery is performed.

Same-session refresh no longer resets the cart, checkout coordinator, checkout review, Buyer order list/detail, Supplier orders, or Buyer review state. Session identity and generation still invalidate state on logout, account change or a new session; checkout profile/review and Supplier confirmations check the current generation before dispatch. Supplier preparation and readiness tests cover pre-effect account changes, logout, same-account new session and legitimate refresh; existing tests cover stale responses and cross-account reconciliation. The checkout marker and exclusive Web Lock remain fail-closed; no empty cart or order history is treated as proof of checkout outcome. Browser storage can be cleared or unavailable, and the marker does not reconcile across devices.

Current classification: **60 full / 9 partial / 8 other = 77**, with Admin order retrieval moving from other to full; this is an existing Backend operation, not a new endpoint. The 24 unmerged reverse-bidding operations remain separate. Public review retrieval and Buyer review creation remain partial: JSON numeric Int64 review IDs cannot be made lossless by a TypeScript type change. Recommend a Backend decimal-string identifier contract, plus owned-review discovery and authoritative version/outcome reconciliation. Buyer payment reference, Supplier payment confirmation, Supplier collection confirmation and AI message submission remain gated or unavailable. Admin moderation discovery, Supplier collection-information editing and all previously recorded Backend concurrency, ownership, hierarchy, storage/scanning, provider and release requirements remain open.

Focused mocked regression suite: **95 tests in 11 files passed**. Complete frontend suite: **403 tests in 76 files passed**, with jsdom canvas-not-implemented messages. Production build passed with **11 stylesheet budget warnings**. No live orders, payments, collections, external services or manual browser tests were used. These results do not establish live deployment readiness.


## Phase 11C ? Final development acceptance

The completed 77-operation source audit and its historical entries remain intact. This section supersedes earlier classification tables and any historical statements that Admin orders are unavailable or that Supplier confirmations lack session-generation binding. Source review and mocked tests establish frontend development evidence, not deployed end-to-end behavior or production release approval.

| Module | Full | Partial | Other | Total |
|---|---:|---:|---:|---:|
| Authentication | 9 | 0 | 2 | 11 |
| Profiles | 6 | 0 | 0 | 6 |
| Categories | 9 | 0 | 0 | 9 |
| Products and images | 13 | 3 | 0 | 16 |
| Admin users and Suppliers | 9 | 0 | 1 | 10 |
| Cart | 4 | 0 | 0 | 4 |
| Checkout, orders and pickup | 8 | 0 | 1 | 9 |
| Payments | 0 | 0 | 2 | 2 |
| Supplier collection information | 0 | 0 | 1 | 1 |
| Reviews | 0 | 4 | 0 | 4 |
| Notifications | 2 | 0 | 0 | 2 |
| AI Assistant | 0 | 2 | 1 | 3 |
| **Total** | **60** | **9** | **8** | **77** |

The 17 non-full operations are:

| Operation | Classification |
|---|---|
| GET /api/admin/products/{productId}/images/{imageId} | Partial: pending-queue discovery only. |
| PUT /api/admin/products/{productId}/images/{imageId}/moderation-status | Partial: pending-queue discovery only. |
| PUT /api/admin/products/{productId}/moderation-status | Partial: no general Admin discovery. |
| GET /api/products/{productId}/reviews | Partial: numeric Int64 ID precision. |
| POST /api/orders/{orderId}/review | Partial: numeric Int64 ID precision and reconciliation. |
| PUT /api/reviews/{reviewId} | Partial: precision, owned-review discovery, outcome and version. |
| DELETE /api/reviews/{reviewId} | Partial: precision, owned-review discovery and outcome. |
| POST /api/assistant/conversations | Partial: uncertain creation and no discovery/message flow. |
| GET /api/assistant/conversations/{conversationId} | Partial: no rediscovery or active message flow. |
| POST /api/auth/google/challenge | Not integrated; configuration also needed. |
| POST /api/auth/google/sign-in | Not integrated; configuration also needed. |
| PUT /api/admin/suppliers/{supplierId}/approval-status | Compatibility route; equivalent approve and reject workflows are integrated. |
| PUT /api/supplier/collection-information | Not integrated; safe existing-value retrieval missing. |
| PUT /api/orders/{orderId}/payment/submission | Implemented but gated. |
| POST /api/supplier/orders/{orderId}/payment/confirm | Not integrated. |
| PUT /api/supplier/orders/{orderId}/pickup/confirm | Implemented but gated. |
| POST /api/assistant/conversations/{conversationId}/messages | Blocked; no composer/transport, provider unconfigured. |

The Admin shell projects its guarded child outlet, and its read-only orders page uses GET /api/admin/orders with audited filters, paging and returned summary fields. Session-bound drafts, confirmations and previews reject stale dispatches; stale replies are fenced. Routine same-session refresh preserves relevant cart, checkout, Buyer/Supplier orders and review state. Private previews validate parent/session authority, use temporary object URLs and revoke them on cleanup; DOM removal happens on the next Angular render, not synchronously. The checkout UUID idempotency key, exclusive Web Lock and non-identifying pending marker remain; storage clearing, cross-device and direct-client limitations remain. Payment reference, Supplier payment confirmation, collection confirmation and AI message submission remain gated or unavailable. Numeric JSON Int64 review IDs cannot be recovered by converting a parsed number to a string; all four review operations remain partial.

Phase 11C freshly reran the complete mocked frontend suite: **403 tests in 76 files passed**, with jsdom canvas-not-implemented messages. The subsequent production build passed with **11 stylesheet budget warnings**. The staged added-line pattern scan found no matching credential/private-key/certificate literals, and the staged-path scan found no generated or environment-file paths; pattern checks cannot prove absence of all secrets or real private data. No live requests, real documents or manual browser testing were performed.

Reverse-bidding remains separate: the initial branch has 10 operations and its descendant has 24 including those 10; none exactly overlaps the 77 normalized merged routes. Authentication, password policy, order model and migration snapshot require merge review; runtime and merge compatibility are unverified. No merged sponsored-promotion API was found. See the roadmap Phase 11C handoff for outstanding Backend and deployment requirements.

## Checkout recovery and bidding settings — current implementation work
The Buyer checkout coordinator stores only a UUID key and payment-method choice in its pending marker. A user-initiated, session-fenced lookup under the existing Web Lock calls GET /api/checkout/outcome; only a validated committed result clears an unchanged marker. Unresolved, malformed or legacy markers remain blocked. The Backend worktree implements the Buyer-scoped read; no absence is treated as proof of failure. Live acceptance and concurrent in-flight SQL coverage remain pending.

The guarded /bidding page reads GET /api/buyer/bidding/settings, with loading, retry and session-generation fencing. Other bidding workflows are not connected; numeric Int64 identifier contracts require lossless handling. Supplier /inventory now uses the API-backed Supplier product list. Admin reports, review moderation and sponsored promotions show unavailable instead of simulated business data until supported contracts and approved requirements exist.

On the isolated worktree the frontend suite passed 410 tests in 78 files and production build passed with stylesheet budget warnings. These are synthetic tests; provider, transaction and live workflow gates remain unchanged.

## Buyer bidding V2 discovery
Buyer request list and detail use `GET /api/buyer/bidding/requests/v2` and `GET /api/buyer/bidding/requests/v2/{id}`. These preserve the existing legacy routes and expose request, settings-version and item Int64 identifiers as decimal strings. The Buyer page validates those IDs before use, uses the existing authenticated transport and rejects stale session responses. Synthetic unit and SQL tests cover an Int64 maximum string and Buyer isolation. This is read-only discovery; mutations, Supplier offers and awards remain unavailable in the UI.
