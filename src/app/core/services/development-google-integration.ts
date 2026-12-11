import { Injectable } from '@angular/core';
import type { GoogleChallengeRequest, GoogleChallengeResponse, GoogleSignInRequest } from '../api/authentication-api';
import type { SessionState } from './auth.service';
import { SyntheticGoogleChallengePreparation } from './google-challenge-synthetic-preparation';
import { SyntheticGoogleSignInPreparation } from './google-sign-in-synthetic-preparation';

const SYNTHETIC_USER_ID='33333333-3333-4333-8333-333333333333';
const SYNTHETIC_SUBJECT='google-subject-api13';
const SYNTHETIC_EMAIL='buyer-api13@integration.test';

const syntheticLocks=({
  request:(name:string,_options:unknown,callback:(lock:Lock|null)=>Promise<unknown>)=>Promise.resolve(callback({name,mode:'exclusive'} as Lock))
} as unknown) as Pick<LockManager,'request'>;

/** Development-only Google flow composition. It never invokes Google or creates an AuthService session. */
@Injectable({providedIn:'root'})
export class DevelopmentGoogleIntegration {
  private readonly contextVersion=1;
  private readonly unauthenticated:SessionState={status:'unauthenticated'};
  private readonly listeners=new Set<()=>void>();
  private readonly challenge:SyntheticGoogleChallengePreparation;
  private readonly signInPreparation:SyntheticGoogleSignInPreparation;

  constructor(){
    const ports={
      context:()=>({version:this.contextVersion,session:this.unauthenticated}),
      subscribeContextChanges:(onChange:()=>void)=>{this.listeners.add(onChange);return()=>this.listeners.delete(onChange);},
      isMockConfigured:()=>true,
      now:()=>Date.now(),
      requestChallengeMock:async (_body:GoogleChallengeRequest):Promise<GoogleChallengeResponse>=>({
        nonce:'A'.repeat(43),expiresAtUtc:new Date(Date.now()+300000).toISOString()
      })
    };
    this.challenge=new SyntheticGoogleChallengePreparation(ports);
    this.signInPreparation=new SyntheticGoogleSignInPreparation(this.challenge,{
      ...ports,
      credentialMock:async (nonce:string)=>`synthetic-google|${SYNTHETIC_SUBJECT}|${SYNTHETIC_EMAIL}|${nonce}|Synthetic Buyer`,
      signInMock:async (request:GoogleSignInRequest)=>{
        const fields=request.credential.slice('synthetic-google|'.length).split('|');
        return {kind:'synthetic',subject:fields[0],email:fields[1],nonce:fields[2],userId:SYNTHETIC_USER_ID,role:'Buyer',accountEligible:true,accountCollision:false};
      },
      locks:syntheticLocks
    });
  }

  async prepareChallenge():Promise<string>{await this.challenge.prepare();return this.challenge.state.message;}
  async signIn():Promise<string>{await this.signInPreparation.signIn();return this.signInPreparation.state.message;}
  clear():void{this.signInPreparation.clear();for(const listener of this.listeners)listener();}
}
