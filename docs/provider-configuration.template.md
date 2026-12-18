# Frontend provider configuration template

Use deployment-time configuration only. Never place SMTP passwords, Gemini keys,
access tokens, refresh credentials, or reset tokens in the Angular bundle.

For Google Identity Services, set the public Web Client ID in the environment
configuration used for the approved HTTPS origin:

```ts
export const environment = {
  apiBaseUrl: 'https://<approved-backend-host>/api',
  googleClientId: '<google-web-client-id>',
  syntheticBiddingPreparation: false,
} as const;
```

The empty `googleClientId` in the checked-in development and production defaults
keeps the provider disabled. The UI only loads the Google browser script and starts
the challenge flow when an authorized maintainer supplies a client ID. The Backend
still validates the token and owns the application session.

## Authentication deployment requirements

- Supply the public Google Web Client ID through the approved Frontend deployment
  configuration. Configure the Backend `GoogleAuth:ClientId` with the matching
  value; configure `GoogleAuth:AllowedOrigin` and the Google browser client's
  authorized JavaScript origin for the exact deployed Frontend origin. Google
  challenge and sign-in also require the Backend Google CORS policy to allow that
  origin with credentials.
- Configure `AuthSession:AllowedOrigin` and `Cors:AllowedOrigins` for the exact
  Frontend origin. Credentialed authentication calls include
  `X-CSRF-Protection: 1`; the Backend checks the CSRF header and allowed Origin for
  shared-session login, refresh and logout. Do not use a wildcard origin with
  credentials.
- Serve both Frontend and Backend over HTTPS in production. The shared refresh
  cookie is `__Host-refresh` with `Secure`, `HttpOnly`, `SameSite=Strict` and
  `Path=/`; the Google challenge cookie is also host-scoped and secure. The
  deployed origins must support these cookie rules and credentialed CORS.
- Supplier password login currently uses `POST /api/supplier/login` and returns
  its login response without setting `__Host-refresh`. The shared
  `POST /api/auth/refresh` flow depends on that cookie, so Supplier sessions do
  not currently have the same refresh-cookie restoration behavior as shared
  password login. Treat Supplier page-reload/session-expiry restoration as a
  Backend limitation until the Supplier login flow issues a compatible refresh
  cookie; do not work around it with browser-stored credentials.

Password-reset links are accepted only over the configured HTTPS reset route. The
Frontend never sends SMTP credentials and does not treat a reset request as proof of
account existence.

The Assistant UI uses the authenticated Buyer conversation API. Provider keys and
model settings remain Backend-only; the browser cannot select a provider or endpoint.
