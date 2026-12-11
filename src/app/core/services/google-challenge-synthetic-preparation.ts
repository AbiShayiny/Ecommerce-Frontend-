import type { GoogleChallengeRequest, GoogleChallengeResponse } from '../api/authentication-api';
import type { SessionState } from './auth.service';

export type SyntheticChallengeStatus = 'idle'|'loading'|'prepared'|'expired'|'unavailable'|'rejected';
export interface SyntheticChallengeState { status:SyntheticChallengeStatus; message:string; }
export interface SyntheticChallengeContext { version:number; session:SessionState; }

/** All provider and network behavior is supplied by a synthetic adapter. */
export interface SyntheticGoogleChallengePorts {
  context():SyntheticChallengeContext;
  subscribeContextChanges(onChange:()=>void):()=>void;
  isMockConfigured():boolean;
  requestChallengeMock(body:GoogleChallengeRequest):Promise<unknown>;
  now():number;
}

/** In-memory challenge preparation only. It never invokes Google or changes authentication state. */
export class SyntheticGoogleChallengePreparation {
  private challenge:GoogleChallengeResponse|null=null;
  private preparedVersion:number|null=null;
  private stateValue:SyntheticChallengeState={status:'idle',message:''};
  private generation=0;
  private inFlight=false;
  private disposed=false;
  private expiryTimer:ReturnType<typeof setTimeout>|null=null;
  private readonly unsubscribe:()=>void;

  constructor(private readonly ports:SyntheticGoogleChallengePorts) {
    this.unsubscribe=ports.subscribeContextChanges(()=>this.clear());
  }

  get state():Readonly<SyntheticChallengeState> {
    try {
      if(this.challenge) {
        const context=this.ports.context();
        if(context.session.status!=='unauthenticated'||context.version!==this.preparedVersion||!this.ports.isMockConfigured())this.clear();
      }
      this.expireIfNeeded();
    } catch { this.clear();this.stateValue={status:'unavailable',message:'Synthetic challenge preparation is unavailable.'}; }
    return this.stateValue;
  }

  private discard():void {
    this.challenge=null;
    this.preparedVersion=null;
    if(this.expiryTimer!==null)clearTimeout(this.expiryTimer);
    this.expiryTimer=null;
  }

  clear():void {
    this.generation++;
    this.discard();
    this.stateValue={status:'idle',message:''};
  }

  dispose():void {
    if(this.disposed)return;
    this.disposed=true;
    this.clear();
    this.unsubscribe();
  }

  private expireIfNeeded():void {
    if(this.challenge&&(!Number.isFinite(this.ports.now())||this.ports.now()>=Date.parse(this.challenge.expiresAtUtc))) {
      this.discard();
      this.stateValue={status:'expired',message:'The synthetic challenge expired.'};
    }
  }

  async prepare():Promise<SyntheticChallengeStatus> {
    if(this.disposed)return 'unavailable';
    if(this.inFlight)return 'unavailable';
    this.clear();
    let context:SyntheticChallengeContext;
    try {
      context=this.ports.context();
      if(!Number.isSafeInteger(context.version)||context.session.status!=='unauthenticated') {
        this.stateValue={status:'rejected',message:'The authentication context is not available for a challenge.'};
        return 'rejected';
      }
      if(!this.ports.isMockConfigured()) {
        this.stateValue={status:'unavailable',message:'Synthetic Google configuration is unavailable.'};
        return 'unavailable';
      }
    } catch {
      this.stateValue={status:'unavailable',message:'Synthetic challenge preparation is unavailable.'};
      return 'unavailable';
    }
    const generation=this.generation;
    const current=()=>{
      try {
        const now=this.ports.context();
        return !this.disposed&&this.generation===generation&&now.version===context.version&&now.session.status==='unauthenticated'&&this.ports.isMockConfigured();
      } catch { return false; }
    };
    this.inFlight=true;
    this.stateValue={status:'loading',message:''};
    try {
      const value=await this.ports.requestChallengeMock(null);
      if(!current()) { if(!this.disposed&&this.generation===generation)this.clear();return 'unavailable'; }
      const response=value as Partial<GoogleChallengeResponse>|null;
      const expiration=typeof response?.expiresAtUtc==='string'&&/(?:Z|[+-]\d\d:\d\d)$/.test(response.expiresAtUtc)?Date.parse(response.expiresAtUtc):NaN;
      const now=this.ports.now();
      if(!response||typeof response.nonce!=='string'||!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(response.nonce)||!Number.isFinite(expiration)||!Number.isFinite(now)) {
        this.stateValue={status:'rejected',message:'The synthetic challenge response could not be verified.'};return 'rejected';
      }
      if(expiration<=now) {
        this.stateValue={status:'expired',message:'The synthetic challenge expired.'};return 'expired';
      }
      this.challenge={nonce:response.nonce,expiresAtUtc:response.expiresAtUtc!};
      this.preparedVersion=context.version;
      this.stateValue={status:'prepared',message:'A synthetic challenge is prepared.'};
      this.expiryTimer=setTimeout(()=>this.expireIfNeeded(),Math.min(expiration-now,2147483647));
      return 'prepared';
    } catch(error) {
      if(!current()) { if(!this.disposed&&this.generation===generation)this.clear();return 'unavailable'; }
      const status=typeof error==='object'&&error!==null&&'status' in error?(error as {status:unknown}).status:null;
      const rejected=status===400||status===403||status===429;
      this.stateValue={status:rejected?'rejected':'unavailable',message:rejected?'The synthetic challenge request was rejected.':'Synthetic challenge preparation is unavailable.'};
      return this.stateValue.status;
    } finally { this.inFlight=false; }
  }

  /** Consumes the in-memory synthetic challenge once; it never authenticates a user. */
  takeOnce(expectedVersion?:number):GoogleChallengeResponse|null {
    if(this.disposed)return null;
    try {
      this.expireIfNeeded();
      if(!this.challenge)return null;
      const context=this.ports.context();
      if(context.session.status!=='unauthenticated'||context.version!==this.preparedVersion||
        (expectedVersion!==undefined&&context.version!==expectedVersion)||!this.ports.isMockConfigured()) { this.clear();return null; }
      const value=this.challenge;
      this.clear();
      return value;
    } catch { this.clear();return null; }
  }
}
