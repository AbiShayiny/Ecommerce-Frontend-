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

Password-reset links are accepted only over the configured HTTPS reset route. The
Frontend never sends SMTP credentials and does not treat a reset request as proof of
account existence.

The Assistant UI uses the authenticated Buyer conversation API. Provider keys and
model settings remain Backend-only; the browser cannot select a provider or endpoint.
