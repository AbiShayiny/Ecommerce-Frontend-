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
