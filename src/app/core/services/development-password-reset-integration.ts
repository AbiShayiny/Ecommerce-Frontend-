import { Injectable } from '@angular/core';
import type { PasswordResetConfirmation, PasswordResetRequest } from '../api/authentication-api';
import { SyntheticPasswordResetPreparation } from '../../features/password-reset/password-reset-synthetic-preparation';

const SYNTHETIC_EMAIL='buyer-api14@integration.test';
const SYNTHETIC_TOKEN='synthetic-reset-api14-development-token';
const SYNTHETIC_PASSWORD='synthetic-password-14';
const GENERIC_MESSAGE='If an eligible account exists, password reset instructions will be sent.';

/** Development-only reset composition. It mocks delivery and never changes an account password. */
@Injectable({providedIn:'root'})
export class DevelopmentPasswordResetIntegration {
  private contextVersion=1;
  private readonly listeners=new Set<()=>void>();
  private delivered=false;
  private expiresAtUtc='';
  private readonly preparation:SyntheticPasswordResetPreparation;

  constructor(){
    this.preparation=new SyntheticPasswordResetPreparation({
      contextVersion:()=>this.contextVersion,
      subscribeContextChanges:(onChange:()=>void)=>{this.listeners.add(onChange);return()=>this.listeners.delete(onChange);},
      requestMock:async (request:PasswordResetRequest)=>{
        if(request.email.toLowerCase()!==SYNTHETIC_EMAIL)return {message:GENERIC_MESSAGE};
        this.delivered=true;this.expiresAtUtc=new Date(Date.now()+300000).toISOString();
        return {message:GENERIC_MESSAGE};
      },
      now:()=>Date.now(),
      confirmMock:async (request:PasswordResetConfirmation)=>{
        const expiry=Date.parse(this.expiresAtUtc);
        if(!this.delivered||request.email.toLowerCase()!==SYNTHETIC_EMAIL||request.token!==SYNTHETIC_TOKEN)
          return {kind:'synthetic',outcome:'invalid',expiresAtUtc:this.expiresAtUtc||new Date(Date.now()+300000).toISOString()};
        if(!Number.isFinite(expiry)||Date.now()>=expiry)return {kind:'synthetic',outcome:'expired',expiresAtUtc:this.expiresAtUtc};
        if(request.newPassword!==SYNTHETIC_PASSWORD||request.confirmPassword!==SYNTHETIC_PASSWORD)return {kind:'synthetic',outcome:'rejected',expiresAtUtc:this.expiresAtUtc};
        return {kind:'synthetic',outcome:'completed',expiresAtUtc:this.expiresAtUtc};
      }
    });
  }

  async request():Promise<string>{if(this.delivered)return 'Synthetic reset email delivery is already recorded; no duplicate email was sent.';const status=await this.preparation.request(SYNTHETIC_EMAIL);return status==='accepted-synthetic'?'Synthetic reset email delivery recorded; no email was sent.':status==='busy'?'A synthetic reset request is already in progress.':'Synthetic reset request was not accepted.';}
  async confirm():Promise<string>{const status=await this.preparation.confirm({email:SYNTHETIC_EMAIL,token:SYNTHETIC_TOKEN,newPassword:SYNTHETIC_PASSWORD,confirmPassword:SYNTHETIC_PASSWORD});return status==='completed-synthetic'?'Synthetic reset confirmation completed; no account password was changed.':status==='expired'||status==='invalid'?'The synthetic reset token is invalid or expired.':status==='busy'?'A synthetic reset operation is already in progress.':'Synthetic reset confirmation was not accepted.';}
  clear():void{this.contextVersion++;this.delivered=false;this.expiresAtUtc='';for(const listener of this.listeners)listener();}
}
