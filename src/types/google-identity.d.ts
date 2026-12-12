interface GoogleIdentityCredentialResponse {
  credential: string;
  select_by?: string;
}

interface GoogleIdentityPromptMomentNotification {
  isNotDisplayed(): boolean;
  isSkippedMoment(): boolean;
  isDismissedMoment(): boolean;
}

interface GoogleIdentityIdConfiguration {
  client_id: string;
  nonce: string;
  callback: (response: GoogleIdentityCredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  use_fedcm_for_prompt?: boolean;
}

interface GoogleIdentityApi {
  accounts: {
    id: {
      initialize(configuration: GoogleIdentityIdConfiguration): void;
      prompt(callback?: (notification: GoogleIdentityPromptMomentNotification) => void): void;
      cancel(): void;
    };
  };
}

interface Window {
  google?: GoogleIdentityApi;
}
