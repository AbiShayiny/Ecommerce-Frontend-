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

## Phase 11A — source reconciliation evidence (partial audit)

Audited frontend `26f986732bce74524d9744840e151962d172f417` (`feature/api-integration-reconciliation`, equal to local `origin/develop`) and merged backend `c9f70572949a533c79aedcdc0d52dfb12a3ec1c6`. Backend working branch HEAD was `389b337009815e55a1240c8a8942402956aa89bd`, with 25 modified generated files; it was not changed. Both frontend Phase 09 (`8a74791`) and Phase 10 (`bbc27f4`) are ancestors of `origin/develop`. These are local remote-tracking references, not a fresh network fetch.

Independently reconstructed controller routes from the merged commit: 77 HTTP attributes, 77 unique normalized method/route pairs, and exactly the same 77 pairs as the inventory headings above (no additions, removals or duplicate normalized pairs). Route constraints such as `:guid`, `:int` and `:long` were removed for comparison only; the original controller attributes remain authoritative. `Program.cs` maps controllers; `/authenticated` and `/admin` are separately mapped inside the isolated JWT self-verification host and excluded, as are Swagger and framework behavior. The pair comparison does not establish a complete independent verification of every request/response contract, owner check, frontend consumer or test. The old frontend annotations below are historical; consult the later roadmap, including its Phase 11A note, before using them.

Important frontend finding: `GET /api/admin/orders` is not integrated. The Admin orders route uses `OrderService`, backed by `MOCK_ORDERS`, and its status changes affect only the in-memory signal. Connect the read-only Admin order API in a later implementation phase; do not represent the mock status control as a backend capability. `PUT /api/supplier/orders/{orderId}/pickup/confirm` has implementation but its injection-token default is false and no non-test override was found. Its production gate must remain disabled until secure handover verification exists. This evidence supports classifying it as implemented but gated under the requested taxonomy rather than partial.

The prior accepted frontend evidence is historical: 351 tests across 74 files passed and the production build passed with 11 existing stylesheet budget warnings. No tests, build, live requests, or browser checks were run during this partial audit.

## Phase 11A.1 â€” operation evidence completion checklist

The checklist identifies outstanding work; route enumeration alone is not a completed audit. All operations below still require a consolidated, verified action/contract/authorization, reachable-consumer, gate and meaningful-test trace before this phase can pass. Targeted findings elsewhere in this document and the integration record are partial evidence, not completion of every required field.

| Operation | Evidence status |
|---|---|
| `GET /api/admin/categories` | `Ecommerce.API/Controllers/Category/AdminCategoriesController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `POST /api/admin/categories` | `Ecommerce.API/Controllers/Category/AdminCategoriesController.cs::Create`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/categories/{id}` | `Ecommerce.API/Controllers/Category/AdminCategoriesController.cs::Get`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/admin/categories/{id}` | `Ecommerce.API/Controllers/Category/AdminCategoriesController.cs::Update`; remaining contract, consumer and test trace incomplete. |
| `PATCH /api/admin/categories/{id}/deactivate` | `Ecommerce.API/Controllers/Category/AdminCategoriesController.cs::Deactivate`; remaining contract, consumer and test trace incomplete. |
| `PATCH /api/admin/categories/{id}/reactivate` | `Ecommerce.API/Controllers/Category/AdminCategoriesController.cs::Reactivate`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/orders` | `Ecommerce.API/Controllers/Admin/AdminOrdersController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/products/images/pending` | `Ecommerce.API/Controllers/Admin/AdminPendingProductImagesController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/admin/products/{productId}/images/{imageId}/moderation-status` | `Ecommerce.API/Controllers/Admin/AdminProductImageModerationController.cs::Moderate`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/products/{productId}/images/{imageId}` | `Ecommerce.API/Controllers/Admin/AdminProductImagePreviewController.cs::Preview`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/admin/products/{productId}/moderation-status` | `Ecommerce.API/Controllers/Admin/AdminProductsController.cs::SetModerationStatus`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/profile` | `Ecommerce.API/Controllers/Admin/AdminProfileController.cs::Get`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/admin/profile` | `Ecommerce.API/Controllers/Admin/AdminProfileController.cs::Put`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/suppliers` | `Ecommerce.API/Controllers/Supplier/AdminSuppliersController.cs::GetAll`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/suppliers/{id}` | `Ecommerce.API/Controllers/Supplier/AdminSuppliersController.cs::GetById`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/suppliers/{id}/documents/{documentType}` | `Ecommerce.API/Controllers/Supplier/AdminSuppliersController.cs::GetIdentityDocument`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/suppliers/pending` | `Ecommerce.API/Controllers/Supplier/AdminSuppliersController.cs::GetPending`; remaining contract, consumer and test trace incomplete. |
| `POST /api/admin/suppliers/{id}/approve` | `Ecommerce.API/Controllers/Supplier/AdminSuppliersController.cs::Approve`; remaining contract, consumer and test trace incomplete. |
| `POST /api/admin/suppliers/{id}/reject` | `Ecommerce.API/Controllers/Supplier/AdminSuppliersController.cs::Reject`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/admin/suppliers/{supplierId}/approval-status` | `Ecommerce.API/Controllers/Admin/AdminSuppliersController.cs::SetApprovalStatus`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/users` | `Ecommerce.API/Controllers/Admin/AdminUsersController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `GET /api/admin/users/{userId}` | `Ecommerce.API/Controllers/Admin/AdminUsersController.cs::GetById`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/admin/users/{userId}/account-status` | `Ecommerce.API/Controllers/Admin/AdminUsersController.cs::SetAccountStatus`; remaining contract, consumer and test trace incomplete. |
| `POST /api/assistant/conversations` | `Ecommerce.API/Controllers/Chatbot/AssistantConversationsController.cs::Create`; remaining contract, consumer and test trace incomplete. |
| `GET /api/assistant/conversations/{conversationId}` | `Ecommerce.API/Controllers/Chatbot/AssistantConversationsController.cs::GetHistory`; remaining contract, consumer and test trace incomplete. |
| `POST /api/assistant/conversations/{conversationId}/messages` | `Ecommerce.API/Controllers/Chatbot/AssistantMessagesController.cs::Submit`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/password-reset` | `Ecommerce.API/Controllers/Auth/AuthController.cs::RequestPasswordReset`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/password-reset/confirm` | `Ecommerce.API/Controllers/Auth/AuthController.cs::ConfirmPasswordReset`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/login` | `Ecommerce.API/Controllers/Auth/AuthController.cs::Login`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/refresh` | `Ecommerce.API/Controllers/Auth/AuthController.cs::Refresh`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/logout` | `Ecommerce.API/Controllers/Auth/AuthController.cs::Logout`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/register/buyer` | `Ecommerce.API/Controllers/Auth/AuthController.cs::RegisterBuyer`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/google/sign-in` | `Ecommerce.API/Controllers/Auth/AuthController.cs::GoogleSignIn`; remaining contract, consumer and test trace incomplete. |
| `POST /api/auth/google/challenge` | `Ecommerce.API/Controllers/Auth/AuthController.cs::CreateGoogleChallenge`; remaining contract, consumer and test trace incomplete. |
| `GET /api/buyer/profile` | `Ecommerce.API/Controllers/Buyer/BuyerProfileController.cs::Get`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/buyer/profile` | `Ecommerce.API/Controllers/Buyer/BuyerProfileController.cs::Replace`; remaining contract, consumer and test trace incomplete. |
| `GET /api/cart` | `Ecommerce.API/Controllers/Cart/CartController.cs::View`; remaining contract, consumer and test trace incomplete. |
| `POST /api/cart/items` | `Ecommerce.API/Controllers/Cart/CartController.cs::AddItem`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/cart/items/{productId}` | `Ecommerce.API/Controllers/Cart/CartController.cs::UpdateItem`; remaining contract, consumer and test trace incomplete. |
| `DELETE /api/cart/items/{productId}` | `Ecommerce.API/Controllers/Cart/CartController.cs::RemoveItem`; remaining contract, consumer and test trace incomplete. |
| `GET /api/categories` | `Ecommerce.API/Controllers/Category/CategoriesController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `POST /api/checkout` | `Ecommerce.API/Controllers/Cart/CheckoutController.cs::Checkout`; remaining contract, consumer and test trace incomplete. |
| `GET /api/notifications` | `Ecommerce.API/Controllers/Notification/NotificationsController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/notifications/{notificationId}/read` | `Ecommerce.API/Controllers/Notification/NotificationsController.cs::MarkAsRead`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/orders/{orderId}/payment/submission` | `Ecommerce.API/Controllers/Payment/OrderPaymentsController.cs::Submit`; remaining contract, consumer and test trace incomplete. |
| `POST /api/supplier/orders/{orderId}/payment/confirm` | `Ecommerce.API/Controllers/Payment/OrderPaymentsController.cs::Confirm`; remaining contract, consumer and test trace incomplete. |
| `POST /api/orders/{orderId}/review` | `Ecommerce.API/Controllers/Review/OrderReviewsController.cs::Create`; remaining contract, consumer and test trace incomplete. |
| `GET /api/orders` | `Ecommerce.API/Controllers/Order/OrdersController.cs::ListHistory`; remaining contract, consumer and test trace incomplete. |
| `GET /api/orders/{orderId}` | `Ecommerce.API/Controllers/Order/OrdersController.cs::GetDetails`; remaining contract, consumer and test trace incomplete. |
| `GET /api/orders/{orderId}/pickup` | `Ecommerce.API/Controllers/Pickup/PickupController.cs::Get`; remaining contract, consumer and test trace incomplete. |
| `GET /api/products/{productId}/reviews` | `Ecommerce.API/Controllers/Review/ProductReviewsController.cs::Get`; remaining contract, consumer and test trace incomplete. |
| `GET /api/products/{productId}` | `Ecommerce.API/Controllers/Product/ProductsController.cs::GetById`; remaining contract, consumer and test trace incomplete. |
| `GET /api/products/{productId}/images/{imageId}` | `Ecommerce.API/Controllers/Product/ProductsController.cs::GetImage`; remaining contract, consumer and test trace incomplete. |
| `GET /api/products` | `Ecommerce.API/Controllers/Product/ProductsController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/reviews/{reviewId}` | `Ecommerce.API/Controllers/Review/ReviewsController.cs::Update`; remaining contract, consumer and test trace incomplete. |
| `DELETE /api/reviews/{reviewId}` | `Ecommerce.API/Controllers/Review/ReviewsController.cs::Delete`; remaining contract, consumer and test trace incomplete. |
| `POST /api/supplier/login` | `Ecommerce.API/Controllers/Supplier/SupplierAuthController.cs::Login`; remaining contract, consumer and test trace incomplete. |
| `GET /api/supplier/categories` | `Ecommerce.API/Controllers/Supplier/SupplierCategoriesController.cs::Get`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/categories` | `Ecommerce.API/Controllers/Supplier/SupplierCategoriesController.cs::Replace`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/collection-information` | `Ecommerce.API/Controllers/Supplier/SupplierCollectionInformationController.cs::Replace`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/orders/{orderId}/progress` | `Ecommerce.API/Controllers/Supplier/SupplierOrderProgressController.cs::StartPreparing`; remaining contract, consumer and test trace incomplete. |
| `GET /api/supplier/orders` | `Ecommerce.API/Controllers/Supplier/SupplierOrdersController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/orders/{orderId}/pickup/ready` | `Ecommerce.API/Controllers/Pickup/SupplierPickupController.cs::MarkReady`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/orders/{orderId}/pickup/confirm` | `Ecommerce.API/Controllers/Pickup/SupplierPickupController.cs::ConfirmCollection`; remaining contract, consumer and test trace incomplete. |
| `POST /api/supplier/products/{productId}/images` | `Ecommerce.API/Controllers/Supplier/SupplierProductImagesController.cs::Upload`; remaining contract, consumer and test trace incomplete. |
| `DELETE /api/supplier/products/{productId}/images/{imageId}` | `Ecommerce.API/Controllers/Supplier/SupplierProductImagesController.cs::Delete`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/products/{productId}/images/order` | `Ecommerce.API/Controllers/Supplier/SupplierProductImagesController.cs::Reorder`; remaining contract, consumer and test trace incomplete. |
| `GET /api/supplier/products` | `Ecommerce.API/Controllers/Supplier/SupplierProductsController.cs::List`; remaining contract, consumer and test trace incomplete. |
| `POST /api/supplier/products` | `Ecommerce.API/Controllers/Supplier/SupplierProductsController.cs::Create`; remaining contract, consumer and test trace incomplete. |
| `GET /api/supplier/products/{productId}` | `Ecommerce.API/Controllers/Supplier/SupplierProductsController.cs::GetById`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/products/{productId}` | `Ecommerce.API/Controllers/Supplier/SupplierProductsController.cs::Update`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/products/{productId}/publish` | `Ecommerce.API/Controllers/Supplier/SupplierProductsController.cs::Publish`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/products/{productId}/deactivate` | `Ecommerce.API/Controllers/Supplier/SupplierProductsController.cs::Deactivate`; remaining contract, consumer and test trace incomplete. |
| `GET /api/supplier/profile` | `Ecommerce.API/Controllers/Supplier/SupplierProfileController.cs::Get`; remaining contract, consumer and test trace incomplete. |
| `PUT /api/supplier/profile` | `Ecommerce.API/Controllers/Supplier/SupplierProfileController.cs::Put`; remaining contract, consumer and test trace incomplete. |
| `POST /api/supplier/register` | `Ecommerce.API/Controllers/Supplier/SupplierRegistrationController.cs::Register`; remaining contract, consumer and test trace incomplete. |
| `POST /api/supplier/reapply` | `Ecommerce.API/Controllers/Supplier/SupplierRegistrationController.cs::Reapply`; remaining contract, consumer and test trace incomplete. |

## Phase 11A.2 — Admin route reachability

The Admin shell now projects `RouterOutlet` into its portal layout, restoring its guarded child pages. The previous layout had no outlet. `/admin` retains its login redirect; notifications is a separate guarded route. Admin orders is explicitly unavailable and its mock data and local-only mutations are hidden; `GET /api/admin/orders` remains unintegrated. The [20-operation reassessment](business-api-integration-roadmap.md#phase-11a2--admin-route-correction) records consumers, existing gates and regression evidence. The routed tests establish reachability, not complete contract verification. Conditional provisional accounting is 61 full / 7 partial / 9 other pending the independent 77-operation audit; Supplier collection confirmation remains gated. Full suite: 358 tests in 75 files; production build passed with 11 stylesheet budget warnings.

## Phase 11A.3 — Authentication evidence (in progress)

This section supplements the historical inventory, whose original frontend annotations are stale. Source baseline is Backend Git tree `c9f70572949a533c79aedcdc0d52dfb12a3ec1c6`; no Backend working-tree source was used. Exact in-scope operations are the following 11; profile and category work is pending until this batch is complete. The source contract and validator excerpts in the individual inventory entries remain applicable, subject to the qualifications below. The review is not live acceptance.

Shared frontend evidence: `src/app/core/api/authentication-api.ts` defines anonymous calls and response models; `auth.service.ts` orchestrates sessions; `api-auth.interceptor.ts` confines the in-memory access token to the configured API, and retries only safe reads after refresh. `api-url.ts` constrains origin/path. `authentication-api.spec.ts` verifies credential/CSRF flags, no bearer on anonymous calls, multipart and no mutation retry; `auth-session.spec.ts` covers session handling. The Admin, Buyer and Supplier login specs cover their respective UI roles. Browser Web Locks, BroadcastChannel and localStorage coordination are required; unavailable coordination or an uncertain cookie operation fails closed. A generation fence and cross-tab invalidation clear stale state; login clears an old cookie before switching accounts. Session calls require HTTPS, a single configured `AuthSession:AllowedOrigin` and `X-CSRF-Protection: 1` (`AuthSessionHttpPolicy.cs`). The `__Host-refresh` cookie is Secure, HttpOnly, SameSite Strict, Path `/`; refresh rotates a single-use credential and logout revokes and clears it. These cookie operations use credentials. Server account/session state and role remain authoritative. Password creation is 8–128 characters (`Domain/Constants/PasswordPolicy.cs` and frontend `registration-validation.ts`); ordinary login does not impose the new-password minimum. Tests are mocked; cross-browser and live origin/cookie acceptance remain pending.

| Operation | Backend action and contract | Frontend consumer, tests and provisional classification |
|---|---|---|
| `POST /api/auth/register/buyer` | `Controllers/Auth/AuthController.cs::RegisterBuyer`; `RegisterBuyerRequest`: required name, email, phone, password/confirmation, address, district; DataAnnotations and password bounds; `201 RegistrationResponse`, 400/409/500. Anonymous; server assigns Buyer. | `shared/components/google-signin-modal/buyer-registration.ts`; `buyer-registration.spec.ts` covers bounds, validation, duplicate/uncertain outcomes. Fully integrated provisionally; no automatic login, live registration unverified. |
| `POST /api/supplier/register` | `Controllers/Supplier/SupplierRegistrationController.cs::Register`; multipart `RegisterSupplierRequest`, eligible category IDs, business/contact/identity fields and distinct NIC JPEG/PNG images up to 5 MiB each; 12 MiB request limit, `RegisterSupplierRequestValidator`; HTTPS; `201 RegisterSupplierResponse`, 400/409/429/500/503. Anonymous; approval remains pending. | `features/supplier/pages/register/register.ts`, `/supplier/register`; `register.spec.ts`; fully integrated provisionally. Requires operational private storage and scanning; no live uploads performed. |
| `POST /api/supplier/reapply` | `SupplierRegistrationController.cs::Reapply`; multipart `ReapplySupplierRequest`, account email/password, application fields/category IDs and optional replacement NIC images, validated by `ReapplySupplierRequestValidator`; HTTPS, eligible rejected account and reusable/replacement documents; `200 SupplierReapplicationResponse`, 400/401/403/409/429/503. | Supplier registration page at `/supplier/reapply`; `register.spec.ts`; fully integrated provisionally. Credentials are not a bearer session; document/storage/scanning acceptance remains pending. |
| `POST /api/auth/login` | `AuthController.cs::Login`; JSON `LoginRequest` email/password, service credential and account eligibility checks; `200 LoginResponse` plus refresh cookie, 400/401/403/429/500. Anonymous; eligible Admin, Buyer or approved Supplier. HTTPS, trusted origin/CSRF and session dependencies above. | `AuthenticationApi.login`, `AuthService.loginDetailed`, Buyer modal and Admin login; `authentication-api.spec.ts`, `auth-session.spec.ts`, Buyer/Admin login specs. Fully integrated provisionally; roles are verified before accepting response. |
| `POST /api/supplier/login` | `Controllers/Supplier/SupplierAuthController.cs::Login`; JSON `LoginRequest`, approved active Supplier credential checks; `200 LoginResponse` plus cookie; 400/401/403 pending/rejected/429/500. Anonymous; HTTPS and trusted session policy. | `AuthenticationApi.supplierLogin`, `AuthService.loginDetailed`, Supplier login page; `supplier/pages/login/login.spec.ts`, session and transport specs. Fully integrated provisionally; approval and server checks remain authoritative. |
| `POST /api/auth/refresh` | `AuthController.cs::Refresh`; no body, trusted origin/CSRF and HTTPS; refresh cookie is rotated, reuse rejected; `200 LoginResponse`, 400/401/403/429/500. Anonymous cookie endpoint; active current session required. | `AuthService.initialize`/`refresh`, guards and interceptor; session/transport/guard specs. Fully integrated provisionally; Web Locks, channel and storage required. |
| `POST /api/auth/logout` | `AuthController.cs::Logout`; no body, trusted HTTPS origin/CSRF, cookie revocation and deletion; 204, 400/403/429/500. Anonymous cookie endpoint; no role requirement. | Portal sign-out actions call `AuthService.logout`; session and transport specs. Fully integrated provisionally; uncertain server outcome is reported and blocks further cookie work. |
| `POST /api/auth/password-reset` | `AuthController.cs::RequestPasswordReset`; JSON `PasswordResetRequest` email, valid single address max 256; HTTPS and rate limit; generic `200 PasswordResetResponse`, 400/429. Anonymous, non-enumerating response; SMTP controls delivery. | `features/password-reset/forgot-password.ts`, `/forgot-password`; `forgot-password.spec.ts`, `authentication-api.spec.ts`; fully integrated provisionally. Generic success is not proof mail was sent. |
| `POST /api/auth/password-reset/confirm` | `AuthController.cs::ConfirmPasswordReset`; JSON email, token, new password and matching confirmation, `PasswordResetConfirmRequestValidator`; HTTPS/rate limit; `200 PasswordResetConfirmResponse`, 400/429/500. Anonymous; valid short-lived one-use token and eligible account required; successful reset invalidates prior sessions. | `reset-password.ts`, `reset-link.ts`; reset/link/transport specs cover validation, URL scrubbing and one-time capture. Fully integrated provisionally; email delivery and live reset unverified. |
| `POST /api/auth/google/challenge` | `AuthController.cs::CreateGoogleChallenge`; no body, HTTPS and `GoogleAuth:AllowedOrigin`; `200 GoogleChallengeResponse` nonce/expiry and challenge cookie, 400/403/429/500. Anonymous; Google configuration required. | No `AuthenticationApi` method or functional challenge consumer; Google UI is unavailable (`AuthService.signInBuyerWithGoogle` is a no-op). No frontend challenge test. **Not integrated**, rather than merely configuration-gated; backend setup and frontend workflow both required. |
| `POST /api/auth/google/sign-in` | `AuthController.cs::GoogleSignIn`; JSON `GoogleLoginRequest.credential`, browser challenge binding, HTTPS and configured Google origin; `200 LoginResponse` and refresh cookie, 400/401/403/429/500. Anonymous; valid external Google identity and eligible Buyer account required. | No `AuthenticationApi` method or functional Google sign-in consumer; no frontend sign-in test. **Not integrated**; Google setup and a tested frontend/session flow are required. |

Initial checkpoint before completing authentication verification: profiles 0/6 and categories 0/9. The preceding Google labels refine the historical “blocked: unconfigured” explanation: the effective absence of frontend transport and consumer is independently confirmed. Aggregate other-remaining count does not change.

Authentication evidence completion: **11/11 operations** are individually audit-complete for this bounded source review; “provisional” in the rows reflects production/live-verification limits, not missing fields. `Infrastructure/Data/AuthSessionService.cs` rechecks exactly one role, active/unlocked status and approved Supplier eligibility on session creation and rotation; refresh-token reuse revokes the session. The reset request additionally requires an enabled email sender, trusted configured frontend reset URL, a matching active password-bearing account and exactly one supported role (`PasswordResetRequestService.cs`); otherwise it returns the same generic response. `SupplierApplicationFieldsValidator.cs` supplies the shared multipart field requirements and positive IDs; server eligibility and document checks remain authoritative. `auth-session.spec.ts` covers rotation coordination, wrong-role responses, uncertain logout, account switches and unavailable browser locks; Supplier registration tests cover synthetic files, category IDs, reapplication and uncertain responses. Backend source contains password-reset integration tests and Supplier registration/reapplication tests; they were not run in this documentation-only phase. Google operations have no frontend operation-specific tests because their transports and flows are absent. No live service calls were made.

## Phase 11A.3 — Profile evidence

All six profile operations require a current bearer session, role-specific authorization and active account. Backend controllers identify the current caller, not a client-supplied owner; Supplier also requires approval. The frontend interceptor attaches the in-memory bearer token only to configured API requests. Database availability and deployment authentication/CORS configuration are dependencies. No separate frontend feature flag suppresses these pages. HTTP statuses listed are significant controller outcomes, not an exhaustive middleware list. DTO definitions and validator names below are in `Ecommerce.API/Application`; controller paths are relative to `Ecommerce.API/Controllers`. Existing historical frontend labels in individual entries are superseded here.

| Operation | Controller/action; input and response | Consumer, evidence and classification |
|---|---|---|
| `GET /api/buyer/profile` | `Buyer/BuyerProfileController.cs::Get`; no input; `BuyerProfileResponse` nullable fullName, email, phone, address, district; 200/401/403/404/500/503. Buyer owns profile. | `BuyerProfileApi.get`, Buyer profile route and `AccountProfileService`; `buyer/pages/profile/profile.spec.ts`, `account-profile.service.spec.ts`. **Fully integrated**; incomplete fields permitted; live test pending. |
| `PUT /api/buyer/profile` | `BuyerProfileController.cs::Replace`; `UpdateBuyerProfileRequest` requires trimmed fullName ≤200, valid phone ≤32, address ≤500, district ≤100; unknown fields rejected; `BuyerProfileResponse`, 200/400/401/403/404/415/500/503. Email is immutable. | `BuyerProfileApi.update`, Buyer profile page; profile spec covers confirmation, authoritative reload, validation and account switch. **Fully integrated** with known concurrency limitation: no ETag/version, concurrent edits can overwrite. |
| `GET /api/supplier/profile` | `Supplier/SupplierProfileController.cs::Get`; no body; `SupplierProfileResponse` businessName, ownerContactName, phone, district, companyDescription, businessOfficialMail, businessAddress, cityOrTown, ownerResidentialAddress; returns strong ETag; 200/401/403/404. Current approved Supplier. | `SupplierProfileApi.get`, Supplier profile page and shared account summary; Supplier profile and account-summary specs. **Fully integrated**; CORS must expose ETag, live verification pending. |
| `PUT /api/supplier/profile` | `SupplierProfileController.cs::Put`; `UpdateSupplierProfileRequest` phone ≤32, district ≤100, description ≤2000, business email ≤254, address/residential address ≤500, city ≤100; required except description, unknown/protected fields rejected by `UpdateSupplierProfileRequestValidator`. Exactly one strong 8-byte base64 `If-Match`; response `SupplierProfileResponse` plus new ETag, 200/400/401/403/404/412/428. Business and owner names are not editable. | `SupplierProfileApi.update`, Supplier profile page; Supplier profile spec covers ETag, 412/428 handling, reload and stale replies. **Partially integrated** because the confirmed same-role account-switch dispatch race below remains. Success invalidates summary and reloads authoritative data. |
| `GET /api/admin/profile` | `Admin/AdminProfileController.cs::Get`; no input; `AdminProfileResponse` userId, email, phoneNumber, role, isActive; 200/401/403/500/503. Current active Admin. | `AdminProfileApi.get`, routed Admin profile and `AccountProfileService`; Admin profile/account-summary specs and `admin-routing.spec.ts`. **Fully integrated**; matching identity/role/active status checked. |
| `PUT /api/admin/profile` | `AdminProfileController.cs::Put`; JSON `UpdateAdminProfileRequest.phoneNumber`, explicit null removes; nonblank valid phone ≤32, unknown fields rejected; current authenticated session checked; `AdminProfileResponse`, 200/400/401/403/409/415/500/503. | `AdminProfileApi.update`, routed Admin profile; Admin profile and routing specs cover update/removal, confirmation, refresh and stale response. **Partially integrated**: its pre-dispatch account-switch race is described below; server concurrency conflict requires reload. |

**Confirmed defect — same-role account switch before effect runs (high):** `src/app/features/supplier/pages/profile/profile.ts` `save()` checks current Supplier role and a stored ETag but does not bind the loaded profile/confirmation to the session generation before dispatch. If account A's save is confirmed and the session changes to Supplier B before the reactive reset effect runs, the stale A payload and ETag can be submitted with B's bearer token. A different row version normally rejects it, but matching row versions are possible; response generation checks happen after dispatch. The same source's `saveCategories()` lacks a generation-bound loaded selection and confirmation, affecting `PUT /api/supplier/categories`; the category reassessment below records its classification. `src/app/features/admin/pages/profile/profile.ts` `save()` similarly checks role but does not compare its loaded profile or confirmation with the current session before dispatch. A same-role switch can therefore submit the old phone or removal for the newly authenticated Admin; response checks cannot undo a dispatched mutation. This affects `PUT /api/admin/profile` and is high severity. Recommended correction: bind each loaded snapshot and confirmation to session version, check it synchronously immediately before dispatch, and add same-role switch regression tests. No implementation was changed in this audit. Buyer profile already performs such a pre-dispatch version check. This is a source-level race analysis; no live mutation was performed.

Profile evidence complete: **6/6**. Collection-information replacement is a separate inventory operation and was excluded. Historical suite/build results are not live acceptance.

## Phase 11A.3 — Categories evidence

All protected operations require a current bearer session, active eligible account and indicated role; Supplier operations resolve the caller's own approved Supplier identity. Public GET is anonymous. The Admin routes are reachable through the restored shell; `admin-routing.spec.ts` verifies the page renders. There is no separate frontend feature flag. Backend database and configured authentication/CORS are deployment dependencies. `CategoryResponse` contains id, code, name, description, parentId/parentCategoryId and isActive; Admin responses also include base64 rowVersion. The public service emits only active Electronics-rooted paths; Supplier-selectable IDs must be active children of active parents under the active Electronics root. Existing mounted public views do not automatically refresh after Admin changes. Supplier replacement enforces eligible category IDs in its own serializable transaction; this is not evidence that product writes enforce Supplier assignment. The existing descendant-depth enforcement gap on moving a branch remains.

| Operation | Backend action, input and significant response | Consumer, tests, classification and limits |
|---|---|---|
| `GET /api/categories` | `Controllers/Category/CategoriesController.cs::List`; no input; 200 array `CategoryResponse`; public. | `core/api/public-categories.service.ts`; Buyer home, navigation and category pages, Supplier registration/profile; Buyer categories, navigation and Supplier register specs cover mocked consumption. **Fully integrated**; no live acceptance. |
| `GET /api/supplier/categories` | `Controllers/Supplier/SupplierCategoriesController.cs::Get`; no input; 200 `SupplierCategoryResponse {categoryIds}`, 401/403. Current Supplier only. | `SupplierProfileApi.categories`, Supplier profile and dashboard; Supplier profile spec covers assigned IDs and account switch. **Fully integrated**; selection may include currently unavailable IDs. |
| `PUT /api/supplier/categories` | `SupplierCategoriesController.cs::Replace`; `ReplaceSupplierCategoriesRequest {categoryIds}`, non-null positive IDs, empty allowed, duplicates deduplicated, eligibility checked; 200 empty, 400/401/403. | `SupplierProfileApi.replaceCategories`, Supplier profile; Supplier profile spec covers replacement and empty selection. **Partially integrated** due to the pre-dispatch same-role account-switch race described in the profile evidence; no version precondition on the replacement. |
| `GET /api/admin/categories` | `Controllers/Category/AdminCategoriesController.cs::List`; no input; 200 array `CategoryResponse`, 401/403. Admin sees active and inactive rows. | `AdminCategoriesApi.list`, routed Admin categories page; `categories.spec.ts` tests hierarchy and loading. **Fully integrated**. |
| `GET /api/admin/categories/{id}` | `AdminCategoriesController.cs::Get`; integer path ID; 200 `CategoryResponse`, 401/403/404. | `AdminCategoriesApi.detail`, selected category details; `categories.spec.ts` tests detail and stale response. **Fully integrated**. |
| `POST /api/admin/categories` | `AdminCategoriesController.cs::Create`; `CreateCategoryRequest` name required ≤200, optional slug code ≤64 and valid pattern, description ≤2000, positive optional parent; hierarchy/unique name and code checked; 201 `CategoryResponse`, 400/401/403/409/503. | `AdminCategoriesApi.create`, routed Admin categories editor; category spec tests payload, hierarchy and duplicate submission. **Partially integrated** due to the same-role switch dispatch race below. |
| `PUT /api/admin/categories/{id}` | `AdminCategoriesController.cs::Update`; integer ID and `UpdateCategoryRequest` name ≤200, description ≤2000, parent, isActive and 8-byte rowVersion; immutable code, hierarchy and uniqueness checks; 200 `CategoryResponse`, 400/401/403/404/409/503. | `AdminCategoriesApi.update`, selected editor; category spec verifies fetched rowVersion and conflict. **Partially integrated** due to same-role switch dispatch race; rowVersion protects stale category data, not actor identity. |
| `PATCH /api/admin/categories/{id}/deactivate` | `AdminCategoriesController.cs::Deactivate`; integer ID, no body; 200 `CategoryResponse`, 400/401/403/404/409/503; Electronics root cannot be deactivated. | `AdminCategoriesApi.deactivate`, category confirmation; category spec covers state and root restrictions. **Partially integrated** due to same-role switch dispatch race; no request rowVersion. |
| `PATCH /api/admin/categories/{id}/reactivate` | `AdminCategoriesController.cs::Reactivate`; integer ID, no body; 200 `CategoryResponse`, 400/401/403/404/409/503; active eligible parent required. | `AdminCategoriesApi.reactivate`, category confirmation; category spec covers success and invalid parent. **Partially integrated** due to same-role switch dispatch race; no request rowVersion. |

**Source-level dispatch defect (high):** `src/app/features/admin/pages/categories/categories.ts::submit` checks the current Admin role but does not synchronously bind the loaded category, editor and confirmation to the session generation that created them. A same-role account change before the scheduled reset effect can dispatch a previously confirmed create/update/status action under the new Admin's token. Existing response-generation checks discard stale responses only after dispatch; rowVersion checks category state, not identity. Add a pre-dispatch session-generation binding for loaded state and confirmation and a same-role account-switch regression test. No application change or live mutation was made in this audit. The analogous Supplier category defect is recorded above.

Category evidence complete: **9/9**. This source review does not establish runtime acceptance, backend product-assignment enforcement or correction of the documented hierarchy depth gap.

## Phase 11A.3.1 — Session mutation isolation correction

The seven Phase 11A.3 partial classifications are superseded by this targeted correction. A same-role session change could occur before reset effects ran; the old handlers checked role at dispatch and fenced only the later response. Synthetic mocked tests reproduced six failing cases covering all seven mutation operations before correction.

`src/app/features/supplier/pages/profile/profile.ts` now records the originating session generation for loaded profile and category data and for each confirmation. `prepareCategories()` requires a current loaded assignment and replaces the prior direct confirmation toggle in `profile.html`; selection changes invalidate confirmation. Profile and category dispatch check both loaded-data and confirmation authority synchronously. Supplier profile retains the original strong ETag and `If-Match`, fails closed on 412/428 or uncertain failure, and reloads the authoritative profile after success. Supplier category replacement semantics are unchanged.

`src/app/features/admin/pages/profile/profile.ts` binds the loaded matching Admin profile and phone confirmation to their session generation. `src/app/features/admin/pages/categories/categories.ts` binds the loaded list, selected detail and confirmation to their generation. Create, edit and status dispatch require the applicable current data and confirmation. Existing rowVersion, hierarchy, active-state and confirmation rules remain. Each component avoids clearing drafts when a refresh retains the same session generation; logout, account change or a newly established session invalidates old authority. Existing request-generation and session checks reject old mutation responses without success messages or reconciliation under the new account. No mutation is automatically retried.

| Corrected operation | Regression evidence | Classification |
|---|---|---|
| `PUT /api/supplier/profile` | Supplier profile spec: stale confirmation before effect, same-session refresh, strong ETag/412 and old in-flight response | Fully integrated |
| `PUT /api/admin/profile` | Admin profile spec: same-role switch before effect, same-account new session, refresh and late response | Fully integrated |
| `PUT /api/supplier/categories` | Supplier profile spec: stale confirmation, absent loaded data and old in-flight response | Fully integrated |
| `POST /api/admin/categories` | Admin categories spec: same-role switch before effect; current session and refresh | Fully integrated |
| `PUT /api/admin/categories/{id}` | Admin categories spec: same-role switch before effect and rowVersion/conflict | Fully integrated |
| `PATCH /api/admin/categories/{id}/deactivate` | Admin categories spec: same-role switch before effect, state and late response | Fully integrated |
| `PATCH /api/admin/categories/{id}/reactivate` | Admin categories spec: same-role switch before effect and hierarchy/state rules | Fully integrated |

Focused Supplier/Admin profile, Admin category, session and routed Admin tests: **54 passed across 5 files**. Full frontend suite: **369 passed across 75 files**, with jsdom canvas-not-implemented messages. Production build passed with **11 existing stylesheet budget warnings**. No live mutations or manual browser tests were performed.

The audited batch is now **24 full / 0 partial / 2 other**, 26/77 audited; the remaining 51 operations are pending. Conditional provisional overall accounting is **61 full / 7 partial / 9 other**, contingent on the remaining audit. This frontend correction does not provide Buyer profile concurrency, Supplier category replacement preconditions, category descendant-depth or Supplier product-assignment enforcement. All earlier Backend release requirements and production gates remain in effect.

## Phase 11A.4 — Public product catalogue evidence

Audit scope verified against the merged inventory: three public product reads, six Supplier product operations, three Supplier image operations, four Admin moderation operations, three Admin user operations and seven Admin Supplier operations (26 total). Review results below are incremental; unlisted operations remain pending. Backend source is read from Git tree `c9f70572949a533c79aedcdc0d52dfb12a3ec1c6`. The historical frontend labels on individual inventory entries are superseded by the current evidence here. Each row below is audit-complete for source evidence, not live verification.

Common public context: `Ecommerce.API/Controllers/Product/ProductsController.cs` is anonymous; no bearer role or session is required, and no frontend feature gate was found. `ProductService` and `ProductRepository` enforce published and active moderation state, eligible active Electronics category path and an active, unlocked, approved Supplier with the correct role; detail images are approved images only. Database availability is required; image bytes additionally depend on product-image storage. `src/app/core/api/public-products.service.ts` contains transport and TypeScript models, uses anonymous request context for JSON, and validates integer IDs before constructing image URLs inside the configured API. Public detail uses the actual product route and ID, not the legacy mock detail component. No list-card image request is needed because summaries do not include image IDs. The historical 369-test suite and build were not rerun.

| Operation | Backend action, input and output | Frontend consumer, evidence, classification and limitation |
|---|---|---|
| `GET /api/products` | `ProductsController::List`; `ProductListQuery`: page >=1, pageSize 1–100, optional positive categoryId, bounded search <=100, nonnegative decimal(18,2) min/max in order, sort newest/priceAsc/priceDesc/nameAsc; duplicate query values rejected. `200 ProductPageResponse` contains items, page/pageSize/totalCount/totalPages; summaries have id, name, categoryId, price, isInStock, warrantyDurationMonths and createdAt. Significant errors 400/500/503. | `PublicProductsService.list`, Buyer products/category and home pages; `public-products.service.spec.ts` verifies supported parameters and anonymous transport. `products.ts` has loading, empty/error/retry and cancellation/current-query guards. **Fully integrated**; live catalogue and database acceptance pending. |
| `GET /api/products/{productId}` | `ProductsController::GetById`; positive int productId; `200 ProductDetailResponse` adds description, category, Supplier business name, specifications and approved image metadata; 400/404/500/503. | `PublicProductsService.detail`, routed `public-product-detail.ts`; `public-product-detail.spec.ts` verifies route ID, missing/error state, stale result and response-ID matching. `switchMap` cancels stale route reads. **Fully integrated**; no live acceptance. |
| `GET /api/products/{productId}/images/{imageId}` | `ProductsController::GetImage`; positive int IDs, product/image association and public visibility/approved image required; 200 JPEG/PNG with no-store and nosniff, 400/404/500/503. `PublicProductImageRetrievalService` uses protected storage behind the public visibility rule. | `PublicProductsService.imageUrl`, routed public detail gallery uses IDs from the detail response and an image fallback; `public-products.service.spec.ts` verifies API URL construction and `public-product-detail.spec.ts` exercises selection/fallback. **Fully integrated**; live storage acceptance and actual image decoding were not performed. |

Incremental progress: public catalogue **3/3**; other Phase 11A.4 modules remain in progress. Existing provisional overall accounting is not recalculated until all affected operations are assessed.

## Phase 11A.4 — Supplier product evidence

Each row below is audit-complete for source evidence. `Ecommerce.API/Controllers/Supplier/SupplierProductsController.cs` requires the Supplier role, current bearer session, active unlocked approved Supplier and backend-owned product resolution; no UI feature gate was found. Product persistence and the configured authentication/database services are required. `src/app/core/api/supplier-products-api.ts` supplies `SupplierProductsApi` and the request/response models; `supplier.routes.ts` routes the management pages. The create and edit UI reload assigned/public categories, but the backend product service does not fully enforce Supplier category assignment. It enforces active eligible category hierarchy. The service checks `expectedStockQuantity` on update, not a general product version; nonstock lost updates remain possible. There is no supported product deletion endpoint.

| Operation | Backend action, parameters, response and status | Actual consumer, test evidence and classification |
|---|---|---|
| `GET /api/supplier/products` | `SupplierProductsController::List`; `SupplierProductListQuery`: page>=1, pageSize 1–100, search <=100, positive category, decimal price bounds, sort, status/moderation, availability/inStock and date-range validation; `200 SupplierProductPageResponse` items/page/pageSize/totalCount/totalPages; 400/401/403/500/503. Owned records only. | `supplier/pages/products/products.ts` and Supplier dashboard; `product-create.spec.ts` covers filtering/pagination and stale list; dashboard spec covers bounded summaries. **Fully integrated**. |
| `GET /api/supplier/products/{productId}` | `::GetById`; positive int; `200 SupplierProductDetailResponse` with owned product, category, description, price, stock, warranty, status, suspension, specifications and image metadata; 400/401/403/404/500/503. | Supplier product detail and edit routes; `product-create.spec.ts`, `product-edit.spec.ts` cover owned detail, errors and stale responses. **Fully integrated**; no private Supplier image byte endpoint exists. |
| `POST /api/supplier/products` | `::Create`; `CreateProductRequest` JSON: required name <=200, description <=2000, eligible positive category, positive decimal(18,2) price, nonnegative stock, warranty 0–120, at most 50 unique specifications; `201 SupplierProductDetailResponse` draft; 400/401/403/415/500/503. | `product-create/product-create.ts`, confirmation, assignment recheck and duplicate/uncertain handling; `product-create.spec.ts` covers exact body, assignment and stale response. **Partially integrated**: same-role switch before reset can retain draft/confirmation; create captures the new version after the switch and can dispatch after its assignment recheck. No pre-dispatch loaded/confirmation session binding. |
| `PUT /api/supplier/products/{productId}` | `::Update`; positive ID and `UpdateProductRequest` with same validated fields as creation plus nonnegative `expectedStockQuantity`; `200 SupplierProductDetailResponse`, 400/401/403/404/409/415/500/503; owned active product and publication rules enforced. | `product-edit/product-edit.ts`, confirmation and category recheck; `product-edit.spec.ts` verifies DTO, expected stock, conflict and late responses. **Partially integrated**: same-role switch before reset can submit old confirmed draft under the new session after recheck; ownership may reject a foreign product but is not a frontend authority binding. |
| `PUT /api/supplier/products/{productId}/publish` | `::Publish`; positive ID, empty body; `200 SupplierProductStateResponse` id/status/moderationStatus; 400/401/403/404/409/500/503. Owned product, active eligible category and approved image required. | `product-detail/product-detail.ts`; `product-edit.spec.ts` checks confirmation, empty body, prerequisites and reload. **Partially integrated**: old same-role confirmation can dispatch before the reset effect; ownership is checked by the backend. |
| `PUT /api/supplier/products/{productId}/deactivate` | `::Deactivate`; positive ID, empty body; `200 SupplierProductStateResponse`, 400/401/403/404/409/500/503; owned published product required. | Same product detail and spec; **partially integrated** for the same pre-dispatch session-authority gap. |

Security finding (source-level, not reproduced in this documentation-only phase): `product-create.ts::create`, `product-edit.ts::save` and `product-detail.ts::save` retain confirmation/draft or loaded product without recording its originating session version. Their `valid()` checks protect later responses, but the captured version can already belong to a newly switched same-role session. Severity: high for cross-account action attribution; bind loaded data, drafts and confirmation to the originating session generation and recheck immediately before dispatch, then add same-role pre-effect regression tests. Ordinary refresh changes the session signal and currently resets form state even when generation is unchanged. Existing tests cover after-dispatch invalidation, not this before-effect case. No live write was made.

Incremental progress: Supplier products **6/6**; Phase 11A.4 cumulative **9/26**. Accounting remains provisional until the other affected operations are assessed.

## Phase 11A.4 — Supplier product images evidence

Each row below is audit-complete for source evidence. `Ecommerce.API/Controllers/Supplier/SupplierProductImagesController.cs` requires the Supplier role, current account/session and backend-validated ownership of an approved active Supplier's product. `src/app/core/api/supplier-product-images-api.ts` contains the transports and `supplier-products-api.ts` models image metadata. `product-images/product-images.ts` is mounted by the routed Supplier product detail. There is no independent frontend feature gate. Storage, image normalization and malware-scanning services are required for upload; production scanner/storage configuration and live acceptance remain outstanding. The backend has no Supplier private-image retrieval or primary-selection operation; the UI displays metadata and a temporary preview of the locally selected file only. The local object URL is revoked on replacement, cancellation, session effect and destruction. No real image was retrieved or uploaded during this audit.

| Operation | Backend action, request and response | UI, regression evidence, classification and limitation |
|---|---|---|
| `POST /api/supplier/products/{productId}/images` | `SupplierProductImagesController::Upload`; positive product ID; multipart exactly one `file`, 6 MiB request cap, image <=5 MiB, JPEG/PNG content validation/normalization and malware scan; <=5 images; `201 SupplierProductImageResponse`; 400/401/403/404/409/413/415/500/503. | `SupplierProductImagesApi.upload`, image component upload confirmation; `product-images.spec.ts` covers multipart, file limits, duplicate prevention, cleanup and parent refresh. **Partially integrated** due to session dispatch gap below. |
| `DELETE /api/supplier/products/{productId}/images/{imageId}` | `::Delete`; positive IDs and owned association; no body; 204, 400/401/403/404/409/500/503; published products must retain an approved image, primary handling is server controlled. | `SupplierProductImagesApi.delete`, image component confirmed delete; image spec covers last approved protection and duplicate submission. **Partially integrated** due to session dispatch gap below. |
| `PUT /api/supplier/products/{productId}/images/order` | `::Reorder`; positive product ID, JSON `ReorderProductImagesRequest {imageIds}` exact complete owned image set, <=5 unique IDs, 4 KiB limit; `200 SupplierProductImageResponse[]`, 400/401/403/404/409/415/500/503. | `SupplierProductImagesApi.reorder`, ordered metadata list and confirmation; image spec tests complete ID order and that reorder does not choose primary. **Partially integrated** due to session dispatch gap below. |

Security finding (source-level, not reproduced): `product-images/product-images.ts::submit` checks `canMutate` and current Supplier role, but neither the parent product input, local file/order, nor the decision is bound to the session generation that supplied it. A same-role switch before effects run may dispatch an old upload, delete or reorder under the new session; backend ownership remains authoritative but does not provide client actor binding. Severity high. Bind product input, file/order and confirmation to session generation and recheck before dispatch; add pre-effect same-role-switch tests. Existing response `valid` check prevents stale refresh or success after dispatch. Session-change cleanup relies on a scheduled effect, so immediate synchronous clearing of a local preview before that effect is not established. Same-session refresh can also clear drafts. Current tests cover cleanup after change detection, not the pre-effect interval.

Incremental progress: Supplier images **3/3**; Phase 11A.4 cumulative **12/26**.

## Phase 11A.4 — Admin product moderation evidence

Each row below is audit-complete for source evidence. Controllers under `Ecommerce.API/Controllers/Admin` require Admin authorization and a current active account/session; product image previews also depend on private storage. `src/app/core/api/admin-products-api.ts` contains the transports/models, and routed `features/admin/pages/products/products.ts` consumes them under the corrected Admin shell. No independent frontend feature gate was found. There is no general Admin product list or approved/rejected image discovery in the merged inventory, so moderation and preview remain limited to products found via the pending-image queue.

| Operation | Backend action and contract | UI, regression evidence and classification |
|---|---|---|
| `GET /api/admin/products/images/pending` | `AdminPendingProductImagesController::List`; `AdminPendingProductImagesQuery` page >=1, pageSize 1?100 and bounded offset; `200 AdminPendingProductImagesResponse` paginated metadata; 400/401/403/500/503. | Admin moderation queue and dashboard; `products.spec.ts`, `dashboard.spec.ts`, `admin-routing.spec.ts` verify queue/metadata and routed shell. **Fully integrated** for the pending queue; it is not general discovery. |
| `GET /api/admin/products/{productId}/images/{imageId}` | `AdminProductImagePreviewController::Preview`; integer product/image IDs and valid association; 200 JPEG/PNG, 401/403/404/500/503, no-store/nosniff; authorized storage read. | `admin-image-preview.ts` requests a blob explicitly, checks MIME/size, uses a temporary object URL and revokes it on close, replacement, session effect and destruction; `admin-image-preview.spec.ts` tests authorization and cleanup. **Partially integrated**: reachable discovery is restricted to pending queue. No real private image retrieved. |
| `PUT /api/admin/products/{productId}/images/{imageId}/moderation-status` | `AdminProductImageModerationController::Moderate`; IDs and strict JSON `AdminProductImageModerationRequest`, max 8 KiB, Approved/Rejected; rejection reason required <=1000 only for rejection, state and published-approved-image constraints; `200 AdminProductImageModerationResponse`, 400/401/403/404/409/500/503. | `AdminProductsApi.moderateImage`, queue confirmation; `products.spec.ts` checks payload, reasons, conflict, duplicate prevention and refresh. **Partially integrated**: discovery and session dispatch limitations below. |
| `PUT /api/admin/products/{productId}/moderation-status` | `AdminProductsController::SetModerationStatus`; int productId and `ProductModerationRequest` Active/Suspended, suspension reason required; `200 ProductModerationResponse`, 400/401/403/404/409. | `AdminProductsApi.moderateProduct`, queue product context and confirmation; `products.spec.ts` tests suspend/reinstate and payloads. **Partially integrated**: pending-queue-only discovery and session dispatch limitation below. |

Security finding (source-level, not reproduced): `products/products.ts::submit` captures `sessionVersion()` only at dispatch and checks the current Admin role, while selected queue item and decision are reset by an effect. A same-role account switch before that effect can dispatch a prior decision under the new Admin. Severity high; bind selected item and confirmation to originating session generation and check synchronously at dispatch, with a pre-effect regression. Existing version checks fence late responses and reconciliation, but not this request; same-session refresh can clear the queue/draft.

Private preview content uses in-memory blob URLs, not storage paths or persistent browser storage. `admin-image-preview.ts` closes on the scheduled session effect and validates session generation on completion; existing tests exercise cleanup after change detection. Immediate synchronous removal before that effect is not established, and a stale input can be used to invoke `open()` under a newly switched same-role session before the parent effect clears it. Bind preview input and displayed URL to originating authority, guard the view and revoke on authority change; no live file retrieval was performed.

Incremental progress: Admin product moderation **4/4**; Phase 11A.4 cumulative **16/26**.

## Phase 11A.4 — Admin user management evidence

Each row below is audit-complete for source evidence. `Ecommerce.API/Controllers/Admin/AdminUsersController.cs` requires a current active Admin bearer session; the backend read projection and mutation target only Buyer/Supplier accounts and exclude Admin targets. No frontend feature gate was found. The configured authentication and database are dependencies. `src/app/core/api/admin-users-api.ts` supplies `AdminUsersApi` and models; the `admin/pages/users/users.ts` component is reachable through the guarded Admin shell.

| Operation | Backend action and contract | Consumer, regression and classification |
|---|---|---|
| `GET /api/admin/users` | `AdminUsersController::List`; `AdminUserListQuery` search, role Buyer/Supplier, optional isActive, page>=1 and pageSize 1–100; `200 AdminUserListResponse` items/page/pageSize/totalCount with userId/email/roles/isActive; 400/401/403. | `AdminUsersApi.list`, User Management and dashboard; `users.spec.ts` checks filters, pagination and stale reads; `admin-routing.spec.ts` checks shell reachability. **Fully integrated**. |
| `GET /api/admin/users/{userId}` | `::GetById`; GUID path; `200 AdminUserResponse`, 401/403/404, with target restricted to Buyer/Supplier. | `AdminUsersApi.detail`, User Management view; `users.spec.ts` covers selection and stale detail. **Fully integrated**. |
| `PUT /api/admin/users/{userId}/account-status` | `::SetAccountStatus`; GUID and `AdminAccountStatusRequest {isActive,reason?}`; reason optional, trimmed <=500, only valid for deactivation; `200 AdminAccountStatusResponse {userId,isActive}`, 400/401/403/404/409/503. `AdminAccountStatusService` checks actor state/role, audits and revokes sessions and advances token version on deactivation. | `AdminUsersApi.setStatus`, User Management confirmation; `users.spec.ts` covers body, duplicate handling and stale response. **Partially integrated** due to the source-level session gap below. No deletion, edit or role-management operation was inferred. |

Security finding (source-level, not reproduced): `users/users.ts::confirm` and `submit` retain a selected user and confirmation without their originating session generation; `submit` checks current Admin role and only captures the current generation after switching. An old confirmation can therefore dispatch under a newly switched Admin before reset effects run. Severity high; bind loaded row and confirmation to session generation and check immediately before dispatch. Existing tests fence responses after invalidation, not dispatch in that pre-effect window. A normal same-session refresh also reruns the resetting effect. No live mutation was performed.

Incremental progress: Admin users **3/3**; Phase 11A.4 cumulative **19/26**.

## Phase 11A.4 — Admin Supplier management evidence

Each row below is audit-complete for source evidence. `Ecommerce.API/Controllers/Supplier/AdminSuppliersController.cs` and the compatibility `Controllers/Admin/AdminSuppliersController.cs` require current Admin authorization; authentication, database and the relevant document storage/scanning infrastructure are dependencies. `src/app/core/api/admin-suppliers-api.ts` contains `AdminSuppliersApi` and models. `admin/pages/suppliers/suppliers.ts` is reachable under the corrected Admin shell. No independent frontend feature gate was found. Existing tests use synthetic fixtures; no private document was retrieved.

| Operation | Backend controller/action, input and output | Actual consumer, evidence and classification |
|---|---|---|
| `GET /api/admin/suppliers` | Supplier `AdminSuppliersController::GetAll`; `AdminSupplierListQuery` page>=1/pageSize 1–100, businessName/accountEmail prefix <=100, approvalStatus and isActive; `200 AdminSupplierListResponse` paginated profile/account metadata; 400/401/403. | `AdminSuppliersApi.list`, Supplier Management and dashboard; `suppliers.spec.ts` covers filters, pagination and bearer; `admin-routing.spec.ts` covers routed page. **Fully integrated**. |
| `GET /api/admin/suppliers/pending` | Supplier `AdminSuppliersController::GetPending`; no body or parameters; `200 SupplierManagementResponse[]`, 401/403. | `AdminSuppliersApi.pending`, pending selector in Supplier Management; `suppliers.spec.ts` covers mode and mapping. **Fully integrated**. |
| `GET /api/admin/suppliers/{id}` | Supplier `AdminSuppliersController::GetById`; integer ID; `200 AdminSupplierDetailsResponse` includes account/business details, categories and review history; 401/403/404. | `AdminSuppliersApi.detail`, in-page selected detail; `suppliers.spec.ts` and `admin-routing.spec.ts` cover selection, content and routed detail. **Fully integrated**. |
| `GET /api/admin/suppliers/{id}/documents/{documentType}` | Supplier `AdminSuppliersController::GetIdentityDocument`; positive ID, NicFront/NicBack; review service requires current verified and scan-passed document and records access before returning bounded JPEG/PNG bytes; 200/400/401/403/404/409/503, no-store/nosniff/sandbox. Storage, scanning, verification and audit services required. | `AdminSuppliersApi.document`, `supplier-document-preview.ts`; `supplier-document-preview.spec.ts` checks bearer blob, MIME/size, errors, cancellation and URL revocation; `admin-routing.spec.ts` covers detail control. **Partially integrated** because the private-preview authority timing limitation below remains. |
| `POST /api/admin/suppliers/{id}/approve` | Supplier `AdminSuppliersController::Approve`; positive ID, no body; pending-state transition requires both current NIC documents verified and malware-scan passed; `200 SupplierManagementResponse`, 400/401/403/404/409. | `AdminSuppliersApi.approve`, Supplier detail confirmation; `suppliers.spec.ts` checks decision, duplicate and conflict/refresh. **Partially integrated** due to pre-dispatch session gap below. |
| `POST /api/admin/suppliers/{id}/reject` | Supplier `AdminSuppliersController::Reject`; positive ID and `RejectSupplierRequest {rejectionReason}` nonblank <=1000; current allowed state; `200 SupplierManagementResponse`, 400/401/403/404/409. | `AdminSuppliersApi.reject`, Supplier detail confirmation; `suppliers.spec.ts` checks reason, payload, conflict and refresh. **Partially integrated** due to pre-dispatch session gap below. |
| `PUT /api/admin/suppliers/{supplierId}/approval-status` | Admin `AdminSuppliersController::SetApprovalStatus`; int supplierId, `SupplierApprovalRequest {approvalStatus,rejectionReason}` Approved/Rejected with required reason for rejection <=1000; `200 SupplierApprovalResponse`, 400/401/403/404/409. Approval still requires verified scan-passed documents. | No separate `AdminSuppliersApi` transport or independent UI consumer; supported approve/reject actions use the distinct POST routes. No frontend operation-specific test. **Compatibility**; no separate UI needed for the supported flows. |

Security finding (source-level, not reproduced): `suppliers/suppliers.ts::submit` stores `detail` and `decision` without an originating session version and checks only current Admin role before dispatch. A same-role switch before the reset effect can send an old approve/reject decision under the new Admin. Severity high; bind detail and confirmation to the initiating session generation, check immediately before dispatch, and add same-role pre-effect regression tests. Version checks on responses prevent old success or reconciliation after dispatch; same-session refresh can clear the decision.

Private document blobs are MIME/size-checked in `supplier-document-preview.ts`, stored as temporary object URLs and revoked on close, replacement, scheduled session cleanup and destroy. No persistent browser storage or private storage path use was found in this component. Session-version checks reject late responses, but currently displayed content is cleared by a scheduled effect rather than a synchronous authority-bound view; immediate clearing before that effect is not established. Also, stale supplier input can be used to request a document after a same-role switch before the parent effect resets. Bind displayed URL and supplier input to originating session authority and add pre-effect coverage. Existing synthetic preview tests exercise cleanup after change detection, not this interval.

Incremental progress: Admin Supplier management **7/7**; Phase 11A.4 **26/26** for recorded source evidence. The remaining 25 merged operations are outside this phase and remain pending independent audit.

## Phase 11A.4.1 — Product, image and Admin session isolation correction

The 11 session-isolation downgrades recorded in Phase 11A.4 are superseded by this targeted correction. Synthetic pre-fix tests reproduced seven stale Supplier dispatch/preparation cases: create, edit, publish, deactivate, upload, delete and reorder. Admin tests now cover stale account status, approve/reject, image moderation and product moderation; protected preview tests cover stale retrieval, visibility and stale blob responses. No live mutations or private-file retrieval occurred.

`product-create.ts`, `product-edit.ts`, `product-detail.ts` and `product-images.ts` bind loaded categories/product, drafts, file/order and confirmations to the originating session version. The final mutation dispatch is checked, including after asynchronous category rechecks. The detail parent passes its loaded authority to the image child. Admin `users.ts`, `suppliers.ts` and `products.ts` bind current loaded rows/details and confirmation to session version; user and product selections must come from their current loaded list, and Supplier detail requires a current loaded row. Response generation checks continue to prevent old success and reconciliation. Same-session refresh retains state when session generation is unchanged; logout, account switches and new sessions invalidate authority.

Admin `admin-image-preview.ts` and `supplier-document-preview.ts` receive the parent loaded-data authority, check it synchronously before retrieval and in the visible URL accessor, and fence response handling. Supplier local file preview checks product/file authority before display and selection. Object URLs are temporary and are revoked on replacement, close, destruction and the session cleanup effect. View bindings hide content on the next Angular render when authority no longer matches; the actual DOM and URL cleanup still depend on Angular change detection/effect scheduling. No private bytes or URLs are persisted by these components.

| Previously partial operation | Current classification and evidence |
|---|---|
| `POST /api/supplier/products` | Fully integrated; `product-create.spec.ts` checks pre-effect switch and asynchronous recheck. |
| `PUT /api/supplier/products/{productId}` | Fully integrated; `product-edit.spec.ts` checks pre-effect switch, async recheck and expected stock. |
| `PUT /api/supplier/products/{productId}/publish` | Fully integrated; `product-edit.spec.ts` checks pre-effect switch and publication rules. |
| `PUT /api/supplier/products/{productId}/deactivate` | Fully integrated; `product-edit.spec.ts` checks pre-effect switch and state. |
| `POST /api/supplier/products/{productId}/images` | Fully integrated; `product-images.spec.ts` checks stale selected-file dispatch and preview. |
| `DELETE /api/supplier/products/{productId}/images/{imageId}` | Fully integrated; image spec checks stale dispatch and published-image restrictions. |
| `PUT /api/supplier/products/{productId}/images/order` | Fully integrated; image spec checks stale dispatch and complete ordering. |
| `PUT /api/admin/users/{userId}/account-status` | Fully integrated; `users.spec.ts` checks pre-effect same-role switch and current-list confirmation. |
| `POST /api/admin/suppliers/{id}/approve` | Fully integrated; `suppliers.spec.ts` checks stale confirmation and backend conflict handling. |
| `POST /api/admin/suppliers/{id}/reject` | Fully integrated; Supplier spec checks stale confirmation and reason. |
| `GET /api/admin/suppliers/{id}/documents/{documentType}` | Fully integrated; `supplier-document-preview.spec.ts` checks authority, stale response and temporary URL cleanup. |
| `GET /api/admin/products/{productId}/images/{imageId}` | Partially integrated; preview authority is corrected, but discovery is restricted to pending-image queue. |
| `PUT /api/admin/products/{productId}/images/{imageId}/moderation-status` | Partially integrated; authority is corrected, but approved/rejected image discovery remains unavailable. |
| `PUT /api/admin/products/{productId}/moderation-status` | Partially integrated; authority is corrected, but general product discovery remains unavailable. |

Focused mocked tests: **84 passed in 10 files**. Full frontend suite: **389 passed in 75 files** with jsdom canvas-not-implemented messages. Production build passed with **11 existing stylesheet budget warnings**. The corrected batch is **22 full / 3 partial / 1 other**; cumulative audited operations are **46 full / 3 partial / 3 other**, 52/77 audited. Conditional overall accounting is **61 full / 7 partial / 9 other**, with 25 operations still pending audit. Backend general product concurrency and Supplier assigned-category enforcement are not solved by this change; all previously documented Backend release requirements and gates remain in effect.

## Phase 11A.5 — Shopping cart evidence

The merged inventory has four cart operations, nine checkout/order/pickup operations including Admin orders, two payment operations and one Supplier collection-information replacement. This is a bounded 16-operation batch; review evidence is saved incrementally below. The previous 52-operation audit and classifications remain historical. Backend source is read from tree `c9f70572949a533c79aedcdc0d52dfb12a3ec1c6`; frontend source is the current working tree. Each row marked complete is a source audit, not live verification. Declared statuses are significant controller outcomes, not a complete middleware list.

All four cart routes are implemented by `Ecommerce.API/Controllers/Cart/CartController.cs` and require a current Buyer bearer session; the service and repository use the authenticated Buyer ID, current eligible account and server-owned cart. `CartRepository` uses serializable transactions for mutations and checks product publication, active category and Supplier eligibility plus stock. Configuration includes authentication/database and `Checkout:Currency` (default LKR). The frontend `core/api/buyer-cart-api.ts` defines typed models and transport; `core/services/buyer-cart.store.ts` shares the current-session cart with the routed cart page, navigation badge and product add controls. There is no operation-specific feature gate. Guests must sign in and click again; there is no automatic guest-cart merge. The store requires a version-matched loaded cart before mutation, serializes requests, and reloads authoritative state after success or failure. Stale response and same-role pre-effect account-switch protections are tested in `buyer-cart.store.spec.ts`; `cart.spec.ts` and `cart-action.spec.ts` cover rendered data, guest and add behavior. A same-session token refresh updates the session signal and reruns the store effect, so it can unnecessarily clear/reload the cart; this is a source-level state-continuity limitation, not a reproduced stale mutation. No operation has client idempotency or a cart ETag; serializable individual writes do not provide cross-device synchronization or a client version precondition.

| Operation | Controller/action, input and significant output | Actual consumer, evidence and classification |
|---|---|---|
| `GET /api/cart` | `CartController::View`; no request body; `200 CartViewResponse` items with product ID/name, approved image metadata, current unit price, quantity, stock/availability, Supplier ID/name and line total; totalQuantity, cartTotal and configured currency; 401/403/409. | `BuyerCartApi.get` and `BuyerCartStore.load`, routed cart, badge and add controls. Tests above cover synthetic current prices, unavailable items and stale reads. **Fully integrated**; no live cart verification. |
| `POST /api/cart/items` | `::AddItem`; `AddCartItemRequest {productId,quantity}` both positive; adds to existing quantity, validates resulting stock; `200 CartItemResponse {productId,quantity,unitPrice,lineTotal}`, 400/401/403/404/409. | `BuyerCartApi.add`, product cart action and store; store spec verifies exact additive request and duplicate prevention. **Fully integrated**; no idempotency key. |
| `PUT /api/cart/items/{productId}` | `::UpdateItem`; positive product ID and `UpdateCartItemRequest {quantity}` positive; replaces quantity on owned existing row; `200 CartItemResponse`, 400/401/403/404/409 for missing/unavailable/stock conflict. | `BuyerCartApi.update`, cart quantity control and version-bound store; store spec checks exact replacement DTO and conflict reconciliation. **Fully integrated**; no ETag/version precondition. |
| `DELETE /api/cart/items/{productId}` | `::RemoveItem`; positive product ID, no body; removes current Buyer's row; 204, 400/401/403/404. | `BuyerCartApi.remove`, cart page and store; cart and store specs cover removal and authoritative refresh. **Fully integrated**; concurrent clients are not proactively synchronized. |

Incremental progress: shopping cart **4/4**; other Phase 11A.5 modules remain in progress.

## Phase 11A.5 — Checkout evidence

| Operation | Backend contract and authority | Consumer, tests, classification and limitations |
|---|---|---|
| `POST /api/checkout` | `Ecommerce.API/Controllers/Cart/CheckoutController.cs::Checkout`; current Buyer bearer session and eligible owned cart; exactly one nonempty UUID `Idempotency-Key` and JSON `CheckoutRequest {paymentMethod}` enum OnlinePaymentAndCollect or PayOnCollection; `200 CheckoutResponse {total,currency,paymentMethod,orders:[{orderId,supplierId,total,currency,paymentMethod,paymentStatus}]}`, 400/401/403/409/503. `CheckoutService` uses a serializable transaction, checks current cart, stock, product/Supplier eligibility and price, consumes stock/cart and creates one order per Supplier. Same Buyer/key and compatible method returns prior result; different request conflicts. Currency configuration and database availability are required. | `core/api/checkout-api.ts::CheckoutApi.place`, `core/services/checkout-coordinator.ts`, and guarded Buyer checkout route. No operation-specific feature gate found. `checkout-coordinator.spec.ts` covers UUID, duplicate prevention, conflict, uncertain marker and account switch; `checkout.spec.ts` covers review, returned order IDs and multi-Supplier response. **Fully integrated**, but not release-ready without authoritative uncertain-outcome lookup and live acceptance. |

`CheckoutCoordinator` takes an exclusive nonblocking Web Lock, creates a non-identifying `pending` localStorage marker before dispatch, and uses a generated UUID; an existing marker or unavailable lock/storage fails closed. The snapshot, current Buyer session and generation are checked after lock acquisition, and `beginCheckout()` rechecks the current cart before dispatch. Definitive 400/401/403/409/415 responses clear the marker; verified success clears it; uncertain failures, malformed success or a session change after dispatch retain it. No automatic mutation retry occurs. The marker has no account/order/payment details but is browser-wide; another browser/device, partitioned or cleared storage, and direct API calls are outside its protection. There is no read-only checkout-key outcome lookup: empty cart or order history cannot identify a specific attempt. A session-signal change, including same-session refresh, increments the coordinator effect generation and may conservatively leave a marker after an in-flight response; this is a continuity limitation, not proof of unsafe clearing. Existing mocks do not establish cross-browser live behavior.

Incremental progress: checkout **1/1**; Phase 11A.5 cumulative **5/16**. No live orders or payments were created.

## Phase 11A.5 — Buyer, Supplier and Admin orders evidence

Each row is audit-complete for source review. Buyer routes require the current active Buyer bearer session and ownership; Supplier routes require current approved active Supplier authority and owned orders. Admin orders is role-protected global read. Database and authentication configuration are required; no operation-specific frontend gate exists except where stated. Buyer and Supplier history use `BuyerOrderHistoryQuery`: page >=1, pageSize 1–100, optional nonempty UUID orderId and valid orderPaymentState/paymentMethod/paymentStatus enums, bounded offset and single nonempty query values. `core/api/buyer-orders-api.ts` and `supplier-orders-api.ts` define transports and models. Order data is version-bound and stale replies are fenced. Effects currently reset/reload on a same-session token refresh, a continuity limitation.

| Operation | Backend controller/action and contract | Reachable consumer, test evidence and classification |
|---|---|---|
| `GET /api/orders` | `Controllers/Order/OrdersController.cs::ListHistory`; history query above; `200 BuyerOrderHistoryResponse` paginated owned summaries with order ID, Supplier business name, total/currency, payment method/state/status and fulfillment timestamps; 400/401/403/500/503. | `BuyerOrdersApi.list`, Buyer my-orders page; `order-detail.spec.ts` covers history/filter and session handling where applicable. **Fully integrated**. |
| `GET /api/orders/{orderId}` | `OrdersController::GetDetails`; UUID and owned Buyer; `200 OrderDetailsResponse` with Supplier summary, payment, historical product-name/quantity/unit-price snapshots and fulfillment timestamps; 401/403/404/409 when payment record missing. | `BuyerOrdersApi.detail`, guarded Buyer order-detail page; `order-detail.spec.ts` covers valid IDs, ownership failures and stale data. **Fully integrated**. |
| `GET /api/supplier/orders` | `Controllers/Supplier/SupplierOrdersController.cs::List`; same history query; `200 SupplierOrderListResponse` paginated owned order IDs, totals/currency, payment and fulfillment state/timestamps; 400/401/403/500/503. Response does not include Buyer identity or item details. | `SupplierOrdersApi.list`, guarded Supplier orders and dashboard; `orders.spec.ts` covers filters and account switching. **Fully integrated** for the supplied summaries; no Supplier order-detail endpoint or Buyer-API fallback exists. |
| `PUT /api/supplier/orders/{orderId}/progress` | `Controllers/Supplier/SupplierOrderProgressController.cs::StartPreparing`; nonempty UUID, JSON `OrderProgressRequest {progress:'Preparing'}`; current Supplier session and ownership checked; `200 OrderProgressResponse {orderId,fulfillmentProgress,preparingAtUtc}`, 400/401/403/404/409/500/503. Preparing does not inherently require Paid; inconsistent payment/invalid transitions conflict. | `SupplierOrdersApi.prepare`, Supplier orders confirmation; `orders.spec.ts` checks exact body, duplicate prevention, reload on conflict and stale reply. **Fully integrated**; `page()` requires a current-session snapshot before dispatch, though confirmation is not independently tagged and same-session refresh clears it. |
| `GET /api/admin/orders` | `Controllers/Admin/AdminOrdersController.cs::List`; Admin current session; `AdminOrderListQuery` filters nonempty orderId/buyerUserId UUID, positive supplierId, valid orderPaymentState/paymentMethod/paymentStatus, page>=1 and pageSize 1–100; `200 AdminOrderListResponse {items,page,pageSize,totalCount}`, each summary only orderId, buyerUserId, supplierId, total, currency, orderPaymentState, paymentMethod and nullable paymentStatus; 400/401/403/503. | Routed `admin/pages/orders/orders.ts` and `orders.html` say unavailable; no Admin order API transport, mock records or status mutations remain. `admin-routing.spec.ts` covers unavailable page. **Not integrated**. A future read-only client can use the returned IDs/payment fields and paging without Backend changes; it must not invent names, dates, item details or status writes. |

Supplier order mutation handlers look up their selected ID again in `page()`, whose snapshot version must match `AuthService.sessionVersion()` before dispatch. Existing `orders.spec.ts` verifies stale in-flight responses and current loaded data, but no specific before-effect same-role confirmation test was identified. This is a test gap; no reproduced bypass is claimed. Supplier detail is absent and must not be replaced with a Buyer-only endpoint.

Incremental progress: Buyer/Supplier/Admin orders **5/5**; Phase 11A.5 cumulative **10/16**.

## Phase 11A.5 — Pickup and collection evidence

All three rows are audit-complete for source evidence. `core/api/pickup-api.ts` defines `PickupApi`, `PickupDetails` and `PickupTransition`; authenticated requests use the existing bearer interceptor. Database and authenticated active-account/session configuration are required. Backend ownership is authoritative. There is no secure collector identity or handover verification and no pickup-code contract.

| Operation | Backend action, input and output | Consumer, gate, tests and classification |
|---|---|---|
| `GET /api/orders/{orderId}/pickup` | `Controllers/Pickup/PickupController.cs::Get`; current Buyer, nonempty UUID and owned order; `200 PickupDetailsResponse` with Supplier business name, payment method/status/amount/currency, pickup status, checkout-time location address/district, instructions, eligibility/reasons and timestamps; 400/401/403/404/409/500/503. | `PickupApi.details`, `buyer/pages/pickup/pickup.ts` inside Buyer order detail; `pickup.spec.ts` covers returned location, inconsistent payment and stale Buyer response. No separate gate. **Fully integrated**. |
| `PUT /api/supplier/orders/{orderId}/pickup/ready` | `Controllers/Pickup/SupplierPickupController.cs::MarkReady`; approved owning Supplier, nonempty UUID and empty body; `200 PickupTransitionResponse {orderId,pickupStatus,readyAtUtc,collectedAtUtc}`, 400/401/403/404/409/500/503. Online orders require Paid; pay-on-collection can be ready while unpaid. Location and valid fulfillment/payment state required. | `PickupApi.ready`, Supplier orders confirmation; `orders.spec.ts` covers payment prerequisites, exact empty body, reload and stale response. Current version-bound `page()` is required at dispatch; confirmation has no separate generation field. No separate feature gate. **Fully integrated** with same-session refresh and pre-effect test-gap caveats in the order section. |
| `PUT /api/supplier/orders/{orderId}/pickup/confirm` | `SupplierPickupController::ConfirmCollection`; approved owning Supplier, nonempty UUID and empty body; `200 PickupTransitionResponse`, 400/401/403/404/409/500/503. Both payment methods require Paid and ready state; backend does not verify collector identity. | `PickupApi.confirm`, dormant Supplier orders handler. `COLLECTION_CONFIRMATION_ENABLED` defaults false and both UI and handler check it; `orders.spec.ts` verifies the default gate and direct invocation, with synthetic test override for transport. **Implemented but gated**, counted as other. No non-test override found. |

Source and tests do not demonstrate same-browser or cross-device collector verification. The lack of secure handover verification remains a release requirement; do not enable the gate. No live collections were attempted.

Incremental progress: pickup **3/3**; Phase 11A.5 cumulative **13/16**.

## Phase 11A.5 — Supplier collection-information evidence

| Operation | Backend action and contract | Consumer, tests and classification |
|---|---|---|
| `PUT /api/supplier/collection-information` | `Controllers/Supplier/SupplierCollectionInformationController.cs::Replace`; authenticated current active approved Supplier and owned profile; normalized `SupplierCollectionInformationRequest {collectionAddress,collectionDistrict,collectionInstructions,confirmsActualCollectionLocation}`; address required <=500, district required <=100, optional instructions <=1000, attestation must be true, unknown properties rejected. `200 SupplierCollectionInformationResponse` returns address, district, instructions and attested timestamp; 400/401/403/500/503. Database/auth configuration required. | No frontend transport, editable consumer or operation-specific frontend test found. **Not integrated**. No corresponding Supplier collection-information GET exists in the merged inventory; replacement without reading current values risks overwriting unknown information. A safe read contract is required before a normal editor. |

Incremental progress: Supplier collection information **1/1**; Phase 11A.5 cumulative **14/16**. No collection details were changed.

## Phase 11A.5 — Payments evidence

Both rows are audit-complete for source review. `Controllers/Payment/OrderPaymentsController.cs` uses current bearer authorization and derives caller identity from the authenticated account. `PaymentService` checks owned order, payment/order method and amount consistency; the repository uses an order lock for a transaction. Authentication and database configuration are required. There is no operation idempotency key or authoritative reference-submission outcome lookup. Supplier confirmation is manual acknowledgement, not independent bank verification. `PaymentResponse` is `{orderId,method,status,amountDue,currency,confirmedAtUtc}`; no submitted-reference value or operation identity is returned. Same-browser UI fencing does not protect other devices or direct API clients.

| Operation | Backend action, request and output | Frontend consumer, gate, tests and classification |
|---|---|---|
| `PUT /api/orders/{orderId}/payment/submission` | `OrderPaymentsController::Submit`; Buyer-owned UUID order; `SubmitPaymentReferenceRequest {transactionReference}` nonblank; online-payment order only, eligible Unpaid or PendingSupplierVerification; replaces the reference and sets PendingSupplierVerification. `200 PaymentResponse`, significant 400/401/403/404/409. Payment amount must match order total; response currency is order currency. | `core/api/payment-api.ts::PaymentApi.submitReference` and `buyer/pages/payment-reference/payment-reference.ts` implement a dormant consumer. `PAYMENT_REFERENCE_ENABLED` defaults false with no non-test override found; UI and handler check the gate. `order-detail.spec.ts` and `payment-uncertainty-fence.spec.ts` cover synthetic transport, stale session, gate and uncertain outcomes. **Implemented but gated**, counted as other. |
| `POST /api/supplier/orders/{orderId}/payment/confirm` | `OrderPaymentsController::Confirm`; approved owning Supplier and UUID order, `ConfirmPaymentRequest {fundsReceived,receivedAmount}` requires true and exact authoritative order total; online requires PendingSupplierVerification, pay-on-collection may confirm Unpaid. `200 PaymentResponse` Paid, significant 400/401/403/404/409. Request carries no currency, so it does not independently verify a bank transaction or a supplied currency. | No frontend transport or active safe consumer found; Supplier orders explicitly lacks payment confirmation and its spec checks no request/control. **Not integrated**, counted as other. Authorized reference visibility, independent verification and an outcome/idempotency design remain needed. |

`PaymentUncertaintyFence` takes a browser-wide exclusive nonblocking Web Lock and writes a non-identifying durable pending marker before dispatch; it checks authority again after lock/marker creation, never retries a mutation and keeps the marker after ambiguous or stale results. It clears only on verified success or definite rejection; storage/lock failures fail closed. `PendingSupplierVerification` cannot prove which replacement reference was recorded, and the marker contains no reference, order or account data. Other devices, partitioned/cleared storage and direct clients are outside its coordination. Existing tests are mocked and do not prove live cross-browser behavior. `PaymentReferenceComponent` ties its input to the current session version and checks authority after acquiring the lock; same-session refresh still resets its draft because its effect observes the session signal. No evidence was found of an active Supplier confirmation UI. Do not enable the Buyer gate or infer bank verification.

Incremental progress: payments **2/2**; Phase 11A.5 **16/16**. The remaining nine operations are outside this batch and remain pending independent audit. No live payment was attempted.

## Phase 11A.6 — Product review evidence

The merged inventory contains four review, two notification and three assistant operations (nine total). The following rows are audit-complete for source evidence, not live acceptance. Backend source is the Git tree `c9f70572949a533c79aedcdc0d52dfb12a3ec1c6`; authentication and database availability are required for writes, and the public read requires database availability. `core/api/public-reviews.service.ts` and `buyer-reviews-api.ts` define frontend transport/models; the public detail and guarded Buyer order-detail pages are the reachable consumers. No feature flag gates review operations. Backend review IDs are `long` serialized as JSON numbers; the frontend `PublicReview.id` and `BuyerReviewsApi` use JavaScript `number`.

| Operation | Backend action, contract and authority | UI, tests, classification and limitation |
|---|---|---|
| `GET /api/products/{productId}/reviews` | `Controllers/Review/ProductReviewsController.cs::Get`; anonymous positive int product ID; `ProductReviewsQuery` page>=1/pageSize 1–100, single values; visible product required; `200 ProductReviewsResponse` paginated items, totalReviewCount, totalPages and nullable product-wide averageRating; review includes long id, rating, nullable comment, createdAtUtc and `reviewerDisplayName` currently `Anonymous`; 400/404/500/503. Repository orders newest first. | `PublicReviewsService.list`, product-detail `public-reviews.ts`; `public-reviews.spec.ts`, `public-reviews.service.spec.ts`, `review-synchronization.spec.ts` cover anonymous transport, plain text, aggregate, navigation refresh and stale results. No per-card review requests found. **Partially integrated**: numeric long IDs above JavaScript's safe integer range can lose identity and collide in template tracking; valid server IDs are not handled losslessly. Mounted pages do not automatically synchronize after mutations. |
| `POST /api/orders/{orderId}/review` | `Controllers/Review/OrderReviewsController.cs::Create`; authenticated active Buyer/current session and nonempty UUID owned order, strict `CreateReviewRequest {productId,rating,comment}` with positive productId, rating 1–5, nullable comment <=1000; eligible paid, collected order/product pair with consistent payment, unique review per pair. `201 ProductReviewResponse` including long ID, 400/401/403/404/409/500/503. Serializable transaction and uniqueness enforce constraints. | `BuyerReviewsApi.create`, `buyer-review.ts` on Buyer order detail; `buyer-review.spec.ts`, `buyer-reviews-api.spec.ts` and `review-synchronization.spec.ts` cover confirmation, DTO, eligibility, duplicate/uncertain handling and navigation. **Partially integrated**: a successful valid 64-bit review ID outside JS safe range fails the component's response check after creation and blocks current view; lossless ID transport is absent. |
| `PUT /api/reviews/{reviewId}` | `Controllers/Review/ReviewsController.cs::Update`; positive long ID, authenticated active owning Buyer/current session; strict `UpdateReviewRequest {rating,comment}` rating 1–5, nullable comment <=1000; `200 ProductReviewResponse`, 400/401/403/404/409/500/503. Serializable write checks ownership, but no client row-version precondition. | `BuyerReviewsApi.update`, `buyer-review.ts`, only the ID returned by creation in this mounted view; Buyer review/API specs cover update, ownership errors and stale replies. **Partially integrated**: no authoritative owned-review discovery after navigation/reload and no general version precondition; numeric 64-bit ID issue also applies. |
| `DELETE /api/reviews/{reviewId}` | `ReviewsController::Delete`; positive long ID, authenticated active owning Buyer/current session, no body; 204, 400/401/403/404/409/500/503; serializable ownership-checked delete. | `BuyerReviewsApi.delete`, current-view returned review only; Buyer review/API specs cover confirmation and stale delete response. **Partially integrated**: no authoritative owned-review discovery after reload and numeric ID issue. |

**Confirmed contract mismatch (source-level, not reproduced at a live ID; medium):** `Application/DTOs/Review/ProductReviewsResponse.cs` uses `long` IDs in JSON, while `src/app/core/api/public-reviews.service.ts` models `id` as `number`; `public-reviews.ts` tracks by it and `buyer-review.ts::submit` rejects a returned ID that is not a safe integer. Adjacent 64-bit IDs can round to the same JavaScript number, and the create response can be rejected after the server has committed. Recommend lossless decimal-string IDs end-to-end with compatible backend response and frontend models/validation/tests; do not infer ownership from public reviews.

Review writes require the loaded order/item version to match the current session synchronously in `eligible()`, and response guards check generation, order and product. Existing tests cover stale in-flight responses; a dedicated same-role pre-effect dispatch regression is not identified. `buyer-review.ts::reset` clears the current-view uncertainty block and owned mapping on input/session effect, component destruction or recreation. Navigation, reload and another tab can therefore bypass that local block. Backend unique order/product constraint prevents duplicate extant reviews, and ownership restricts update/delete, but these do not provide authoritative outcome reconciliation or row-version protection against conflicting edits. Same-session token refresh also resets drafts/current-view ownership and may clear an uncertainty block. A durable outcome strategy and authoritative owned-review discovery remain required; no private mappings are persisted in browser storage. No new tests or live writes were performed.

Incremental progress: reviews **4/4**; final batch **4/9**. Classifications above supersede prior historical labels for public retrieval and creation.

## Phase 11A.6 — Notification evidence

Both rows are audit-complete for source evidence. `Controllers/Notification/NotificationsController.cs` accepts Buyer, Supplier or Admin with a current active authenticated session; Supplier session eligibility requires approved active Supplier status. `NotificationQueryService` restricts reads to recipientUserId and binds protected opaque cursors to recipient and filter through data protection; pages order by descending creation time/ID and unread count is computed by the backend. Query and count are separate reads, so they are not a single immutable snapshot. Data-protection key configuration, database and authentication are dependencies. `core/api/notifications-api.ts`, `core/services/notifications.store.ts` and `shared/components/notifications/notification-inbox.ts` provide shared state and UI; the inbox is reachable from Buyer and Supplier routes and the guarded Admin notifications route. No operation-specific frontend feature gate exists.

| Operation | Backend action, contract and authority | Frontend consumer, evidence and classification |
|---|---|---|
| `GET /api/notifications` | `NotificationsController::List`; `NotificationListQuery` pageSize 1–100 (default 20), read all/unread/read and optional 1–512 character opaque cursor bound to recipient/filter. `200 NotificationListResponse {items,unreadCount,nextCursor}`; item has decimal-string ID, type, title, message, isRead, created/read timestamps and optional related-entity metadata; 400/401/403/500/503. | `NotificationsApi.list`, shared `NotificationsStore`, Buyer/Supplier/Admin inbox and navigation; `notifications-api.spec.ts`, `notification-inbox.spec.ts`, `notifications-inbox.spec.ts` cover roles, filters, cursors, empty/error, text rendering and shared state. **Fully integrated**; page/count can change concurrently. |
| `PUT /api/notifications/{notificationId}/read` | `NotificationsController::MarkAsRead`; recipient-owned positive ASCII decimal long ID, empty body; idempotent already-read behavior, 204, 400/401/403/404/500/503. `NotificationWriteService` scopes to current recipient. | `NotificationsApi.markRead`, inbox button and shared store; inbox/API specs cover duplicate prevention, idempotent-style refresh, rejected and uncertain outcomes, failed reconciliation and account switch. **Fully integrated**; no mark-all, delete, push or streaming endpoint is inferred. |

IDs remain strings through transport, store, template tracking and URL; validation uses `BigInt` only for range checks. `notifications-api.spec.ts` and inbox tests use `9223372036854775807`, above `Number.MAX_SAFE_INTEGER`. Cursors remain opaque strings; changing filters starts from the first page and `page()` rejects snapshots from another role/user/session before mark-read or next-page selection. Text is interpolated, and related metadata does not create links; tests use hostile-looking text and URL. `markRead()` validates membership in the current version-bound page before dispatch and reloads from the first page after success or failure; a failed reload leaves no authoritative page for more writes. Existing effects clear old state and responses are generation-fenced; same-session refresh can reset the inbox, a continuity limitation. No notification-specific Backend test files were found in the merged tree; frontend mocked tests do not establish live Backend coverage.

Incremental progress: notifications **2/2**; final batch **6/9**. No live notifications were changed.

## Phase 11A.6 — AI Assistant evidence

All three rows are audit-complete for source review. `Controllers/Chatbot/AssistantConversationsController.cs` and `AssistantMessagesController.cs` require a current authenticated Buyer; services recheck active unlocked sole-role Buyer account, profile, token version, current session and conversation ownership. Auth/database and rate-limit configuration are dependencies. Merged root `Program.cs:443` registers `UnconfiguredAssistantAiProvider`; a Gemini-compatible implementation exists but is not registered/configured. No provider or external service was activated. `core/api/assistant-api.ts`, `core/services/assistant-conversation.store.ts` and `shared/components/assistant-conversation/assistant-conversation.ts` are the real shared in-memory frontend; the Buyer assistant page and floating widget use it. There is no browser storage of conversation content or ownership mapping.

| Operation | Backend action, request and output | UI, test evidence, gate and classification |
|---|---|---|
| `POST /api/assistant/conversations` | `AssistantConversationsController::Create`; JSON exactly `{}`, authenticated Buyer and current session, rate limit five per Buyer/minute; `201 AssistantConversationCreatedResponse {conversationId,createdAtUtc}`, 400/401/403/415/429/500/503 including unknown persistence. | `AssistantApi.create`, explicit Start button in page/widget, shared `AssistantConversationStore`; `assistant-api.spec.ts`, `assistant-conversation.spec.ts`, `assistant-coordination.spec.ts` cover explicit creation, duplicate prevention and stale session. **Partially integrated**: newly created empty conversation cannot exchange messages; uncertain creation cannot be reconciled and no conversation-list endpoint exists. |
| `GET /api/assistant/conversations/{conversationId}` | `AssistantConversationsController::GetHistory`; owned nonempty GUID, pageSize 1–100, optional positive exclusive beforeSequence; duplicate/unknown/blank query keys rejected. `200 AssistantConversationHistoryResponse` has GUID, createdAtUtc, messages `{messageId,sequenceNumber,role,content,createdAtUtc}` and pagination `{pageSize,hasMore,nextBeforeSequence}`; 400/401/403/404/500/503. | `AssistantApi.history`, shared conversation store and page/widget; `assistant-conversation.spec.ts` covers pagination, duplicate message IDs, malformed responses, stale results and same-session refresh. **Partially integrated**: only a current-session created ID is accessible, with no rediscovery after reload and no active replies. Sequence numbers are 64-bit on the backend; the UI explicitly rejects values outside JS safe integer range. |
| `POST /api/assistant/conversations/{conversationId}/messages` | `AssistantMessagesController::Submit`; owned nonempty GUID and strict JSON `{message}` trimmed, nonblank <=2000 characters, limited controls, 16 KiB body cap; five per Buyer/minute. `201 AssistantMessageSubmissionResponse {conversationId,buyerMessage,assistantMessage,recommendations}` where metadata contains message ID/sequence/role/content/time and recommendation contains product ID/name/category/price/stock/warranty/image URL; 400/401/403/404/409/413/415/429/500/502/503/504. | No `AssistantApi` submit method, composer or active mutation consumer; existing assistant tests assert no composer/request. Registered provider is unconfigured. **Blocked**, counted as other. No provider activation was performed. |

`AssistantMessageService` acquires a 35-second conversation processing lease, uses a 20-second provider timeout, bounds context and atomically persists the Buyer/Assistant message pair after sequence validation; no client message idempotency key or authoritative uncertain-outcome lookup is exposed. It limits recommendations and checks candidate products against the current public catalogue. This is not evidence that a live provider works. The current store uses a version/user/role session key so routine same-session refresh preserves history; account switch/logout hides old data and fences stale responses. Text uses Angular interpolation; no simulated replies or fabricated recommendations are displayed in this integrated flow. Uncertain creation blocks repeated creation only in the current in-memory store; reload or another tab can lose that block and the conversation ID, with no endpoint to rediscover it. Existing tests are synthetic/mocked, and do not establish live provider behavior.

Incremental progress: assistant **3/3**; final batch **9/9** source evidence completed.

## Phase 11A.6 — Final independent accounting and checklist

The inventory has **77 operation headings and 77 unique exact method/route pairs**, with no duplicate headings. Every heading is explicitly referenced in the Phase 11A.3 through 11A.6 operation evidence sections; the 24 reverse-bidding operations remain a separate unmerged inventory and are not included. Shared authentication, ownership, deployment dependencies and test limitations are recorded in module introductions and per-operation rows; operation-level source evidence is complete to the stated scope. Historical classifications and provisional earlier counts are superseded by this section. This source audit is not live end-to-end verification or production release approval.

| Module | Full | Partial | Other | Total |
|---|---:|---:|---:|---:|
| Authentication | 9 | 0 | 2 | 11 |
| Profiles | 6 | 0 | 0 | 6 |
| Categories | 9 | 0 | 0 | 9 |
| Products and images | 13 | 3 | 0 | 16 |
| Admin users and Suppliers | 9 | 0 | 1 | 10 |
| Cart | 4 | 0 | 0 | 4 |
| Checkout, orders and pickup | 7 | 0 | 2 | 9 |
| Payments | 0 | 0 | 2 | 2 |
| Supplier collection | 0 | 0 | 1 | 1 |
| Reviews | 0 | 4 | 0 | 4 |
| Notifications | 2 | 0 | 0 | 2 |
| AI Assistant | 0 | 2 | 1 | 3 |
| **Total** | **59** | **9** | **9** | **77** |

The final nine-operation batch is **2 full / 6 partial / 1 other**. The two changes from the previous provisional 61/7/9 are the public review read and Buyer review create, which are partial because valid backend `long` review IDs are not represented losslessly by the frontend. The following is the complete set of non-full operations:

| Operation | Classification and reason |
|---|---|
| `GET /api/admin/products/{productId}/images/{imageId}` | Partial: pending-image discovery only. |
| `PUT /api/admin/products/{productId}/images/{imageId}/moderation-status` | Partial: pending-image discovery only. |
| `PUT /api/admin/products/{productId}/moderation-status` | Partial: no general Admin product discovery. |
| `GET /api/products/{productId}/reviews` | Partial: 64-bit review IDs become unsafe JavaScript numbers. |
| `POST /api/orders/{orderId}/review` | Partial: successful valid 64-bit ID may not be handled losslessly. |
| `PUT /api/reviews/{reviewId}` | Partial: no owned-review discovery/version precondition; numeric ID limitation. |
| `DELETE /api/reviews/{reviewId}` | Partial: no owned-review discovery; numeric ID limitation. |
| `POST /api/assistant/conversations` | Partial: empty creation without active message flow or recovery of uncertain creation. |
| `GET /api/assistant/conversations/{conversationId}` | Partial: no conversation rediscovery and no active message flow. |
| `POST /api/auth/google/challenge` | Not integrated: no working frontend transport/consumer; configuration also required. |
| `POST /api/auth/google/sign-in` | Not integrated: no working frontend transport/consumer; configuration also required. |
| `PUT /api/admin/suppliers/{supplierId}/approval-status` | Compatibility: separate approve/reject flows are used. |
| `GET /api/admin/orders` | Not integrated: routed page is unavailable. |
| `PUT /api/supplier/collection-information` | Not integrated: no safe existing-value read or editor. |
| `PUT /api/orders/{orderId}/payment/submission` | Implemented but gated: production token defaults false. |
| `POST /api/supplier/orders/{orderId}/payment/confirm` | Not integrated: no active safe consumer. |
| `PUT /api/supplier/orders/{orderId}/pickup/confirm` | Implemented but gated: secure handover verification absent. |
| `POST /api/assistant/conversations/{conversationId}/messages` | Blocked: no active composer/transport and provider unconfigured. |

Required follow-up includes lossless review IDs, owned-review discovery and authoritative outcome/version reconciliation, notification Backend tests, conversation discovery/creation reconciliation and approved provider integration, checkout-key outcome lookup, payment idempotency/reference concurrency and verification context, secure collector verification, Supplier category-assignment enforcement, general product/Buyer profile/cart concurrency and existing hierarchy/discovery/storage/scanner release requirements. The Phase 11A.5 continuity findings remain: same-session refresh can reset transaction state and conservatively retain checkout uncertainty markers; before-effect Supplier order-confirmation coverage is missing. Existing production gates remain disabled. Reverse-bidding authentication, order-model and migration compatibility remains unverified; no merge compatibility is claimed.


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
