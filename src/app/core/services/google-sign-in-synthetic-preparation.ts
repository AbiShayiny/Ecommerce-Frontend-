import type { GoogleSignInRequest } from '../api/authentication-api';
import { SyntheticGoogleChallengePreparation, type SyntheticChallengeContext } from './google-challenge-synthetic-preparation';

export type SyntheticGoogleSignInStatus = 'idle'|'loading'|'completed-synthetic'|'expired'|'rejected'|'unavailable'|'busy';
export interface SyntheticGoogleSignInState { status:SyntheticGoogleSignInStatus; message:string; }

/** A deliberately token-free mock result; it cannot establish an application session. */
export interface SyntheticGoogleSignInResult {
  kind:'synthetic'; subject:string; email:string; nonce:string; userId:string; role:'Buyer';
  accountEligible:boolean; accountCollision:boolean;
}
export interface SyntheticGoogleSignInPorts {
  context():SyntheticChallengeContext;
  subscribeContextChanges(onChange:()=>void):()=>void;
  isMockConfigured():boolean;
  now():number;
  credentialMock(nonce:string):Promise<unknown>;
  signInMock(request:GoogleSignInRequest):Promise<unknown>;
  locks:Pick<LockManager,'request'>;
}

const guid=(value:unknown):value is string=>typeof value==='string'&&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)&&
  value!=='00000000-0000-0000-0000-000000000000';

/** Synthetic-only flow: it never invokes the real provider or writes an authenticated session. */
export class SyntheticGoogleSignInPreparation {
  private stateValue:SyntheticGoogleSignInState={status:'idle',message:''};
  private generation=0;
  private inFlight=false;
  private disposed=false;
  private completedVersion:number|null=null;
  private readonly unsubscribe:()=>void;

  constructor(private readonly challenge:SyntheticGoogleChallengePreparation,private readonly ports:SyntheticGoogleSignInPorts) {
    this.unsubscribe=ports.subscribeContextChanges(()=>this.clear());
  }
  get state():Readonly<SyntheticGoogleSignInState> {
    if(this.completedVersion!==null) {
      try { const context=this.ports.context();if(context.version!==this.completedVersion||context.session.status!=='unauthenticated'||!this.ports.isMockConfigured())this.clear(); }
      catch { this.clear(); }
    }
    return this.stateValue;
  }
  clear():void { this.generation++;this.completedVersion=null;this.challenge.clear();this.stateValue={status:'idle',message:''}; }
  dispose():void { if(this.disposed)return;this.disposed=true;this.clear();this.unsubscribe(); }

  async signIn():Promise<SyntheticGoogleSignInStatus> {
    if(this.disposed)return 'unavailable';
    if(this.inFlight)return 'busy';
    let context:SyntheticChallengeContext;
    try {
      context=this.ports.context();
      if(!Number.isSafeInteger(context.version)||context.session.status!=='unauthenticated') {
        this.clear();this.stateValue={status:'rejected',message:'The authentication context is not available for synthetic sign-in.'};return 'rejected';
      }
      if(!this.ports.isMockConfigured()) {
        this.clear();this.stateValue={status:'unavailable',message:'Synthetic Google configuration is unavailable.'};return 'unavailable';
      }
    } catch {
      this.clear();this.stateValue={status:'unavailable',message:'Synthetic sign-in is unavailable.'};return 'unavailable';
    }
    const generation=this.generation;
    const current=()=>{
      try { const now=this.ports.context();return !this.disposed&&this.generation===generation&&now.version===context.version&&now.session.status==='unauthenticated'&&this.ports.isMockConfigured(); }
      catch { return false; }
    };
    const stale=()=>{ if(!this.disposed&&this.generation===generation)this.clear();return 'unavailable' as const; };
    this.inFlight=true;this.stateValue={status:'loading',message:''};
    try {
      return await this.ports.locks.request('bidlify-synthetic-google-signin-v1',{mode:'exclusive',ifAvailable:true},async (lock):Promise<SyntheticGoogleSignInStatus>=>{
        if(!lock) { if(current())this.stateValue={status:'busy',message:'Another synthetic sign-in is in progress.'};return 'busy'; }
        if(!current())return stale();
        if(this.challenge.state.status==='expired') { this.stateValue={status:'expired',message:'The synthetic challenge expired.'};return 'expired'; }
        const challenge=this.challenge.takeOnce(context.version);
        if(!challenge) { this.stateValue={status:'rejected',message:'A current synthetic challenge is required.'};return 'rejected'; }
        const expires=Date.parse(challenge.expiresAtUtc);
        const validTime=()=>Number.isFinite(this.ports.now())&&this.ports.now()<expires;
        if(!validTime()) { this.stateValue={status:'expired',message:'The synthetic challenge expired.'};return 'expired'; }
        const value=await this.ports.credentialMock(challenge.nonce);
        if(!current())return stale();
        if(!validTime()) { this.stateValue={status:'expired',message:'The synthetic challenge expired.'};return 'expired'; }
        if(typeof value!=='string'||!value.startsWith('synthetic-google|')) {
          this.stateValue={status:'rejected',message:'The synthetic credential could not be verified.'};return 'rejected';
        }
        const fields=value.slice('synthetic-google|'.length).split('|');
        if(fields.length!==4||!fields[0].trim()||fields[0].length>450||!fields[1].endsWith('@integration.test')||
          fields[2]!==challenge.nonce||!fields[3].trim()||fields[3].length>200) {
          this.stateValue={status:'rejected',message:'The synthetic credential could not be verified.'};return 'rejected';
        }
        const response=await this.ports.signInMock({credential:value});
        if(!current())return stale();
        if(!validTime()) { this.stateValue={status:'expired',message:'The synthetic challenge expired.'};return 'expired'; }
        const result=response as Partial<SyntheticGoogleSignInResult>|null;
        if(!result||typeof result!=='object'||Object.keys(result).some(key=>!['kind','subject','email','nonce','userId','role','accountEligible','accountCollision'].includes(key))||
          result.kind!=='synthetic'||result.subject!==fields[0]||result.email!==fields[1]||result.nonce!==challenge.nonce||
          result.role!=='Buyer'||!guid(result.userId)||result.accountEligible!==true||result.accountCollision!==false) {
          this.stateValue={status:'rejected',message:'The synthetic sign-in response could not be verified.'};return 'rejected';
        }
        this.completedVersion=context.version;
        this.stateValue={status:'completed-synthetic',message:'Synthetic sign-in preparation completed; no application session was created.'};
        return 'completed-synthetic';
      });
    } catch(error) {
      if(!current()) { if(!this.disposed&&this.generation===generation)this.clear();return 'unavailable'; }
      const status=typeof error==='object'&&error!==null&&'status' in error?(error as {status:unknown}).status:null;
      const rejected=status===400||status===401||status===403||status===429;
      this.stateValue={status:rejected?'rejected':'unavailable',message:rejected?'The synthetic sign-in request was rejected.':'Synthetic sign-in is unavailable.'};
      return this.stateValue.status;
    } finally { this.inFlight=false; }
  }
}
