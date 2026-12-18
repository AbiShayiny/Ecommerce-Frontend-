import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ANONYMOUS_API_REQUEST } from './api-auth.interceptor';
import { ApiUrl } from './api-url';

export interface LoginRequest { email: string; password: string; }
export interface LoginResponse { userId: string; role: string; accessToken: string; tokenType: string; expiresIn: number; }
export interface BuyerRegistration {
  fullName: string; email: string; mobileNumber: string; password: string;
  confirmPassword: string; address: string; district: string;
}
export interface RegistrationResponse { userId: string; role: string; message: string; }
export interface MessageResponse { message: string; }
export interface SupplierRegistrationResponse { approvalStatus: number; message: string; }
export interface SupplierReapplicationResponse { approvalStatus: number; reappliedAtUtc: string; }
export interface PasswordResetConfirmation { email: string; token: string; newPassword: string; confirmPassword: string; }
export type PasswordResetConfirmationResponse = MessageResponse;
export interface PasswordResetRequest { email: string; }
export type PasswordResetResponse = MessageResponse;
/** The challenge POST has no request body; its binding cookie is HttpOnly. */
export type GoogleChallengeRequest = null;
export interface GoogleChallengeResponse { nonce:string; expiresAtUtc:string; }
export interface GoogleSignInRequest { credential:string; }
export type GoogleSignInResponse = LoginResponse;

/** Transport only. It does not establish or restore frontend authentication state. */
@Injectable({ providedIn: 'root' })
export class AuthenticationApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);
  private anonymous() { return new HttpContext().set(ANONYMOUS_API_REQUEST, true); }
  private sessionOptions() {
    return { context: this.anonymous(), withCredentials: true, headers: new HttpHeaders({ 'X-CSRF-Protection': '1' }) };
  }
  login(request: LoginRequest) {
    return this.http.post<LoginResponse>(this.urls.resolve('auth/login'), request, this.sessionOptions());
  }
  googleChallenge() {
    const body:GoogleChallengeRequest=null;
    return this.http.post<GoogleChallengeResponse>(this.urls.resolve('auth/google/challenge'), body, this.sessionOptions());
  }
  googleSignIn(credential:string) {
    const body:GoogleSignInRequest={credential};
    return this.http.post<GoogleSignInResponse>(this.urls.resolve('auth/google/sign-in'), body, this.sessionOptions());
  }
  supplierLogin(request: LoginRequest) {
    const body: LoginRequest = { email: request.email.trim(), password: request.password };
    return this.http.post<LoginResponse>(this.urls.resolve('supplier/login'), body, this.sessionOptions());
  }
  refresh() {
    return this.http.post<LoginResponse>(this.urls.resolve('auth/refresh'), null, this.sessionOptions());
  }
  logout() {
    return this.http.post<void>(this.urls.resolve('auth/logout'), null, this.sessionOptions());
  }
  registerBuyer(request: BuyerRegistration) {
    return this.http.post<RegistrationResponse>(this.urls.resolve('auth/register/buyer'), request, { context: this.anonymous() });
  }
  registerSupplier(form: FormData) {
    return this.http.post<SupplierRegistrationResponse>(this.urls.resolve('supplier/register'), form, { context: this.anonymous() });
  }
  reapplySupplier(form: FormData) {
    return this.http.post<SupplierReapplicationResponse>(this.urls.resolve('supplier/reapply'), form, { context: this.anonymous() });
  }
  requestPasswordReset(email: string) {
    const body: PasswordResetRequest = { email };
    return this.http.post<PasswordResetResponse>(this.urls.resolve('auth/forgot-password'), body, { context: this.anonymous() });
  }
  confirmPasswordReset(request: PasswordResetConfirmation) {
    return this.http.post<PasswordResetConfirmationResponse>(this.urls.resolve('auth/reset-password'), request, { context: this.anonymous() });
  }
}
