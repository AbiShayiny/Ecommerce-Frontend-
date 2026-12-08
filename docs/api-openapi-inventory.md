# Live OpenAPI operation inventory

Phase 03 source-count and frontend-mapping update: merged Backend `c9f7057` has 77 controller HTTP attributes and 26 migrations. See the [endpoint matrix and module counts](business-api-integration-roadmap.md). Access/frontend annotations below are historical and may not reflect current integration. Phase 04 connects the four public category, product-list, detail and image operations in the scoped storefront and records their targeted source audit in the roadmap. Other operations require module-by-module revalidation against merged source.

Phase 01 used this 77-operation inventory for initial integration planning. It is not an exhaustive review of all contracts: inspect business rules and conditional validation module by module before implementing the corresponding integration.

Generated from the running backend Swagger on 2026-12-07 (67 paths, 77 operations), cross-referenced with the checked-in backend acceptance review at 9ef24ec. Validator rule excerpts below omit enclosing When/Unless conditions, dependent rules, constants and custom logic; consult the linked validator for the complete rule. Swagger schemas describe shape, not all FluentValidation or service rules: consult backend validators and controller/service before implementing an operation. Declared response statuses are OpenAPI metadata, not an exhaustive guarantee of middleware failures. Protected operations require a current JWT and server session; public entries need no bearer token. Login, refresh, logout and Google cookie flows require the backend origin/CSRF/HTTPS contract, and explicitly credentialed requests where cookies are used. All business operations remain unintegrated; the public category endpoint has a standalone probe.

## GET /api/admin/categories

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: array of CategoryResponse.
- Source review notes: No input → `200 IReadOnlyList<CategoryResponse>`.

## POST /api/admin/categories

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: CreateCategoryRequest { code: string (nullable); name: string (nullable); description: string (nullable); parentId: integer (nullable); parentCategoryId: integer (nullable) } | text/json: CreateCategoryRequest { code: string (nullable); name: string (nullable); description: string (nullable); parentId: integer (nullable); parentCategoryId: integer (nullable) } | application/*+json: CreateCategoryRequest { code: string (nullable); name: string (nullable); description: string (nullable); parentId: integer (nullable); parentCategoryId: integer (nullable) }.
- Declared response statuses and DTOs: 200: CategoryResponse.
- Source review notes: `CreateCategoryRequest` → `201 CategoryResponse`; category validation and hierarchy constraints.
- Source validator for CreateCategoryRequest (backend `Ecommerce.API/Application/Validators/Category/CreateCategoryRequestValidator.cs`): `RuleFor(request => request.Name).NotEmpty().MaximumLength(200);` `RuleFor(request => request.Code) .MaximumLength(64) .Matches(@"\A[a-z0-9]+(?:-[a-z0-9]+)*\z") .When(request => !string.IsNullOrWhiteSpace(request.Code));` `RuleFor(request => request.ParentId).GreaterThan(0).When(request => request.ParentId.HasValue);` `RuleFor(request => request.Description).MaximumLength(2000);`

## GET /api/admin/categories/{id}

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: CategoryResponse.
- Source review notes: Category ID → `200 CategoryResponse`, 404 if missing.

## PUT /api/admin/categories/{id}

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required).
- Request content and fields: application/json: UpdateCategoryRequest { name: string (nullable); description: string (nullable); parentId: integer (nullable); parentCategoryId: integer (nullable); isActive: boolean (required); rowVersion: string (required) (nullable) } | text/json: UpdateCategoryRequest { name: string (nullable); description: string (nullable); parentId: integer (nullable); parentCategoryId: integer (nullable); isActive: boolean (required); rowVersion: string (required) (nullable) } | application/*+json: UpdateCategoryRequest { name: string (nullable); description: string (nullable); parentId: integer (nullable); parentCategoryId: integer (nullable); isActive: boolean (required); rowVersion: string (required) (nullable) }.
- Declared response statuses and DTOs: 200: CategoryResponse.
- Source review notes: `UpdateCategoryRequest` → `200 CategoryResponse`; category hierarchy and eligibility constraints.
- Source validator for UpdateCategoryRequest (backend `Ecommerce.API/Application/Validators/Category/UpdateCategoryRequestValidator.cs`): `RuleFor(request => request.Name).NotEmpty().MaximumLength(200);` `RuleFor(request => request.ParentId).GreaterThan(0).When(request => request.ParentId.HasValue);` `RuleFor(request => request.RowVersion).Must(version => version is { Length: 8 }) .WithMessage("A valid category row version is required.");` `RuleFor(request => request.Description).MaximumLength(2000);`

## PATCH /api/admin/categories/{id}/deactivate

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: CategoryResponse.
- Source review notes: Category ID → `200 CategoryResponse`; prevents use by new public Products.

## PATCH /api/admin/categories/{id}/reactivate

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: CategoryResponse.
- Source review notes: Category ID → `200 CategoryResponse`; root/subcategory rules apply.

## GET /api/admin/orders

- Access: Admin; frontend: OrderService, mock/unintegrated.
- Parameters: OrderId (query, string); BuyerUserId (query, string); SupplierId (query, integer); OrderPaymentState (query, OrderPaymentState); PaymentMethod (query, PaymentMethod); PaymentStatus (query, PaymentStatus); Page (query, integer); PageSize (query, integer).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminOrderListResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 503: empty/unspecified.
- Source review notes: `AdminOrderListQuery` → `200 AdminOrderListResponse`; read-only order administration.

## GET /api/admin/products/images/pending

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: Page (query, integer); PageSize (query, integer).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminPendingProductImagesResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `AdminPendingProductImagesQuery` → `200 AdminPendingProductImagesResponse`; bounded pending-image listing.

## PUT /api/admin/products/{productId}/images/{imageId}/moderation-status

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required); imageId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminProductImageModerationResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Strict JSON `AdminProductImageModerationRequest`, 8 KiB limit → `200 AdminProductImageModerationResponse`; current product/image association and moderation transition checked.
- Source validator for AdminProductImageModerationRequest (backend `Ecommerce.API/Application/Validators/Admin/AdminProductImageModerationRequestValidator.cs`): `RuleFor(request => request.ModerationStatus) .Must(status => string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase) || string.Equals(status, "Rejected", StringComparison.OrdinalIgnoreCase)) .WithMessage("Moderation status must be Approved or Rejected.");` `RuleFor(request => request.RejectionReason) .Must(reason => !string.IsNullOrWhiteSpace(reason)) .WithMessage("A non-empty rejection reason is required.") .Must(reason => reason is null || reason.Trim().Length <= MaximumRejectionReasonLength) .WithMessage($"Rejection reason must not exceed {MaximumRejectionReasonLength} characters."));` `RuleFor(request => request.RejectionReason) .Must(string.IsNullOrWhiteSpace) .WithMessage("A rejection reason is valid only for a rejection decision."));`

## GET /api/admin/products/{productId}/images/{imageId}

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required); imageId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: empty/unspecified; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Product/image IDs → `200 image/jpeg` or `image/png`; private preview, verified database-owned key, no filename input.

## PUT /api/admin/products/{productId}/moderation-status

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: application/json: ProductModerationRequest { moderationStatus: string (nullable); reason: string (nullable) } | text/json: ProductModerationRequest { moderationStatus: string (nullable); reason: string (nullable) } | application/*+json: ProductModerationRequest { moderationStatus: string (nullable); reason: string (nullable) }.
- Declared response statuses and DTOs: 200: ProductModerationResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails.
- Source review notes: `ProductModerationRequest` → `200 ProductModerationResponse`; reason and moderation-state constraints apply.
- Source validator for ProductModerationRequest (backend `Ecommerce.API/Application/Validators/Product/ProductModerationRequestValidator.cs`): `RuleFor(request => request.ModerationStatus) .Must(status => IsSuspension(status) || string.Equals(status, nameof(ProductModerationStatus.Active), StringComparison.OrdinalIgnoreCase)) .WithMessage("Moderation status must be Active or Suspended.");` `RuleFor(request => request.Reason) .NotEmpty() .When(request => IsSuspension(request.ModerationStatus));`

## GET /api/admin/profile

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminProfileResponse; 401: ProblemDetails; 403: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: No input → `200 AdminProfileResponse`; current Admin only.

## PUT /api/admin/profile

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: UpdateAdminProfileRequest { phoneNumber: string (required) (nullable) }.
- Declared response statuses and DTOs: 200: AdminProfileResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 409: ProblemDetails; 415: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `UpdateAdminProfileRequest` JSON → `200 AdminProfileResponse`; current Admin only, concurrency checked.
- Source validator for UpdateAdminProfileRequest (backend `Ecommerce.API/Application/Validators/Admin/UpdateAdminProfileRequestValidator.cs`): `RuleFor(request => request.PhoneNumber) .Must(phoneNumber => phoneNumber is null || !string.IsNullOrWhiteSpace(phoneNumber)) .WithMessage("PhoneNumber must be null or a non-empty phone number.");` `RuleFor(request => request.PhoneNumber) .Must(phoneNumber => phoneNumber is null || phoneNumber.Length <= MaximumPhoneLength) .WithMessage($"PhoneNumber must not exceed {MaximumPhoneLength} characters.");` `RuleFor(request => request.PhoneNumber) .Must(phoneNumber => phoneNumber is null || new PhoneAttribute().IsValid(phoneNumber)) .WithMessage("PhoneNumber must be a valid phone number.");`

## GET /api/admin/suppliers

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: Page (query, integer); PageSize (query, integer); BusinessName (query, string); AccountEmail (query, string); ApprovalStatus (query, SupplierApprovalStatus); IsActive (query, boolean).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminSupplierListResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails.
- Source review notes: `AdminSupplierListQuery` → `200 AdminSupplierListResponse`; bounded filtering/paging.
- Source validator for AdminSupplierListQuery (backend `Ecommerce.API/Application/Validators/Supplier/AdminSupplierListQueryValidator.cs`): `RuleFor(query => query.Page).GreaterThan(0);` `RuleFor(query => query.PageSize).InclusiveBetween(1, MaximumPageSize);` `RuleFor(query => query.BusinessName) .Must(value => value is null || value.Trim().Length <= MaximumSearchLength) .WithMessage($"Business name search must not exceed {MaximumSearchLength} characters.");` `RuleFor(query => query.AccountEmail) .Must(value => value is null || value.Trim().Length <= MaximumSearchLength) .WithMessage($"Account email search must not exceed {MaximumSearchLength} characters.");` `RuleFor(query => query.ApprovalStatus) .Must(value => value is null || Enum.IsDefined(value.Value)) .WithMessage("Approval status must be Pending, Approved, or Rejected.");` `RuleFor(query => query) .Must(HasValidPaginationOffset) .WithName(nameof(AdminSupplierListQuery.Page)) .WithMessage("The requested page offset exceeds the supported range.");`

## GET /api/admin/suppliers/{id}

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminSupplierDetailsResponse; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails.
- Source review notes: Supplier ID → `200 AdminSupplierDetailsResponse`; review metadata only, not raw document bytes.

## GET /api/admin/suppliers/{id}/documents/{documentType}

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required); documentType (path, string, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: string; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 503: ProblemDetails.
- Source review notes: NIC document type → `200 image/jpeg` or `image/png`; only scan-passed verified document; each read must be audited before bytes are returned.

## GET /api/admin/suppliers/pending

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: array of SupplierManagementResponse.
- Source review notes: No input → `200 IReadOnlyList<SupplierManagementResponse>`.

## POST /api/admin/suppliers/{id}/approve

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierManagementResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails.
- Source review notes: Supplier ID → `200 SupplierManagementResponse`; valid current approval transition only.

## POST /api/admin/suppliers/{id}/reject

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: id (path, integer, required).
- Request content and fields: application/json: RejectSupplierRequest { rejectionReason: string (nullable) } | text/json: RejectSupplierRequest { rejectionReason: string (nullable) } | application/*+json: RejectSupplierRequest { rejectionReason: string (nullable) }.
- Declared response statuses and DTOs: 200: SupplierManagementResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails.
- Source review notes: `RejectSupplierRequest` → `200 SupplierManagementResponse`; rejection reason and transition validation.
- Source validator for RejectSupplierRequest (backend `Ecommerce.API/Application/Validators/Supplier/RejectSupplierRequestValidator.cs`): `RuleFor(request => request.RejectionReason) .Cascade(CascadeMode.Stop) .Must(reason => !string.IsNullOrWhiteSpace(reason)) .WithMessage("A rejection reason is required.") .MaximumLength(SupplierEntity.MaximumRejectionReasonLength);`

## PUT /api/admin/suppliers/{supplierId}/approval-status

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: supplierId (path, integer, required).
- Request content and fields: application/json: SupplierApprovalRequest { approvalStatus: string (nullable); rejectionReason: string (nullable) } | text/json: SupplierApprovalRequest { approvalStatus: string (nullable); rejectionReason: string (nullable) } | application/*+json: SupplierApprovalRequest { approvalStatus: string (nullable); rejectionReason: string (nullable) }.
- Declared response statuses and DTOs: 200: SupplierApprovalResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails.
- Source review notes: `SupplierApprovalRequest` → `200 SupplierApprovalResponse`; approved state transitions audited and concurrency checked.
- Source validator for SupplierApprovalRequest (backend `Ecommerce.API/Application/Validators/Supplier/SupplierApprovalRequestValidator.cs`): `RuleFor(request => request.ApprovalStatus) .Must(status => string.Equals(status, nameof(SupplierApprovalStatus.Approved), StringComparison.OrdinalIgnoreCase) || string.Equals(status, nameof(SupplierApprovalStatus.Rejected), StringComparison.OrdinalIgnoreCase)) .WithMessage("Approval status must be Approved or Rejected.");` `RuleFor(request => request.RejectionReason) .NotEmpty() .MaximumLength(1000));` `RuleFor(request => request.RejectionReason) .Must(string.IsNullOrWhiteSpace) .WithMessage("A rejection reason is valid only for a rejection decision."));`

## GET /api/admin/users

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: Search (query, string); Role (query, string); IsActive (query, boolean); Page (query, integer); PageSize (query, integer).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminUserListResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails.
- Source review notes: `AdminUserListQuery` → `200 AdminUserListResponse`; bounded user listing.

## GET /api/admin/users/{userId}

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: userId (path, string, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AdminUserResponse; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails.
- Source review notes: User ID → `200 AdminUserResponse`; restricted projection, 404 if missing.

## PUT /api/admin/users/{userId}/account-status

- Access: Admin; frontend: PortalService, mock/unintegrated.
- Parameters: userId (path, string, required).
- Request content and fields: application/json: AdminAccountStatusRequest { isActive: boolean (required); reason: string (nullable) } | text/json: AdminAccountStatusRequest { isActive: boolean (required); reason: string (nullable) } | application/*+json: AdminAccountStatusRequest { isActive: boolean (required); reason: string (nullable) }.
- Declared response statuses and DTOs: 200: AdminAccountStatusResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 503: ProblemDetails.
- Source review notes: `AdminAccountStatusRequest` → `200 AdminAccountStatusResponse`; protected target classes only, deactivation increments token version and revokes sessions, audited.

## POST /api/assistant/conversations

- Access: Buyer; frontend: AiAssistantService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: unspecified.
- Declared response statuses and DTOs: 201: empty/unspecified; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 415: ProblemDetails; 429: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Exactly `{}` JSON → `201` conversation metadata; Buyer ID comes from authenticated identity.

## GET /api/assistant/conversations/{conversationId}

- Access: Buyer; frontend: AiAssistantService, mock/unintegrated.
- Parameters: conversationId (path, string, required); PageSize (query, integer); BeforeSequence (query, integer).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: AssistantConversationHistoryResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `pageSize` and exclusive `beforeSequence` query → `200 AssistantConversationHistoryResponse`; owned conversation only, bounded persisted history, no provider call.

## POST /api/assistant/conversations/{conversationId}/messages

- Access: Buyer; frontend: AiAssistantService, mock/unintegrated.
- Parameters: conversationId (path, string, required).
- Request content and fields: application/json: unspecified.
- Declared response statuses and DTOs: 201: AssistantMessageSubmissionResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 413: ProblemDetails; 415: ProblemDetails; 429: ProblemDetails; 500: ProblemDetails; 502: ProblemDetails; 503: ProblemDetails; 504: ProblemDetails.
- Source review notes: Strict one-field JSON message, 16 KiB body cap → `201 AssistantMessageSubmissionResponse`; owned conversation, rate limited, atomic pair persistence.

## POST /api/auth/password-reset

- Access: Public; frontend reset form implemented; live email delivery unverified.
- Parameters: none declared.
- Request content and fields: application/json: PasswordResetRequest { email: string (nullable) } | text/json: PasswordResetRequest { email: string (nullable) } | application/*+json: PasswordResetRequest { email: string (nullable) }.
- Declared response statuses and DTOs: 200: PasswordResetResponse; 400: ValidationProblemDetails; 429: ProblemDetails.
- Source review notes: `PasswordResetRequest` → generic `200 PasswordResetResponse`; does not disclose whether an account exists. Email is queued only when SMTP is enabled.
- Source validator for PasswordResetRequest (backend `Ecommerce.API/Application/Validators/Auth/PasswordResetRequestValidator.cs`): `RuleFor(request => request.Email) .Cascade(CascadeMode.Stop) .NotEmpty() .WithMessage("Email is required.") .MaximumLength(MaximumEmailLength) .WithMessage($"Email must not exceed {MaximumEmailLength} characters.") .EmailAddress() .WithMessage("Email must be a valid email address.") .Must(IsSingleAddress) .WithMessage("Email must be a valid email address.");`

- Phase 02D5: Frontend uses anonymous JSON transport; no automatic retry or authenticated session is created.

## POST /api/auth/password-reset/confirm

- Access: Public; frontend reset form implemented; live email delivery unverified.
- Parameters: none declared.
- Request content and fields: application/json: PasswordResetConfirmRequest { email: string (nullable); token: string (nullable); newPassword: string (nullable); confirmPassword: string (nullable) } | text/json: PasswordResetConfirmRequest { email: string (nullable); token: string (nullable); newPassword: string (nullable); confirmPassword: string (nullable) } | application/*+json: PasswordResetConfirmRequest { email: string (nullable); token: string (nullable); newPassword: string (nullable); confirmPassword: string (nullable) }.
- Declared response statuses and DTOs: 200: PasswordResetConfirmResponse; 400: ValidationProblemDetails; 429: ProblemDetails; 500: ProblemDetails.
- Source review notes: `PasswordResetConfirmRequest` → `200 PasswordResetConfirmResponse`; reset token is one-use, short-lived, and successful reset invalidates prior sessions.
- Source validator for PasswordResetConfirmRequest (backend `Ecommerce.API/Application/Validators/Auth/PasswordResetConfirmRequestValidator.cs`): `RuleFor(request => request.Email) .Cascade(CascadeMode.Stop) .NotEmpty() .WithMessage("Email is required.") .MaximumLength(MaximumEmailLength) .WithMessage($"Email must not exceed {MaximumEmailLength} characters.") .EmailAddress() .WithMessage("Email must be a valid email address.") .Must(IsSingleAddress) .WithMessage("Email must be a valid email address.");` `RuleFor(request => request.Token) .Cascade(CascadeMode.Stop) .NotEmpty() .WithMessage("Reset token is required.") .MaximumLength(MaximumTokenLength) .WithMessage("Reset token is too long.");` `RuleFor(request => request.NewPassword) .Cascade(CascadeMode.Stop) .NotEmpty() .WithMessage("New password is required.") .MinimumLength(PasswordPolicy.MinimumLength) .MaximumLength(MaximumPasswordLength) .WithMessage($"New password must not exceed {MaximumPasswordLength} characters.");` `RuleFor(request => request.ConfirmPassword) .Cascade(CascadeMode.Stop) .NotEmpty() .WithMessage("Password confirmation is required.") .Equal(request => request.NewPassword) .WithMessage("Password confirmation must match the new password.");`

- Phase 02D5: Frontend uses anonymous JSON transport; no automatic retry or authenticated session is created.

## POST /api/auth/login

- Access: Public; real frontend session flow implemented; live browser authentication pending.
- Parameters: none declared.
- Request content and fields: application/json: LoginRequest { email: string (nullable); password: string (nullable) } | text/json: LoginRequest { email: string (nullable); password: string (nullable) } | application/*+json: LoginRequest { email: string (nullable); password: string (nullable) }.
- Declared response statuses and DTOs: 200: LoginResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 429: ProblemDetails; 500: ProblemDetails.
- Source review notes: `LoginRequest` plus HTTPS, configured Origin, and `X-CSRF-Protection: 1` → `200 LoginResponse` and secure refresh cookie for eligible Admin, Supplier or password-bearing Buyer (PR #39).

## POST /api/auth/refresh

- Access: Public; real frontend session flow implemented; live browser authentication pending.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: LoginResponse; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 429: ProblemDetails; 500: ProblemDetails.
- Source review notes: Secure refresh cookie plus HTTPS, configured Origin, and CSRF header → `200 LoginResponse`; rotates the single-use refresh token.

## POST /api/auth/logout

- Access: Public; real frontend session flow implemented; live browser authentication pending.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 204: empty/unspecified; 400: ProblemDetails; 403: ProblemDetails; 429: ProblemDetails; 500: ProblemDetails.
- Source review notes: Refresh cookie plus HTTPS, configured Origin, and CSRF header → `204`; revokes the associated session when valid and clears the cookie.

## POST /api/auth/register/buyer

- Access: Public; frontend registration form implemented; live verification pending.
- Parameters: none declared.
- Request content and fields: application/json: RegisterBuyerRequest { fullName: string (required), maxLength 200; email: string (required), maxLength 256; mobileNumber: string (required), maxLength 32; password: string (required), maxLength 128; confirmPassword: string (required); address: string (required), maxLength 500; district: string (required), maxLength 100 } | text/json: RegisterBuyerRequest { fullName: string (required), maxLength 200; email: string (required), maxLength 256; mobileNumber: string (required), maxLength 32; password: string (required), maxLength 128; confirmPassword: string (required); address: string (required), maxLength 500; district: string (required), maxLength 100 } | application/*+json: RegisterBuyerRequest { fullName: string (required), maxLength 200; email: string (required), maxLength 256; mobileNumber: string (required), maxLength 32; password: string (required), maxLength 128; confirmPassword: string (required); address: string (required), maxLength 500; district: string (required), maxLength 100 }.
- Declared response statuses and DTOs: 201: RegistrationResponse; 400: ValidationProblemDetails; 409: ProblemDetails; 500: ProblemDetails.
- Source review notes: `RegisterBuyerRequest` → `201 RegistrationResponse`; server assigns Buyer identity and profile.

- Phase 02D4: Frontend Buyer registration is implemented and submits JSON without creating a session; live account creation is unverified.

## POST /api/auth/google/sign-in

- Access: Public; frontend unavailable until Google authentication is configured.
- Parameters: none declared.
- Request content and fields: application/json: GoogleLoginRequest { credential: string (nullable) } | text/json: GoogleLoginRequest { credential: string (nullable) } | application/*+json: GoogleLoginRequest { credential: string (nullable) }.
- Declared response statuses and DTOs: 200: LoginResponse; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 429: ProblemDetails; 500: ProblemDetails.
- Source review notes: `GoogleLoginRequest` and browser challenge binding → `200 LoginResponse` and secure refresh cookie; Google token validation is external-auth infrastructure, not an AI call.

## POST /api/auth/google/challenge

- Access: Public; frontend unavailable until Google authentication is configured.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: GoogleChallengeResponse; 400: ProblemDetails; 403: ProblemDetails; 429: ProblemDetails; 500: empty/unspecified.
- Source review notes: No body; HTTPS and configured Google Origin → `200 GoogleChallengeResponse` and browser-bound challenge cookie.

## GET /api/buyer/profile

- Access: Buyer; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: BuyerProfileResponse; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: No input → `200 BuyerProfileResponse`; current user's profile only.

## PUT /api/buyer/profile

- Access: Buyer; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: UpdateBuyerProfileRequest { fullName: string (required), maxLength 200; phone: string (required), maxLength 32; address: string (required), maxLength 500; district: string (required), maxLength 100 }.
- Declared response statuses and DTOs: 200: BuyerProfileResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 415: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `UpdateBuyerProfileRequest` JSON → `200 BuyerProfileResponse`; current user's profile only.

## GET /api/cart

- Access: Buyer; frontend: CartService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: CartViewResponse; 401: ProblemDetails; 403: ProblemDetails; 409: ProblemDetails.
- Source review notes: No input → `200 CartViewResponse`; current user's cart and current product availability.

## POST /api/cart/items

- Access: Buyer; frontend: CartService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: AddCartItemRequest { productId: integer; quantity: integer } | text/json: AddCartItemRequest { productId: integer; quantity: integer } | application/*+json: AddCartItemRequest { productId: integer; quantity: integer }.
- Declared response statuses and DTOs: 200: CartItemResponse; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails.
- Source review notes: `AddCartItemRequest` → `200 CartItemResponse`; published, active, approved Supplier product and available stock required.
- Source validator for AddCartItemRequest (backend `Ecommerce.API/Application/Validators/Cart/AddCartItemRequestValidator.cs`): `RuleFor(request => request.ProductId).GreaterThan(0);` `RuleFor(request => request.Quantity).GreaterThan(0);`

## PUT /api/cart/items/{productId}

- Access: Buyer; frontend: CartService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: application/json: UpdateCartItemRequest { quantity: integer } | text/json: UpdateCartItemRequest { quantity: integer } | application/*+json: UpdateCartItemRequest { quantity: integer }.
- Declared response statuses and DTOs: 200: CartItemResponse; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails.
- Source review notes: Product ID and `UpdateCartItemRequest` → `200 CartItemResponse`; operates only on current user's cart.

## DELETE /api/cart/items/{productId}

- Access: Buyer; frontend: CartService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 204: empty/unspecified; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails.
- Source review notes: Product ID → `204`; deletes only current user's cart row.

## GET /api/categories

- Access: Public; frontend: CatalogService, mock/unintegrated, standalone probe available.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: array of CategoryResponse.
- Source review notes: No input → `200 IReadOnlyList<CategoryResponse>`; only publicly eligible categories.

## POST /api/checkout

- Access: Buyer; frontend: CartService, mock/unintegrated.
- Parameters: Idempotency-Key (header, string).
- Request content and fields: application/json: CheckoutRequest { paymentMethod: PaymentMethod } | text/json: CheckoutRequest { paymentMethod: PaymentMethod } | application/*+json: CheckoutRequest { paymentMethod: PaymentMethod }.
- Declared response statuses and DTOs: 200: CheckoutResponse.
- Source review notes: `CheckoutRequest` and one non-empty UUID `Idempotency-Key` → `200 CheckoutResponse`; serializable checkout groups by Supplier, locks products, consumes stock and cart atomically.
- Source validator for CheckoutRequest (backend `Ecommerce.API/Application/Validators/Cart/CheckoutRequestValidator.cs`): `RuleFor(request => request.PaymentMethod).IsInEnum();`

## GET /api/notifications

- Access: Buyer, Supplier, Admin; frontend: PortalService, mock/unintegrated.
- Parameters: PageSize (query, integer); Read (query, string, required); Cursor (query, string).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: NotificationListResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `NotificationListQuery` → `200 NotificationListResponse`; only caller's notifications.

## PUT /api/notifications/{notificationId}/read

- Access: Buyer, Supplier, Admin; frontend: PortalService, mock/unintegrated.
- Parameters: notificationId (path, string, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 204: empty/unspecified; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Notification ID → `204`; only caller's notification can be changed.

## PUT /api/orders/{orderId}/payment/submission

- Access: Buyer; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: application/json: SubmitPaymentReferenceRequest { transactionReference: string (nullable) } | text/json: SubmitPaymentReferenceRequest { transactionReference: string (nullable) } | application/*+json: SubmitPaymentReferenceRequest { transactionReference: string (nullable) }.
- Declared response statuses and DTOs: 200: PaymentResponse.
- Source review notes: `SubmitPaymentReferenceRequest` → `200 PaymentResponse`; current buyer's eligible order only.
- Source validator for SubmitPaymentReferenceRequest (backend `Ecommerce.API/Application/Validators/Payment/SubmitPaymentReferenceRequestValidator.cs`): `RuleFor(request => request.TransactionReference) .NotEmpty();`

## POST /api/supplier/orders/{orderId}/payment/confirm

- Access: Supplier; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: application/json: ConfirmPaymentRequest { fundsReceived: boolean; receivedAmount: number (nullable) } | text/json: ConfirmPaymentRequest { fundsReceived: boolean; receivedAmount: number (nullable) } | application/*+json: ConfirmPaymentRequest { fundsReceived: boolean; receivedAmount: number (nullable) }.
- Declared response statuses and DTOs: 200: PaymentResponse.
- Source review notes: `ConfirmPaymentRequest` → `200 PaymentResponse`; owned order, approved Supplier, exact amount, and pending payment required.

## POST /api/orders/{orderId}/review

- Access: Buyer; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: application/json: CreateReviewRequest { productId: integer; rating: integer; comment: string (nullable) } | text/json: CreateReviewRequest { productId: integer; rating: integer; comment: string (nullable) } | application/*+json: CreateReviewRequest { productId: integer; rating: integer; comment: string (nullable) }.
- Declared response statuses and DTOs: 201: ProductReviewResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `CreateReviewRequest` → `201 ProductReviewResponse`; order must contain the product, be paid and collected, and have no prior review for that order/product.
- Source validator for CreateReviewRequest (backend `Ecommerce.API/Application/Validators/Review/CreateReviewRequestValidator.cs`): `RuleFor(request => request.ProductId).GreaterThan(0);` `RuleFor(request => request.Rating).InclusiveBetween(ReviewEntity.MinimumRating, ReviewEntity.MaximumRating);` `RuleFor(request => request.Comment).MaximumLength(ReviewEntity.MaximumCommentLength);`

## GET /api/orders

- Access: Buyer; frontend: OrderService, mock/unintegrated.
- Parameters: Page (query, integer); PageSize (query, integer); OrderId (query, string); OrderPaymentState (query, OrderPaymentState); PaymentMethod (query, PaymentMethod); PaymentStatus (query, PaymentStatus).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: BuyerOrderHistoryResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `BuyerOrderHistoryQuery` → `200 BuyerOrderHistoryResponse`; current user's orders only.

## GET /api/orders/{orderId}

- Access: Buyer; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: OrderDetailsResponse; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails.
- Source review notes: Order ID → `200 OrderDetailsResponse`; foreign and missing orders are not disclosed.

## GET /api/orders/{orderId}/pickup

- Access: Buyer; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: PickupDetailsResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Order ID → `200 PickupDetailsResponse`; current buyer's order only, with checkout-time collection snapshot.

## GET /api/products/{productId}/reviews

- Access: Public; frontend: CatalogService, mock/unintegrated.
- Parameters: productId (path, integer, required); Page (query, integer); PageSize (query, integer).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: ProductReviewsResponse; 400: ValidationProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `ProductReviewsQuery` → `200 ProductReviewsResponse`; paged, reviewer identity is presented as Anonymous, product must be public.
- Source validator for ProductReviewsQuery (backend `Ecommerce.API/Application/Validators/Review/ProductReviewsQueryValidator.cs`): `RuleFor(query => query.Page).GreaterThanOrEqualTo(1);` `RuleFor(query => query.PageSize).InclusiveBetween(1, 100);`

## GET /api/products/{productId}

- Access: Public; frontend: CatalogService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: ProductDetailResponse; 400: ProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Product ID → `200 ProductDetailResponse`; returns only a publicly eligible product, otherwise 404.

## GET /api/products/{productId}/images/{imageId}

- Access: Public; frontend: CatalogService, mock/unintegrated.
- Parameters: productId (path, integer, required); imageId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: empty/unspecified; 400: ProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Product/image IDs → `200 image/jpeg` or `image/png`; image must be approved and belong to the currently visible product.

## GET /api/products

- Access: Public; frontend: CatalogService, mock/unintegrated.
- Parameters: Page (query, integer); PageSize (query, integer); CategoryId (query, integer); MinPrice (query, number); MaxPrice (query, number); Search (query, string); Sort (query, string).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: ProductPageResponse; 400: ValidationProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `ProductListQuery` → `200 ProductPageResponse`; bounded paging, validated sort/search/category/price filters, published and eligible products only.
- Source validator for ProductListQuery (backend `Ecommerce.API/Application/Validators/Product/ProductListQueryValidator.cs`): `RuleFor(query => query.Page).GreaterThanOrEqualTo(1);` `RuleFor(query => query.PageSize).InclusiveBetween(1, 100);` `RuleFor(query => query.CategoryId).GreaterThan(0);` `RuleFor(query => query.MinPrice).Must(IsPriceBound) .WithMessage("Minimum price must be nonnegative and exactly representable as decimal(18,2).");` `RuleFor(query => query.MaxPrice).Must(IsPriceBound) .WithMessage("Maximum price must be nonnegative and exactly representable as decimal(18,2).");` `RuleFor(query => query.MinPrice) .LessThanOrEqualTo(query => query.MaxPrice) .When(query => query.MinPrice.HasValue && query.MaxPrice.HasValue);` `RuleFor(query => query.Search).MaximumLength(100);` `RuleFor(query => query.Sort) .Must(sort => AllowedSorts.Contains(sort)) .WithMessage("Sort must be newest, priceAsc, priceDesc, or nameAsc.");`

## PUT /api/reviews/{reviewId}

- Access: Buyer; frontend: CatalogService, mock/unintegrated.
- Parameters: reviewId (path, integer, required).
- Request content and fields: application/json: UpdateReviewRequest { rating: integer; comment: string (nullable) } | text/json: UpdateReviewRequest { rating: integer; comment: string (nullable) } | application/*+json: UpdateReviewRequest { rating: integer; comment: string (nullable) }.
- Declared response statuses and DTOs: 200: ProductReviewResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `UpdateReviewRequest` → `200 ProductReviewResponse`; current review owner only and purchase eligibility is rechecked.
- Source validator for UpdateReviewRequest (backend `Ecommerce.API/Application/Validators/Review/UpdateReviewRequestValidator.cs`): `RuleFor(request => request.Rating).InclusiveBetween(ReviewEntity.MinimumRating, ReviewEntity.MaximumRating);` `RuleFor(request => request.Comment).MaximumLength(ReviewEntity.MaximumCommentLength);`

## DELETE /api/reviews/{reviewId}

- Access: Buyer; frontend: CatalogService, mock/unintegrated.
- Parameters: reviewId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 204: empty/unspecified; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Review ID → `204`; current review owner only.

## POST /api/supplier/login

- Access: Public; real frontend session flow implemented; live browser authentication pending.
- Parameters: none declared.
- Request content and fields: application/json: LoginRequest { email: string (nullable); password: string (nullable) } | text/json: LoginRequest { email: string (nullable); password: string (nullable) } | application/*+json: LoginRequest { email: string (nullable); password: string (nullable) }.
- Declared response statuses and DTOs: 200: LoginResponse; 400: ProblemDetails; 401: ProblemDetails; 403: SupplierLoginRejectionResponse; 429: ProblemDetails; 500: ProblemDetails.
- Source review notes: `LoginRequest` plus HTTPS, configured Origin and `X-CSRF-Protection: 1` → `200 LoginResponse` and secure refresh cookie for eligible approved Suppliers (PR #38).

## GET /api/supplier/categories

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierCategoryResponse.
- Source review notes: No input → `200 SupplierCategoryResponse`; caller's current category selection.

## PUT /api/supplier/categories

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: ReplaceSupplierCategoriesRequest { categoryIds: array of integer (required) (nullable) } | text/json: ReplaceSupplierCategoriesRequest { categoryIds: array of integer (required) (nullable) } | application/*+json: ReplaceSupplierCategoriesRequest { categoryIds: array of integer (required) (nullable) }.
- Declared response statuses and DTOs: 200: empty/unspecified.
- Source review notes: `ReplaceSupplierCategoriesRequest` → `200`; replaces selection only with eligible categories.
- Source validator for ReplaceSupplierCategoriesRequest (backend `Ecommerce.API/Application/Validators/Supplier/ReplaceSupplierCategoriesRequestValidator.cs`): `RuleFor(request => request.CategoryIds).NotNull();`

## PUT /api/supplier/collection-information

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: SupplierCollectionInformationRequest { collectionAddress: string (nullable); collectionDistrict: string (nullable); collectionInstructions: string (nullable); confirmsActualCollectionLocation: boolean (nullable) } | text/json: SupplierCollectionInformationRequest { collectionAddress: string (nullable); collectionDistrict: string (nullable); collectionInstructions: string (nullable); confirmsActualCollectionLocation: boolean (nullable) } | application/*+json: SupplierCollectionInformationRequest { collectionAddress: string (nullable); collectionDistrict: string (nullable); collectionInstructions: string (nullable); confirmsActualCollectionLocation: boolean (nullable) }.
- Declared response statuses and DTOs: 200: SupplierCollectionInformationResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `SupplierCollectionInformationRequest` → `200 SupplierCollectionInformationResponse`; current Supplier only; collection details are explicitly attested.
- Source validator for SupplierCollectionInformationRequest (backend `Ecommerce.API/Application/Validators/Supplier/SupplierCollectionInformationRequestValidator.cs`): `RuleFor(request => request.CollectionAddress).NotEmpty().MaximumLength(500) .OverridePropertyName("collectionAddress");` `RuleFor(request => request.CollectionDistrict).NotEmpty().MaximumLength(100) .OverridePropertyName("collectionDistrict");` `RuleFor(request => request.CollectionInstructions).MaximumLength(1000) .OverridePropertyName("collectionInstructions");` `RuleFor(request => request.ConfirmsActualCollectionLocation).Equal(true) .WithMessage("Confirm that these details describe the actual collection location.") .OverridePropertyName("confirmsActualCollectionLocation");`

## PUT /api/supplier/orders/{orderId}/progress

- Access: Supplier; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: application/json: OrderProgressRequest { progress: string (required) } | text/json: OrderProgressRequest { progress: string (required) } | application/*+json: OrderProgressRequest { progress: string (required) }.
- Declared response statuses and DTOs: 200: OrderProgressResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Optional `OrderProgressRequest` → `200 OrderProgressResponse`; Supplier-owned order and valid progress transition only.

## GET /api/supplier/orders

- Access: Supplier; frontend: OrderService, mock/unintegrated.
- Parameters: Page (query, integer); PageSize (query, integer); OrderId (query, string); OrderPaymentState (query, OrderPaymentState); PaymentMethod (query, PaymentMethod); PaymentStatus (query, PaymentStatus).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierOrderListResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Paged order-history query → `200 SupplierOrderListResponse`; caller's Supplier orders only.

## PUT /api/supplier/orders/{orderId}/pickup/ready

- Access: Supplier; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: PickupTransitionResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Empty body → `200 PickupTransitionResponse`; owned order, collection location, and required payment state.

## PUT /api/supplier/orders/{orderId}/pickup/confirm

- Access: Supplier; frontend: OrderService, mock/unintegrated.
- Parameters: orderId (path, string, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: PickupTransitionResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Empty body → `200 PickupTransitionResponse`; owned order must be ready and paid.

## POST /api/supplier/products/{productId}/images

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 201: SupplierProductImageResponse; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 413: ProblemDetails; 415: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: One multipart image; 6 MiB request limit and content validation/scanning → `201 SupplierProductImageResponse`; owned product only.

## DELETE /api/supplier/products/{productId}/images/{imageId}

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required); imageId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 204: empty/unspecified; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Product/image IDs → `204`; owned association and primary-image rules apply.

## PUT /api/supplier/products/{productId}/images/order

- Access: Supplier; frontend: OrderService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: application/json: ReorderProductImagesRequest { imageIds: array of integer (required) (nullable) }.
- Declared response statuses and DTOs: 200: array of SupplierProductImageResponse; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 415: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `ReorderProductImagesRequest` JSON, 4 KiB limit → `200 IReadOnlyList<SupplierProductImageResponse>`; exact owned image set/order required.
- Source validator for ReorderProductImagesRequest (backend `Ecommerce.API/Application/Validators/Product/ReorderProductImagesRequestValidator.cs`): `RuleFor(request => request.ImageIds) .Cascade(CascadeMode.Stop) .NotNull() .Must(ids => ids!.Count <= 5) .WithMessage("Submit no more than five image IDs.") .Must(ids => ids!.Distinct().Count() == ids!.Count) .WithMessage("Image IDs must be unique.");`

## GET /api/supplier/products

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: Page (query, integer); PageSize (query, integer); Search (query, string); CategoryId (query, integer); MinPrice (query, number); MaxPrice (query, number); Sort (query, string); Status (query, ProductStatus); ModerationStatus (query, ProductModerationStatus); Availability (query, string); InStock (query, boolean); CreatedFrom (query, string); CreatedTo (query, string).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierProductPageResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `SupplierProductListQuery` → `200 SupplierProductPageResponse`; caller's products only.
- Source validator for SupplierProductListQuery (backend `Ecommerce.API/Application/Validators/Product/SupplierProductListQueryValidator.cs`): `RuleFor(query => query.Page).GreaterThanOrEqualTo(1);` `RuleFor(query => query.PageSize).InclusiveBetween(1, 100);` `RuleFor(query => query.Search).MaximumLength(100);` `RuleFor(query => query.CategoryId).GreaterThan(0);` `RuleFor(query => query.MinPrice).Must(IsPriceBound) .WithMessage("Minimum price must be nonnegative and exactly representable as decimal(18,2).");` `RuleFor(query => query.MaxPrice).Must(IsPriceBound) .WithMessage("Maximum price must be nonnegative and exactly representable as decimal(18,2).");` `RuleFor(query => query.MinPrice) .LessThanOrEqualTo(query => query.MaxPrice) .When(query => query.MinPrice.HasValue && query.MaxPrice.HasValue);` `RuleFor(query => query.Sort) .Must(sort => AllowedSorts.Contains(sort)) .WithMessage("Sort must be newest, priceAsc, priceDesc, or nameAsc.");` `RuleFor(query => query.Status).IsInEnum();` `RuleFor(query => query.ModerationStatus).IsInEnum();` `RuleFor(query => query.Availability) .Must(availability => AllowedAvailability.Contains(availability)) .WithMessage("Availability must be all, inStock, or outOfStock.");` `RuleFor(query => query.InStock) .Must((query, inStock) => inStock is null || query.Availability == SupplierProductListQuery.AllAvailability || query.Availability == (inStock.Value ? SupplierProductListQuery.InStockAvailability : SupplierProductListQuery.OutOfStockAvailability)) .WithMessage("InStock and availability must agree when both specify a stock condition.");` `RuleFor(query => query.CreatedFrom) .LessThanOrEqualTo(query => query.CreatedTo) .When(query => query.CreatedFrom.HasValue && query.CreatedTo.HasValue);`

## POST /api/supplier/products

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: CreateProductRequest { name: string (required) (nullable); description: string (required) (nullable); categoryId: integer (required); price: number (required); stockQuantity: integer (required); warrantyDurationMonths: integer (required); specifications: array of ProductSpecificationDto (nullable) }.
- Declared response statuses and DTOs: 201: SupplierProductDetailResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 415: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `CreateProductRequest` JSON → `201 SupplierProductDetailResponse`; approved Supplier and eligible category required; creates a draft.
- Source validator for CreateProductRequest (backend `Ecommerce.API/Application/Validators/Product/CreateProductRequestValidator.cs`): `RuleFor(request => request.Name) .Cascade(CascadeMode.Stop) .NotEmpty() .Must(name => name.Trim().Length <= 200) .WithMessage("Name must be at most 200 characters after trimming.");` `RuleFor(request => request.Description) .Cascade(CascadeMode.Stop) .NotEmpty() .Must(description => description.Trim().Length <= 2000) .WithMessage("Description must be at most 2000 characters after trimming.");` `RuleFor(request => request.CategoryId).GreaterThan(0);` `RuleFor(request => request.Price) .Must(ProductPriceRules.IsValid) .WithMessage("Price must be positive and exactly representable as decimal(18,2).");` `RuleFor(request => request.StockQuantity).GreaterThanOrEqualTo(0);` `RuleFor(request => request.WarrantyDurationMonths).InclusiveBetween(0, 120);` `RuleFor(request => request.Specifications) .Cascade(CascadeMode.Stop) .Must(specifications => specifications is null || specifications.Count <= 50) .WithMessage("A product may have at most 50 specifications.") .Must(HaveUniqueSpecificationKeys) .WithMessage("Specification keys must be unique after trimming and ignoring case.");`

## GET /api/supplier/products/{productId}

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierProductDetailResponse; 400: ProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Product ID → `200 SupplierProductDetailResponse`; caller's product only.

## PUT /api/supplier/products/{productId}

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: application/json: UpdateProductRequest { name: string (required) (nullable); description: string (required) (nullable); categoryId: integer (required); price: number (required); stockQuantity: integer (required); expectedStockQuantity: integer (required); warrantyDurationMonths: integer (required); specifications: array of ProductSpecificationDto (nullable) }.
- Declared response statuses and DTOs: 200: SupplierProductDetailResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 415: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: `UpdateProductRequest` JSON → `200 SupplierProductDetailResponse`; owned product, current stock/version expectation, eligible category.
- Source validator for UpdateProductRequest (backend `Ecommerce.API/Application/Validators/Product/UpdateProductRequestValidator.cs`): `RuleFor(request => request.Name) .Cascade(CascadeMode.Stop) .NotEmpty() .Must(name => name.Trim().Length <= 200) .WithMessage("Name must be at most 200 characters after trimming.");` `RuleFor(request => request.Description) .Cascade(CascadeMode.Stop) .NotEmpty() .Must(description => description.Trim().Length <= 2000) .WithMessage("Description must be at most 2000 characters after trimming.");` `RuleFor(request => request.CategoryId).GreaterThan(0);` `RuleFor(request => request.Price) .Must(ProductPriceRules.IsValid) .WithMessage("Price must be positive and exactly representable as decimal(18,2).");` `RuleFor(request => request.StockQuantity).GreaterThanOrEqualTo(0);` `RuleFor(request => request.ExpectedStockQuantity).GreaterThanOrEqualTo(0);` `RuleFor(request => request.WarrantyDurationMonths).InclusiveBetween(0, 120);` `RuleFor(request => request.Specifications) .Cascade(CascadeMode.Stop) .Must(specifications => specifications is null || specifications.Count <= 50) .WithMessage("A product may have at most 50 specifications.") .Must(HaveUniqueSpecificationKeys) .WithMessage("Specification keys must be unique after trimming and ignoring case.");`

## PUT /api/supplier/products/{productId}/publish

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierProductStateResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Product ID → `200 SupplierProductStateResponse`; publication requirements include active category and approved image.

## PUT /api/supplier/products/{productId}/deactivate

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: productId (path, integer, required).
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierProductStateResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 409: ProblemDetails; 500: ProblemDetails; 503: ProblemDetails.
- Source review notes: Product ID → `200 SupplierProductStateResponse`; caller's product only.

## GET /api/supplier/profile

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: none declared.
- Declared response statuses and DTOs: 200: SupplierProfileResponse; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails.
- Source review notes: No input → `200 SupplierProfileResponse`; current approved Supplier only.

## PUT /api/supplier/profile

- Access: Supplier; frontend: PortalService, mock/unintegrated.
- Parameters: none declared.
- Request content and fields: application/json: UpdateSupplierProfileRequest { phone: string (nullable); district: string (nullable); companyDescription: string (nullable); businessOfficialMail: string (nullable); businessAddress: string (nullable); cityOrTown: string (nullable); ownerResidentialAddress: string (nullable) } | text/json: UpdateSupplierProfileRequest { phone: string (nullable); district: string (nullable); companyDescription: string (nullable); businessOfficialMail: string (nullable); businessAddress: string (nullable); cityOrTown: string (nullable); ownerResidentialAddress: string (nullable) } | application/*+json: UpdateSupplierProfileRequest { phone: string (nullable); district: string (nullable); companyDescription: string (nullable); businessOfficialMail: string (nullable); businessAddress: string (nullable); cityOrTown: string (nullable); ownerResidentialAddress: string (nullable) }.
- Declared response statuses and DTOs: 200: SupplierProfileResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 404: ProblemDetails; 412: ProblemDetails; 428: ProblemDetails.
- Source review notes: `UpdateSupplierProfileRequest`, strong `If-Match` ETag → `200 SupplierProfileResponse`; row-version concurrency protection.
- Source validator for UpdateSupplierProfileRequest (backend `Ecommerce.API/Application/Validators/Supplier/UpdateSupplierProfileRequestValidator.cs`): `RuleFor(request => request.Phone).NotEmpty().MaximumLength(MaximumPhoneLength);` `RuleFor(request => request.District).NotEmpty().MaximumLength(MaximumDistrictLength);` `RuleFor(request => request.CompanyDescription) .MaximumLength(MaximumCompanyDescriptionLength);` `RuleFor(request => request.BusinessOfficialMail) .Cascade(CascadeMode.Stop) .NotEmpty() .EmailAddress() .MaximumLength(MaximumBusinessOfficialMailLength);` `RuleFor(request => request.BusinessAddress).NotEmpty().MaximumLength(MaximumAddressLength);` `RuleFor(request => request.CityOrTown).NotEmpty().MaximumLength(MaximumCityOrTownLength);` `RuleFor(request => request.OwnerResidentialAddress).NotEmpty().MaximumLength(MaximumAddressLength);` `RuleFor(request => request.AdditionalProperties) .Must(properties => properties is null || properties.Count == 0) .WithMessage("Unknown and protected properties are not allowed.");`

## POST /api/supplier/register

- Access: Public; frontend registration form implemented; live verification pending.
- Parameters: none declared.
- Request content and fields: multipart/form-data: object { Email: string; Password: string; ConfirmPassword: string; NicFrontDocument: string (required); NicBackDocument: string (required); BusinessName: string; BusinessRegistrationNumber: string; ContactNumber: string; District: string; BusinessType: string; BusinessOfficialMail: string; BusinessAddress: string; CityOrTown: string; BusinessDescription: string; FullName: string; ResidentialAddress: string; NICNumber: string; MobileNumber: string; CategoryIds: array of integer (required) }.
- Declared response statuses and DTOs: 200: empty/unspecified.
- Source review notes: `multipart/form-data` `RegisterSupplierRequest`, including the two NIC images; 12 MiB request bound → `201 RegisterSupplierResponse`; duplicate/busy/scan failures do not silently approve.
- Source validator for RegisterSupplierRequest (backend `Ecommerce.API/Application/Validators/Supplier/RegisterSupplierRequestValidator.cs`): `RuleFor(request => request.Email).NotEmpty().EmailAddress();` `RuleFor(request => request.Password).NotEmpty().MinimumLength(PasswordPolicy.MinimumLength).MaximumLength(PasswordPolicy.MaximumLength);` `RuleFor(request => request.ConfirmPassword).NotEmpty().Equal(request => request.Password);` `RuleFor(request => request.NicFrontDocument) .Cascade(CascadeMode.Stop) .NotNull() .Must(file => file.Length > 0).WithMessage("The front NIC document must not be empty.") .Must(file => file.Length <= MaximumDocumentSizeBytes).WithMessage("The front NIC document must not exceed 5 MB.") .Must(HasSupportedExtension).WithMessage("The front NIC document must have a .jpg, .jpeg or .png extension.");` `RuleFor(request => request.NicBackDocument) .Cascade(CascadeMode.Stop) .NotNull() .Must(file => file.Length > 0).WithMessage("The back NIC document must not be empty.") .Must(file => file.Length <= MaximumDocumentSizeBytes).WithMessage("The back NIC document must not exceed 5 MB.") .Must(HasSupportedExtension).WithMessage("The back NIC document must have a .jpg, .jpeg or .png extension.") .Must((request, file) => !ReferenceEquals(request.NicFrontDocument, file)) .WithMessage("The front and back NIC documents must be separate files.");`

- Phase 02D4: Frontend multipart registration is implemented; repeated CategoryIds contain selected eligible backend category IDs and both NIC images are required. Live scanning and account creation are unverified.

## POST /api/supplier/reapply

- Access: Public; frontend registration form implemented; live verification pending.
- Parameters: none declared.
- Request content and fields: multipart/form-data: object { AccountEmail: string; Password: string; NicFrontDocument: string; NicBackDocument: string; BusinessName: string; BusinessRegistrationNumber: string; ContactNumber: string; District: string; BusinessType: string; BusinessOfficialMail: string; BusinessAddress: string; CityOrTown: string; BusinessDescription: string; FullName: string; ResidentialAddress: string; NICNumber: string; MobileNumber: string; CategoryIds: array of integer (required) }.
- Declared response statuses and DTOs: 200: SupplierReapplicationResponse; 400: ValidationProblemDetails; 401: ProblemDetails; 403: ProblemDetails; 409: ProblemDetails; 429: ProblemDetails; 503: ProblemDetails.
- Source review notes: `multipart/form-data` `ReapplySupplierRequest`; 12 MiB request bound → `200 SupplierReapplicationResponse`; limited to eligible rejected Supplier accounts.
- Source validator for ReapplySupplierRequest (backend `Ecommerce.API/Application/Validators/Supplier/ReapplySupplierRequestValidator.cs`): `RuleFor(request => request.AccountEmail).NotEmpty().EmailAddress();` `RuleFor(request => request.Password).NotEmpty();` `RuleFor(request => request.NicBackDocument) .Must((request, back) => back is null || request.NicFrontDocument is null || !ReferenceEquals(request.NicFrontDocument, back)) .WithMessage("The front and back NIC documents must be separate files.");` `RuleFor(selector) .Must(file => file is null || (file.Length > 0 && file.Length <= 5L * 1024 * 1024)) .WithMessage($"The {side} NIC document must be between 1 byte and 5 MB.") .Must(file => file is null || RegisterSupplierRequestValidator.HasSupportedExtension(file)) .WithMessage($"The {side} NIC document must have a .jpg, .jpeg or .png extension.");`

- Phase 02D4: Frontend multipart reapplication is implemented; omitted replacement images require reusable existing documents, verified by the backend. Live reapplication is unverified.

## Phase 05A: Admin user contract audit at c9f7057

The Admin-only `AdminUsersController` exposes three operations. JWT account state and the Admin role are enforced on the server; the status service rechecks actor status, token version and role in a serializable transaction. The read service queries Identity/EF directly rather than a separate user repository. It excludes Admins and accounts lacking Buyer or Supplier roles, including from detail and status updates.

- `GET /api/admin/users`: optional `search` matches normalized email only, `role` is `Buyer` or `Supplier`, `isActive` is boolean, `page` defaults to 1 and must be positive, `pageSize` defaults to 25 and is 1�100. Returns `{ items, page, pageSize, totalCount }`, ordered by normalized email then ID. Each item is `{ userId, email, roles, isActive }`.
- `GET /api/admin/users/{userId:guid}` returns the same user projection or 404.
- `PUT /api/admin/users/{userId:guid}/account-status` accepts `{ isActive: boolean, reason?: string }`; reason is trimmed, optional, at most 500 characters, and allowed only for deactivation. Returns `{ userId, isActive }`. Same-state requests succeed without an audit entry. A changed status is audited; deactivation increments token version and revokes sessions. Concurrent changes can return 409 and database unavailability 503.

Controller metadata declares 401 and 403 for all three, 400 for invalid list/status input, and 404 for missing or ineligible targets. Existing backend session and password-reset integration tests exercise authorization and status-based revocation; they were inspected, not rerun. No password hashes, tokens or supplier documents appear in these DTOs. Search by name, profile editing, deletion and supplier approval are not supported by these user endpoints.

## Phase 05B supplier management audit at c9f7057

Both Admin supplier controllers require the Admin role. The supplier repository projects approved business and contact fields, with no NIC numbers, residential addresses, document paths or storage keys. Approval status is numeric in JSON: Pending 1, Approved 2, Rejected 3.

- `GET /api/admin/suppliers`: `page` (default 1), `pageSize` (default 20, range 1-100), `businessName` and `accountEmail` (trimmed prefix searches, at most 100 characters), `approvalStatus` and `isActive`. Returns `{ items, page, pageSize, totalCount, totalPages, hasPreviousPage, hasNextPage }`. Items contain id, accountEmail, businessName, businessRegistrationNumber, businessType, ownerContactName, phone, businessOfficialMail, district, approvalStatus and isActive. Sorted by business name then id. Invalid query is 400.
- `GET /api/admin/suppliers/{id:int}`: returns account and business details, categories and review history, or 404. The projection deliberately excludes NIC and document storage data.
- `GET /api/admin/suppliers/pending`: returns an unpaginated array of `SupplierManagementResponse` records with id, email, businessName, ownerContactName, phone, district, companyDescription, businessRegistrationNumber, businessType, businessOfficialMail, businessAddress, cityOrTown, ownerMobileNumber, approvalStatus and rejectionReason.
- `POST /api/admin/suppliers/{id:int}/approve`: empty body, returns `SupplierManagementResponse`. `POST /api/admin/suppliers/{id:int}/reject`: `{ rejectionReason }`, nonblank and at most 1000 characters, returns the same response. Invalid input is 400, missing target 404 and invalid state, concurrent change or documents not ready 409.
- `PUT /api/admin/suppliers/{supplierId:int}/approval-status`: compatibility route with `{ approvalStatus: "Approved" | "Rejected", rejectionReason? }`; returns `{ supplierId, approvalStatus }`. A reason is required only for rejection, at most 1000 characters, and forbidden for approval. It delegates to the same decision service. It has no separate UI consumer.
- `GET /api/admin/suppliers/{id:int}/documents/{documentType}` is a separate private document-review operation, deferred to Phase 05C.

Only Pending to Approved or Pending to Rejected is allowed; a rejected supplier can reapply through the supplier workflow, not through these Admin decisions. Approval independently verifies both current NIC documents and malware scan state on the backend and records document access; rejection does not require that check. The service records review history atomically with the decision and detects concurrency. AdminSupplierEndpointsIntegrationTests, SupplierManagementServiceTests and SupplierApprovalTransitionTests cover filtering, projection, transitions, authorization, document prerequisites and conflicts; they were source-reviewed, not rerun. Authentication failures may be 401/403. No document review, supplier records or backend code were modified during this phase.

## Phase 05C private supplier document audit at c9f7057

The sole Admin document operation is `GET /api/admin/suppliers/{id:int}/documents/{documentType}`, where id must be positive and documentType is `NicFront` or `NicBack` (case-insensitive). It requires Admin authorization and a valid reviewer subject. It returns the current document as `image/jpeg` or `image/png` with an attachment filename, `no-store`, `nosniff`, sandbox CSP and same-origin resource policy. There is no Admin document list, metadata/status read or document-decision mutation; historical documents cannot be requested through this route.

The repository selects the unique current supplier/type association. The review service requires scan status Passed; internal scan values are Pending, Passed and Failed, but the endpoint does not disclose the actual status. Before returning content, it checks trusted metadata, final storage state, bounded bytes, decoding, size, hash and media type, then records an Admin access audit. The API returns 400 for unsupported type, 401/403 for authorization, 404 for invalid/missing supplier or document, 409 when a document is not available for review, and 503 for unsafe content, storage or audit failures. A failed preview does not identify the exact approval eligibility of both documents. Approval separately verifies both current documents and records access before allowing Pending to Approved; rejecting a supplier is a different operation.

SupplierIdentityDocumentReviewIntegrationTests and SupplierIdentityDocumentReviewServiceTests were source-reviewed for authorization, association, response headers, scan state, malformed content and audit failures. The endpoint CORS policy allows configured origins and Authorization. Tests were not rerun against the backend; no real documents, scanner or database were used.

## Phase 05D Admin category audit at c9f7057

All six routes require Admin authorization. `GET /api/admin/categories` returns an unpaginated array of all categories, active or inactive, sorted by name then ID; `GET /api/admin/categories/{id:int}` returns one category or 404. Each category is `{ id, code, name, description, parentId, parentCategoryId, isActive, rowVersion }`; parentCategoryId aliases parentId and rowVersion is an eight-byte concurrency value encoded as base64 for JSON.

`POST /api/admin/categories` accepts `{ code?, name, description?, parentId? }`, returns 201 with the category, defaults an omitted parent to the Electronics root and generates a code if blank. `PUT /api/admin/categories/{id:int}` accepts `{ name, description?, parentId, isActive, rowVersion }` and returns 200 with the category. Codes cannot be edited. `PATCH /api/admin/categories/{id:int}/deactivate` and `/reactivate` accept empty bodies and return 200 with the category. There is no delete endpoint. Names are required and limited to 200 characters, descriptions to 2000; optional codes are at most 64 characters and use lowercase alphanumeric segments separated by single hyphens. Names and codes are unique across categories, case-insensitively. Invalid input or parent is 400; missing target is 404; duplicates and concurrency conflicts are 409; an unavailable or inactive Electronics root yields 503. Authentication and authorization may yield 401/403.

Writes require an active Electronics root. New parent selections must have an Electronics ancestry and be the root or a direct child of it; active updates and reactivation require an active parent path. Creation can choose an inactive parent, leaving the active new category hidden from public results until its path is active. The Electronics root must remain active and parentless. Deactivation does not cascade to children, delete products or supplier associations, or check for their existence; public visibility and supplier eligibility use active Electronics paths. The backend validates the chosen parent but does not validate descendant depth when moving a category with children; the frontend restricts such moves to the root to preserve a three-level hierarchy. The backend remains authoritative.

The CategoryService, CategoryRepository, validators and SupplierWorkflowIntegrationTests were source-reviewed; backend tests were not run. Public category reads are separately filtered by the backend and do not return Admin row versions.

## Phase 05E Admin product and image audit at c9f7057

All four endpoints require Admin authorization. The merged source has no Admin product list or detail, product CRUD, or Admin publication/deactivation route.

- `GET /api/admin/products/images/pending` accepts `page` (default 1) and `pageSize` (default 25, maximum 100, bounded offset). It returns `{ items, page, pageSize, totalCount, totalPages, hasPreviousPage, hasNextPage }`, ordered by image ID. Items include imageId, productId, productName, supplierId, supplierBusinessName, moderationStatus, displayOrder, isPrimary, productStatus, productModerationStatus, supplierApprovalStatus, supplierAccountActive, categoryActive and an Admin previewUrl. The queue includes pending images even when a supplier, category or product is not publicly eligible. Invalid pagination is 400; temporary database failure is 503.
- `GET /api/admin/products/{productId:int}/images/{imageId:int}` returns authorized private JPEG or PNG content with no-store and nosniff. The service rechecks current Admin account and role and matches the image to the product; missing association or file is 404, storage/database unavailability 503, and invalid stored content or unexpected failure 500.
- `PUT /api/admin/products/{productId:int}/images/{imageId:int}/moderation-status` accepts `{ moderationStatus: "Approved" | "Rejected", rejectionReason? }`. Rejection requires a nonblank reason of at most 1000 trimmed characters; approval disallows a reason. Unknown JSON members are rejected. The response contains productId, imageId, moderationStatus, rejectionReason, displayOrder, isPrimary and previewUrl. Invalid input is 400, missing association 404, conflict 409, unavailable or uncertain outcome 503, unexpected failure 500. The service revalidates Admin account, role and session inside a serializable transaction and validates stored content before approval. Pending, Approved and Rejected images have supported transitions with special no-op and conflict rules; the queue UI can discover pending images only.
- `PUT /api/admin/products/{productId:int}/moderation-status` accepts `{ moderationStatus: "Active" | "Suspended", reason }`; suspension requires a nonblank reason. It returns `{ productId, moderationStatus }`, with 400/404/409 as applicable. Product suspension/reinstatement is distinct from publication.

Image approval does not automatically replace or remove other approved images or publish a product. Rejecting a primary approved image clears its primary flag; a published product cannot lose its last approved image, and public selection can fall back to another approved image. Public reads only return eligible published, active products and approved images. The UI does not alter storefront image state optimistically. Upload scanning and stored-content validation remain backend requirements; preview and decision endpoints do not supply a separate scan-status field.

AdminPendingProductImagesIntegrationTests, AdminProductImageModerationIntegrationTests and AdminProductImagePreviewIntegrationTests were source-reviewed for queue ordering, private authorization, storage checks, status transitions and public fallback; backend tests were not rerun. No real image, external storage or scanner was used.

## Phase 05F Admin profile and dashboard audit at c9f7057

`GET /api/admin/profile` returns the current Admin `{ userId, email, phoneNumber, role, isActive }`; the read rechecks account activity and Admin role. `PUT /api/admin/profile` accepts exactly `{ phoneNumber: string | null }` and returns the same profile. The property must be present: null removes the phone, while blank or whitespace is invalid. The backend trims non-null values, limits them to 32 characters and applies .NET PhoneAttribute validation; unknown properties are rejected. The write rechecks active account, token version, exactly Admin role and a current Admin session in a serializable transaction. It may return 400, 401, 403, 409, 415, 503 or 500; both endpoints have no-store responses. A changed phone resets phone confirmation and changes Identity security state; unchanged input is a no-op. Backend integration and validator tests were source-reviewed, not rerun.

There is no dedicated Admin dashboard summary endpoint. The dashboard reads bounded metadata from `GET /api/admin/users` (Buyer-role accounts), `GET /api/admin/suppliers` (all and Pending profiles), and `GET /api/admin/products/images/pending` (pending images only). Counts can be observed at different instants. `GET /api/notifications` is available to authenticated Admin, Buyer and Supplier accounts and returns the current recipient's cursor-paginated items, unreadCount and nextCursor; `PUT /api/notifications/{notificationId}/read` marks an owned notification read, returning 204 or 404. Notifications are not a platform activity feed and were not integrated in this phase.

## Phase 05G acceptance and remaining requirements

The operation matrix reconciles 77 unique method-and-route pairs: 33 fully integrated, three partial and 41 other remaining. Admin product listing and detail, approved/rejected image discovery, supplier document metadata and document-review decisions, category deletion and dedicated dashboard summaries are not exposed by the merged backend. The compatibility supplier approval-status PUT has no distinct UI consumer. A backend hierarchy write can move a branch without checking descendant depth; the Admin UI limits its parent choices, while the backend remains authoritative. Notifications are deferred to a shared inbox integration. These gaps do not imply that an existing operation has been fully integrated.

### Phase 06A supplier contract audit (backend origin/develop c9f7057)

`GET /api/supplier/profile` returns the authenticated approved supplier's businessName, ownerContactName, phone, district, nullable companyDescription, businessOfficialMail, cityOrTown and ownerResidentialAddress, and businessAddress. It supplies a strong quoted eight-byte base64 row-version ETag. `PUT /api/supplier/profile` accepts exactly phone (required, max 32), district (required, max 100), companyDescription (optional, max 2000), businessOfficialMail (required email, max 254), businessAddress (required, max 500), cityOrTown (required, max 100), and ownerResidentialAddress (required, max 500). Additional properties, including business and owner names, are rejected. PUT requires the GET ETag in `If-Match`; success is 200 with updated profile and ETag; invalid input or malformed ETag is 400 ValidationProblemDetails, missing If-Match 428, stale version 412, missing profile 404, unauthenticated 401, and unauthorized 403. The service rechecks ownership and approval and uses EF concurrency protection.

`GET /api/supplier/categories` returns `{ categoryIds: number[] }`; `PUT` replaces the set from `{ categoryIds: number[] }` and returns 200, or 400 for invalid/ineligible selections, 403 for denied access, and 401 for unauthenticated access. IDs must be positive; an empty set is permitted. Eligible entries are active grandchildren of the active electronics root with an active parent. The replacement is transactional at serializable isolation; the backend remains authoritative. Both operations resolve the supplier from the principal and require approval. Active account/session restrictions are enforced by authentication middleware. The public `GET /api/categories` was already integrated for registration and is reused for names and eligible choices; it is not counted again.

The supplier profile page invokes these operations. Identity documents and storage paths are not exposed. The separate collection-information PUT has no corresponding GET in this baseline and is not integrated in this phase. Profile GET was already counted for the account menu. Counts: 36 fully integrated, three partial, 38 other remaining, total 77.

### Phase 06B supplier product audit (backend origin/develop c9f7057)

`GET /api/supplier/products` returns `{items,page,pageSize,totalCount,totalPages}`. Each item contains `id,categoryId,name,price,stockQuantity,status,moderationStatus,createdAt`. It supports page >= 1, pageSize 1–100 (default 20), search <= 100, categoryId, minPrice, maxPrice, sort (`newest`, `priceAsc`, `priceDesc`, `nameAsc`), status, moderationStatus, availability (`all`, `inStock`, `outOfStock`), inStock and createdFrom/createdTo. Dates are interpreted in Asia/Colombo; sorting has an ID tie breaker. Status is Draft=1, Published=2, Deactivated=3; moderation is Active=1, Suspended=2. Invalid query returns 400 ValidationProblemDetails; denied account 403; unauthenticated 401; persistence unavailable 503; unexpected failure 500.

`GET /api/supplier/products/{productId}` returns 200 with supplierId, categoryId, nullable category summary (id, code, name), name, description, price, stockQuantity, warrantyDurationMonths, status, moderationStatus, suspensionReason, createdAt, updatedAt, specifications and images. Nonpositive ID returns 400 ProblemDetails, another supplier's or missing product 404, denied account 403, unauthenticated 401, temporary persistence error 503 and unexpected failure 500. List and detail use supplier ownership filters; the service rechecks account active state, token version, lockout, exactly Supplier role and approved supplier state.

`POST /api/supplier/products` accepts exactly `{name,description,categoryId,price,stockQuantity,warrantyDurationMonths,specifications:[{key,value}]}`. Name and description are nonempty after trimming and at most 200/2000 characters; price is positive and decimal(18,2), stock is a nonnegative int, warranty 0–120 months; up to 50 specifications with unique case-insensitive trimmed keys (max 100) and nonempty values (max 500). Unknown fields are rejected. 201 returns the detail DTO and Location; invalid body or category returns 400 ValidationProblemDetails, denied account 403, unauthenticated 401, wrong content type 415, temporary persistence error 503, unexpected failure 500. The controller does not declare a creation-specific 409. There is no create idempotency token or duplicate-name check; creation runs in a serializable transaction, but a lost response may leave the outcome uncertain.

Drafts start `Draft` and moderation `Active`; they are not published or pending product approval. Publication requires valid fields, active moderation, an active eligible electronics category and at least one approved image. Image operations and publication are separate. Creation checks `CategoryService.ListPublicAsync` (active electronics path), but **does not check supplier category assignments**. The UI restricts selection to assigned eligible grandchildren and rereads assignments immediately before POST, but this does not close races or enforce the restriction against direct clients. Backend enforcement remains required. UI price input is conservatively bounded at 90071992547409 to avoid unsafe JavaScript integer precision; backend permits decimal(18,2) up to 9999999999999999.99. The product form does not collect unsupported brand, SKU, discount or image fields. The existing mock edit route is outside Phase 06B.

### Phase 06C supplier product mutation audit (backend origin/develop c9f7057)

`PUT /api/supplier/products/{productId}` accepts JSON `{name,description,categoryId,price,stockQuantity,expectedStockQuantity,warrantyDurationMonths,specifications:[{key,value}]}` and returns 200 SupplierProductDetailResponse. The field limits and decimal validation are the creation rules documented above; expectedStockQuantity must be nonnegative and equal the current persisted stock. The complete specification set is replaced: null or empty clears it; keys are unique after trimming, ignoring case. The update does not change product identity, supplier ownership, lifecycle status, moderation or image metadata. There is no general row-version or ETag precondition; only stock is compared, so concurrent non-stock edits may overwrite each other. 400 returns ValidationProblemDetails for invalid fields or category; 401, 403, 404, 415, 503 and 500 are possible. 409 ProblemDetails has `code` of `StockChanged`, `ProductSuspended`, or `PublicationRequirementsNotMet` (a published product requires an approved image). Updates recheck supplier identity, active account, approval and ownership and use a serializable transaction.

`PUT /api/supplier/products/{productId}/publish` and `/deactivate` require an empty body and return 200 `{id,status,moderationStatus}`. Invalid ID or nonempty body returns 400 ValidationProblemDetails; 401, 403, 404, 503 and 500 are possible; 409 ProblemDetails uses `ProductSuspended`, `PublicationRequirementsNotMet` or `InvalidPublicationTransition` for publish, and `InvalidPublicationTransition` for deactivate. Publish permits Draft or Deactivated to Published and is idempotent for Published, subject to active moderation, valid fields, an approved image and active electronics category. Deactivate changes Published to Deactivated and is idempotent for Deactivated. Suspension prevents editing and publication; deactivation does not check suspension. No Supplier product delete or archival endpoint exists in this merged controller; image deletion is separate and out of scope.

Update checks the public active electronics hierarchy, and publication checks electronics eligibility; neither checks the supplier's category assignments. Frontend edit limits choices to assigned eligible children and rechecks before PUT, but direct calls and concurrent assignment changes remain unprotected. Publication remains backend-authoritative. The UI performs fresh detail reads after mutation, prevents duplicate requests, and requires reload after uncertain or conflicting outcomes. The conservative JavaScript price bound remains. Image metadata is read only; no image operation is introduced.

### Phase 06D supplier product image audit (backend origin/develop c9f7057)

`POST /api/supplier/products/{productId}/images` accepts multipart/form-data with exactly one file field named `file` and no other fields. It returns 201 SupplierProductImageResponse `{id,imageUrl,displayOrder,isPrimary,moderationStatus,rejectionReason}`; new images are Pending and not primary. The backend accepts only matching JPEG `.jpg`/`.jpeg` and PNG `.png` extensions and media types, file size greater than zero and at most 5 MiB, and at most five images per product; the multipart request limit is 6 MiB. Image validation rejects animated PNG/multiframe images, dimensions above 8000 per side, more than 16 million pixels, decoded pixel buffers over 64 million bytes, invalid signatures or mismatched content. It decodes and re-encodes the image, verifies normalized content, and scans both original and normalized content. Scanning and storage failures fail closed. Client validation is supplemental. Upload returns 400 invalid or malicious content/request, 401/403 unauthorized/forbidden, 404 product not found, 409 (`ProductSuspended`, `MaximumImagesReached`, `ConcurrentUploadConflict` or other product conflict), 413 too large, 415 unsupported media, 503 storage/scanning/processing/database unavailable or outcome unknown, and 500 unexpected failure. Some unresolved outcomes instruct contacting support before retrying.

`DELETE /api/supplier/products/{productId}/images/{imageId}` returns 204; it cannot delete the last approved image of a published product and cannot mutate a suspended product. It returns 400 invalid IDs, 401/403, 404, 409 (`ProductImageConflict` or `ConcurrentImageMutation`), 503 database or unknown persistence outcome, and 500 unexpected failure. Deletion compacts display order. `PUT /api/supplier/products/{productId}/images/order` takes exactly `{imageIds:[...]}` containing a unique positive ID for every current image (at most five), and returns 200 array of SupplierProductImageResponse. It returns 400 for invalid requests, 401/403, 404, 409 (`ProductImageOrderConflict` or `ConcurrentImageMutation`), 415, 503 or 500. Suspended products cannot reorder; a published product must retain an approved image. The service uses serializable locking and persistence verification for uncertain commits. Reordering changes display order only: it does not change `isPrimary`. No independent Supplier primary-image operation exists.

Supplier detail GET includes ordered metadata, including rejection reason for rejected images, without private storage keys or a usable supplier private-image URL. No Supplier private-preview endpoint exists. Public image retrieval is a separate previously integrated operation subject to publication, approval and public eligibility. Admin preview is not used by Supplier UI. Upload, deletion and reorder recheck current supplier role, active approved account, session, token version and product ownership; persistence/storage verification handles ambiguous outcomes. No backend service was activated or tested against live storage in this phase.

### Phase 06E supplier dashboard audit (backend origin/develop c9f7057)

No dedicated Supplier dashboard or summary controller was found. The existing authenticated `GET /api/supplier/products` returns paginated `totalCount` and supports status Draft/Published, moderationStatus Suspended, and availability inStock/outOfStock. The dashboard reuses this operation with six independent page=1, pageSize=1 requests for total, draft, published, suspended, in-stock and out-of-stock counts. These are separate reads rather than one transactional snapshot. The existing `GET /api/supplier/profile` supplies business name, owner contact and business official email; `GET /api/supplier/categories` supplies assigned IDs, and the existing public categories GET resolves available names. Unknown/inactive category IDs remain visible as unavailable IDs. There is no extra dashboard operation or full-product download.

`GET /api/supplier/orders` exists with paginated owned-order summaries and payment filters, but supplier orders are not integrated by this phase. Collection-information PUT exists without a corresponding GET. The dashboard does not infer revenue, earnings, sales, orders, growth, recent activity, bidding or promotion metrics. No new API operation is counted: **45 fully integrated, three partial, 29 other remaining**, total 77.

### Phase 06F supplier acceptance and release requirements

The Supplier UI consumes the audited profile, category, product and image operations and the existing product-list metadata for dashboard counts. Profile writes retain the strong ETag in `If-Match`; a 412, 428 or uncertain failure requires a new authoritative GET before another submission. Category replacement permits an empty set. Product updates submit the loaded stock as `expectedStockQuantity`, specifications are replaced as a complete set, and conflicts require reload. Image mutations use the documented contracts, do not change primary flags through reorder, and retain the published-product approved-image restriction. Dashboard counts are independent reads.

**High-priority backend release requirements:** enforce assigned supplier categories during product creation, editing and publication, including concurrent assignment changes; and provide general product-update concurrency protection beyond the stock comparison. Frontend eligibility checks are supplementary and cannot enforce these requirements. Additional missing capabilities include supplier product deletion/archive, private image preview, primary-image selection, collection-information GET, and a dedicated supplier dashboard summary if required. Existing Admin discovery gaps and the three partial moderation operations remain. Supplier orders and collection-information UI, live storage and malware-scanning verification, and manual browser acceptance are deferred. Frontend acceptance is not production release approval.

The operation matrix was mechanically reconciled to 77 unique routes: **45 integrated, three partial and 29 other remaining**, including 12 operations newly integrated in Phase 06. Full frontend suite passed 246 tests in 52 files and the production build passed with 11 existing stylesheet budget warnings.

### Phase 07A Buyer profile audit (backend origin/develop c9f7057)

`GET /api/buyer/profile` returns 200 `{fullName,email,phone,address,district}`, each nullable for incomplete profiles. The email comes from the identity account; phone comes from the Buyer profile. `PUT /api/buyer/profile` takes exactly `{fullName,phone,address,district}` and returns 200 with the same response shape. All request fields are required and trimmed; maximum lengths are 200, 32, 500 and 100 respectively, and phone uses .NET `PhoneAttribute`. Unknown JSON properties are rejected; account email is not editable through this contract. HTTP 400 returns ValidationProblemDetails, 401/403 deny unauthorized access, 404 indicates no profile, 415 rejects media type, and 503/500 indicate dependency/unexpected failures. The controller is Buyer-role restricted and derives the identity from the authenticated JWT account. The update repository rechecks active user, lockout, token version and exactly Buyer role under a serializable transaction and locks the owned Buyer row. The GET reads by authenticated account ID, with active-account/session checks in authentication middleware.

There is no ETag, version field, If-Match or explicit concurrency conflict contract for Buyer profile updates. Serializable updates avoid simultaneous writes but later writes may overwrite earlier edits. The UI requires a reload after failed or uncertain mutations and does not automatically retry them. Required lengths are checked locally; final phone validation is backend-authoritative. The shared account summary is invalidated after updates or uncertain failures and repopulated only from an authoritative GET for the current session. Buyer name and account email map to the navbar summary; no login, token refresh or authentication-identity mutation is initiated by the page. No profile data is stored in browser storage.

GET was already integrated via the shared account-profile service; PUT is newly connected to the Buyer profile page. The 77-operation matrix has **46 fully integrated, three partial and 28 other remaining**. Supplier and Admin limitations documented above remain in force.

### Phase 07B Buyer cart audit (backend origin/develop c9f7057)

`GET /api/cart` returns 200 `{items,totalQuantity,cartTotal,currency}`. Each item has `productId,productName,image,unitPrice,quantity,availableStock,isAvailable,supplierId,supplierBusinessName,lineTotal`; image is nullable approved public-image metadata. Currency is backend configuration `Checkout:Currency`, default LKR. Unit and line prices use current product price; cart total sums line totals in decimal minor units, and total quantity uses a long. A total overflow returns 409. Unavailable rows remain in the response and total rather than being silently removed. `isAvailable` checks published product, active moderation, enough stock for the stored quantity, approved Supplier and active Supplier account. It does not itself check the public category hierarchy; public image retrieval can therefore be unavailable independently.

`POST /api/cart/items` accepts `{productId,quantity}`; it adds quantity to an existing product row or creates one and returns 200 `{productId,quantity,unitPrice,lineTotal}`. `PUT /api/cart/items/{productId}` accepts `{quantity}`, replaces the existing quantity and returns the same DTO. `DELETE /api/cart/items/{productId}` removes the row and returns 204. There is no cart-item ID or clear-cart operation. IDs and quantities must be positive integers; no separate configured quantity maximum was found, but quantities are int32 and must not exceed available stock. Add/update require a published, moderation-active product and an approved active Supplier; unknown product or missing item returns 404, invalid input 400, ineligible Buyer 401, wrong role 403, and unavailable product or insufficient resulting stock 409. Mutation repositories use serializable transactions, Buyer-first account/role/profile and item locks, and product inventory locks. No cart ETag or idempotency key is exposed. The GET is scoped by authenticated Buyer user ID; authentication middleware enforces account/session state. Unknown JSON members are rejected by the mutation DTOs.

The cart page and public product detail use an in-memory session-fenced authenticated cart store. Mutations are serialized, never automatically retried, and followed by a full authoritative GET; failures clear the displayed snapshot and also trigger a safe GET. Backend state and validation remain authoritative. Public images use only the public image endpoint and may fail when publication or eligibility changes. The old mock CartService remains for unintegrated legacy components and gated checkout; it does not supply the integrated cart and is not merged or replayed. Guest cart synchronization is deferred. No checkout/order creation is connected here. **50 fully integrated, three partial and 24 other remaining** of 77; previous release requirements remain.

### Phase 07C storefront cart synchronization

The Buyer-authorized cart operations are unchanged and remain the only integrated cart backend contracts; the merged backend exposes no anonymous cart or guest-to-Buyer merge endpoint. Home latest-product cards, catalogue/search/category listings, public product detail, cart page, and desktop/mobile navigation use the same in-memory Buyer cart store. Add actions use the public product ID and request one unit. The badge displays `totalQuantity` only from a current successful cart read and is hidden or marked updating/unavailable during loading, mutations and errors. The cart page offers a manual refresh.

Guests may browse and are prompted through the existing Buyer sign-in interface; sign-in does not replay the click or import legacy cart data. Supplier and Admin sessions cannot issue Buyer cart mutations through these controls. The store serializes mutations, reloads after confirmed or uncertain outcomes, fences responses by session generation, and does not persist cart records. Cross-tab authentication invalidation remains in place, but cart changes from another tab are not automatically synchronized; the Buyer must refresh. Checkout and order routes remain gated. The old mock CartService is retained only for deferred legacy components and gated checkout and does not feed the integrated cart. No cart storage key or authentication coordination marker was deleted.

No operations were newly integrated: **50 fully integrated, three partial and 24 other remaining** of 77. The Buyer profile concurrency, cart ETag/idempotency, Supplier category-assignment and product-update concurrency gaps, and three partial Admin moderation operations remain.

### Phase 07D Buyer profile and cart acceptance

The staged Buyer profile and four cart operations were reviewed against merged backend c9f7057. Profile and cart consumers include the account navigation, Buyer profile, home product cards, catalogue/search/category listings, product detail, cart page and desktop/mobile badges. The GET cart is authoritative; POST adds quantity, PUT replaces quantity and DELETE uses the product ID. Successful and failed mutations reconcile through GET, and further mutations are blocked until reconciliation succeeds. Unavailable products remain visible. Existing checkout and order routes remain gated; legacy mock cart dependencies in deferred components do not feed the authenticated cart.

Acceptance review corrected a session-switch race: a cart add or confirmed profile update can no longer start against a new Buyer before that Buyer's authoritative data loads. Session-bound checks complement existing response-generation checks. Guests must sign in and explicitly add again; no anonymous cart, guest merge, local import or automatic mutation replay is supported. Cart changes in another tab require manual refresh. Buyer profile has no version precondition and cart has no ETag or idempotency key. Previous Supplier category-assignment enforcement and general product-update concurrency requirements, and Admin/Supplier capability gaps and three partial moderation integrations, remain.

The 77-operation inventory reconciles to **50 fully integrated, three partial and 24 other remaining**, including five newly integrated in Phase 07. The complete frontend suite passed **266 tests across 57 files**, followed by a production build with 11 existing stylesheet budget warnings. Live backend and manual browser acceptance remain deferred; frontend readiness for review is not production release approval.

### Phase 08A checkout audit (backend origin/develop c9f7057)

No checkout-preview endpoint was found. Buyer-only `POST /api/checkout` takes one non-empty UUID in `Idempotency-Key` and JSON `{paymentMethod:1|2}`: 1 is OnlinePaymentAndCollect and 2 is PayOnCollection. It returns 200 `{total,currency,paymentMethod,orders:[{orderId,supplierId,total,currency,paymentMethod,paymentStatus}]}`. Returned payment status is Unpaid; order creation does not mean payment completion. Empty/invalid UUID or request returns 400, unauthorized 401, ineligible Buyer 403, empty cart or conflict 409, and invalid checkout currency configuration 503. Unexpected dependency failures can result in server errors. Reuse of the same key and payment method returns the original orders; a mismatched method conflicts. No checkout-key lookup endpoint is exposed, and GET order details requires an already-known order ID.

Checkout locks an active Buyer and cart under a serializable transaction, rechecks products and Supplier eligibility, locks products in ID order, checks stock and current prices, decrements stock, creates one order per Supplier, and consumes cart items on commit. The server computes totals in configured uppercase three-letter currency with two-decimal rules; a cart summary is not a guaranteed price quote. A Buyer profile row is required, but no additional profile field is required by this checkout contract. There is no delivery selection or pickup-branch selector. Supplier collection details are snapshotted only when present and attested; missing collection details do not prevent order creation. Initial order payment state is AwaitingPayment, with payment Unpaid. Payment-reference and confirmation operations remain separate and unintegrated.

The UI refreshes the existing Buyer cart, displays a price estimate and profile summary, requires explicit confirmation and disables duplicate submissions. It sends a generated UUID and does not automatically retry. A browser-wide Web Lock and a non-identifying localStorage pending-outcome marker coordinate attempts and preserve fail-closed behavior after ambiguous outcomes across reloads in the same browser; no order, cart, account or payment details are stored in that marker. If browser locks or storage are unavailable, checkout is blocked. A malformed response, unknown failure or account switch while pending leaves the marker and requires support; no automatic reconciliation or UI unlock exists. Clearing browser storage, using another browser/device, or server-side concurrent cart changes are outside this client-side safeguard. Backend validation and pricing remain authoritative. **51 fully integrated, three partial and 23 other remaining** of 77; prior backend requirements remain.

### Phase 08B Buyer order audit (backend origin/develop c9f7057)

Buyer-only `GET /api/orders` accepts `page` (>=1), `pageSize` (1–100, default 25), optional nonempty GUID `orderId`, `orderPaymentState`, `paymentMethod` and `paymentStatus`; enum values must be valid and page offset must fit int32. It returns `{items,page,pageSize,totalCount,totalPages}` ordered by order ID, not creation time. Each summary contains `orderId,supplierBusinessName,total,currency,orderPaymentState,paymentMethod,paymentStatus,createdAtUtc,fulfillmentProgress,preparingAtUtc,readyAtUtc,collectedAtUtc`. Payment status and dates may be null. Invalid filters yield 400 ValidationProblemDetails, unauthorized/forbidden 401/403, database unavailable 503 and unexpected failure 500.

Buyer-only `GET /api/orders/{orderId}` returns `orderId,supplierId,supplierBusinessName,orderPaymentState,total,currency,payment,items,createdAtUtc,fulfillmentProgress,preparingAtUtc,readyAtUtc,collectedAtUtc,paymentInstructions`. Payment contains method, status, amountDue and confirmedAtUtc; each order item contains persisted `productId,productName,quantity,unitPrice,lineTotal` snapshots, not current catalogue values. The detail does not expose collection address; a separate pickup endpoint exists but is not integrated here. Missing or another Buyer's order returns 404, unauthorized/forbidden 401/403, and a missing payment record 409. Supplier name is joined from the current Supplier record. List and detail filter by authenticated Buyer user ID; active account and session checks are enforced by authentication middleware. The UI displays payment and fulfillment states without invoking payment, cancellation or pickup mutations. No Buyer cancellation operation was found in the merged controller.

Payment state is AwaitingPayment or PaymentConfirmed; method is OnlinePaymentAndCollect or PayOnCollection; payment status is Unpaid, PendingSupplierVerification or Paid. Fulfillment progress is a separate server-derived state. Checkout can return several Supplier orders; each confirmed returned ID links to its detail. Neither history nor detail exposes checkoutKey, and history filters do not provide checkout-key correlation. Therefore matching by amount/time is not authoritative: order history does not clear an uncertain checkout marker. **A backend checkout-outcome lookup by idempotency key is a high-priority release requirement.** Existing Supplier category-assignment and product concurrency, Buyer profile concurrency and cart ETag/idempotency gaps remain.

### Phase 08C Supplier order audit (backend origin/develop c9f7057)

`GET /api/supplier/orders` accepts page >=1, pageSize 1–100, optional nonempty orderId GUID, orderPaymentState, paymentMethod and paymentStatus. It returns `{items,page,pageSize,totalCount,totalPages}` sorted by order ID. Each SupplierOrderSummary contains `orderId,total,currency,orderPaymentState,paymentMethod,paymentStatus,createdAtUtc,fulfillmentProgress,preparingAtUtc,readyAtUtc,collectedAtUtc`; payment status and timestamps may be null. It contains neither Buyer identity nor item snapshots. Supplier identity is resolved from the account with token version, active account, lockout and approval checks; the repository filters by Supplier ID. Invalid queries return 400 ValidationProblemDetails, missing/ineligible account 401, forbidden role 403, unavailable database 503 and unexpected failure 500. The Supplier dashboard reuses page=1/pageSize=1 totalCount; it does not calculate revenue.

`PUT /api/supplier/orders/{orderId}/progress` accepts exactly `{progress:"Preparing"}` and returns 200 `{orderId,fulfillmentProgress:"Preparing",preparingAtUtc}`. The server requires a nonempty ID, approved active Supplier with valid role/session/token and owned order. It permits Received to Preparing and treats Preparing as already applied; unknown pickup history, inconsistent payment record or already ready/collected state returns 409 ProblemDetails with code `PickupHistoryUnknown`, `PaymentRecordInconsistent` or `InvalidFulfillmentTransition`. It checks payment-record consistency but does not require Paid merely to start preparation. Invalid request returns 400, ineligible session/account 401, forbidden role 403, missing/foreign order 404, database unavailable 503, unexpected failure 500. The transaction uses serializable isolation and locks the order and account-related reads. The UI confirms the action, prevents duplicates, does not retry mutations, and requires an authoritative reload after uncertain or conflict outcomes.

No general Supplier order-detail operation was found; the Supplier UI does not call the Buyer detail endpoint or fabricate order lines or Buyer data. Separate pickup and payment operations are not integrated here. The Supplier shell now projects guarded routed pages; unintegrated inventory, payments and promotions are shown as unavailable, and the unsupported order-detail route is a non-mutating explanation. Session-bound snapshots prevent cross-account stale order display. **55 fully integrated, three partial and 19 other remaining** of 77.

### Phase 08D collection and pickup audit (backend origin/develop c9f7057)

Buyer-only `GET /api/orders/{orderId}/pickup` returns `{orderId,supplierBusinessName,orderPaymentState,payment:{method,status,amountDue,currency,confirmedAtUtc},pickupStatus,collectionLocation:{address,district}|null,instructions,eligibility:{canArriveForPickup,canConfirmCollection,reasonCodes},readyAtUtc,collectedAtUtc}`. The Buyer order page displays these returned values, including a location only when the backend supplies it. It returns 400 for empty GUID, 401/403 for authentication/role, 404 for missing or foreign order, 409 `PaymentRecordInconsistent`, 503 for dependency failure and 500 for unexpected error. Ownership is derived from the authenticated Buyer.

Supplier-only `PUT /api/supplier/orders/{orderId}/pickup/ready` and `/pickup/confirm` require empty bodies and return `{orderId,pickupStatus,readyAtUtc,collectedAtUtc}`. They recheck active approved Supplier identity and ownership under a serializable transaction. Already-applied transitions are idempotent. Ready requires known pickup history, consistent payment record, collection address/district, and Paid status for online payment; pay-on-collection may be marked ready while Unpaid. Confirm requires a ready order, consistent payment and Paid status for either method. 400 denotes invalid ID/body, 401/403 authentication/eligibility, 404 missing/foreign order, 409 includes `PickupHistoryUnknown`, `PaymentRecordInconsistent`, `LocationUnavailable`, `NotReady` or `PaymentRequired`, and 503/500 report dependency/unexpected failures. The UI confirms transitions, prevents duplicate writes and requires a list reload after failures or uncertain outcomes. Preparing remains a separate previously integrated action and does not itself require Paid status.

No pickup-code generation, retrieval, expiry, attempt limit, reuse restriction or verification contract exists in this merged source. Supplier confirmation is therefore classified partial: the backend and UI cannot independently verify the collector's identity or a code, and Supplier order detail/Buyer identity are unavailable. This is a production security limitation, not a claim of verified handover. `PUT /api/supplier/collection-information` replaces address (required, <=500), district (required, <=100), optional instructions (<=1000), and requires confirmation that the location is actual. It returns the replacement plus attestation timestamp, but no matching GET exists. It remains unintegrated to avoid overwriting unknown stored values. No pickup code is stored, transmitted or logged by the frontend.

Two operations are newly fully integrated and one is partial: **57 fully integrated, four partial and 16 other remaining** of 77. Existing checkout-outcome lookup, Supplier category-assignment, product and Buyer concurrency, cart ETag/idempotency and three partial Admin moderation requirements remain.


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
