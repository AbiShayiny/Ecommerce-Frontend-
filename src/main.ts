import { captureResetLink } from './app/features/password-reset/reset-link';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

captureResetLink(window.location, window.history);
bootstrapApplication(App, appConfig).catch((err) => console.error(err));
