// Internal preparation only. These values are not wired to transaction controls or HTTP dispatch.
// Server-side ownership, current state, deadline and version checks remain authoritative.
const longId=(v:unknown):v is string=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const version=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9+/]{11}=$/.test(v);
export interface AwardSelectionEvidence { requestItemId:string; bidId:string; bidItemId:string; revision:number; quotationRowVersion:string; eligible:boolean; }
export interface AwardEligibilityEvidence { requestId:string; buyerId:string; sessionVersion:number; requestRowVersion:string; status:string; serverTimeUtc:string; awardDeadlineUtc:string; selections:AwardSelectionEvidence[]; }
export interface PreparedAward { requestId:string; requestRowVersion:string; paymentMethod:1|2; allocations:{biddingRequestItemId:string;supplierBidId:string;supplierBidItemId:string;latestRevisionNumber:number;quotationRowVersion:string}[]; }

export function prepareAward(evidence:AwardEligibilityEvidence, buyerId:string, sessionVersion:number,
  selected:readonly {requestItemId:string;bidId:string;bidItemId:string}[], paymentMethod:1|2):PreparedAward|null {
  const now=Date.parse(evidence?.serverTimeUtc),deadline=Date.parse(evidence?.awardDeadlineUtc);
  if(!evidence||evidence.buyerId!==buyerId||evidence.sessionVersion!==sessionVersion||!longId(evidence.requestId)||
    evidence.status!=='Closed'||!version(evidence.requestRowVersion)||!Number.isFinite(now)||!Number.isFinite(deadline)||now>=deadline||
    (paymentMethod!==1&&paymentMethod!==2)||!Array.isArray(selected)||selected.length<1||selected.length>25||!Array.isArray(evidence.selections))return null;
  const items=new Set<string>();const allocations:PreparedAward['allocations']=[];
  for(const selection of selected){
    if(!longId(selection.requestItemId)||!longId(selection.bidId)||!longId(selection.bidItemId)||items.has(selection.requestItemId))return null;
    const matches=evidence.selections.filter(row=>row.requestItemId===selection.requestItemId&&row.bidId===selection.bidId&&row.bidItemId===selection.bidItemId);
    if(matches.length!==1||!matches[0].eligible||!Number.isSafeInteger(matches[0].revision)||matches[0].revision<1||!version(matches[0].quotationRowVersion))return null;
    items.add(selection.requestItemId);allocations.push({biddingRequestItemId:selection.requestItemId,supplierBidId:selection.bidId,supplierBidItemId:selection.bidItemId,latestRevisionNumber:matches[0].revision,quotationRowVersion:matches[0].quotationRowVersion});
  }
  return {requestId:evidence.requestId,requestRowVersion:evidence.requestRowVersion,paymentMethod,allocations};
}

export type LifecycleIntent = {action:'publish';rowVersion:string}|{action:'cancel';rowVersion:string;reason:string}|{action:'extend';rowVersion:string;reason:string;extensionMinutes:number};
export function prepareLifecycle(requestId:string,buyerId:string,sessionVersion:number,
  snapshot:{id:string;buyerId:string;sessionVersion:number;rowVersion:string}, intent:LifecycleIntent):LifecycleIntent|null {
  if(!longId(requestId)||snapshot?.id!==requestId||snapshot.buyerId!==buyerId||snapshot.sessionVersion!==sessionVersion||!version(snapshot.rowVersion)||intent.rowVersion!==snapshot.rowVersion)return null;
  if(intent.action!=='publish'&&(!intent.reason||!intent.reason.trim()))return null;
  if(intent.action==='extend'&&(!Number.isSafeInteger(intent.extensionMinutes)||intent.extensionMinutes<=0))return null;
  return intent;
}

export interface BuyerLifecycleAdapter {
  session():{userId:string;version:number;buyer:boolean}|null;
  readOwned(requestId:string):Promise<{id:string;buyerId:string;sessionVersion:number;rowVersion:string}>;
  dispatch(requestId:string,intent:LifecycleIntent):Promise<{requestId:string;rowVersion:string}>;
  locks:Pick<LockManager,'request'>;
  storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
  operationId():string;
}

export interface BuyerAwardAdapter {
  session():{userId:string;version:number;buyer:boolean}|null;
  readOwnedEligibility(requestId:string):Promise<AwardEligibilityEvidence>;
  dispatch(prepared:PreparedAward):Promise<{awardId:string;biddingRequestId:string}>;
  locks:Pick<LockManager,'request'>;
  storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
  operationId():string;
}
// Mock-adapter boundary only: the existing server award POST is not a lossless Int64 contract.
export class BuyerAwardCoordinator {
  constructor(private readonly adapter:BuyerAwardAdapter){}
  async execute(requestId:string,selection:readonly {requestItemId:string;bidId:string;bidItemId:string}[],paymentMethod:1|2):Promise<'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed'> {
    const session=this.adapter.session();if(!session?.buyer||!session.userId||!longId(requestId))return 'rejected';
    const current=()=>{const now=this.adapter.session();return !!now&&now.buyer&&now.userId===session.userId&&now.version===session.version;};
    const key=`bidlify-award-pending:${session.userId}:${requestId}`;
    try{return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock)return 'busy';if(!current())return 'session-changed';if(this.adapter.storage.getItem(key)!==null)return 'unresolved';
      const evidence=await this.adapter.readOwnedEligibility(requestId);if(!current())return 'session-changed';
      if(evidence.requestId!==requestId)return 'rejected';const prepared=prepareAward(evidence,session.userId,session.version,selection,paymentMethod);if(!prepared)return 'rejected';
      const marker=this.adapter.operationId();if(!/^[0-9a-f-]{36}$/i.test(marker))return 'rejected';this.adapter.storage.setItem(key,marker);
      if(!current())return 'session-changed';const result=await this.adapter.dispatch(prepared);if(!current())return 'session-changed';
      if(!result||result.biddingRequestId!==requestId||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result.awardId)||this.adapter.storage.getItem(key)!==marker)return 'unresolved';
      this.adapter.storage.removeItem(key);return 'confirmed';
    });}catch{return current()?'unresolved':'session-changed';}
  }
}

// No production control constructs this adapter. A missing server receipt means an uncertain marker cannot be cleared here.
export class BuyerLifecycleCoordinator {
  constructor(private readonly adapter:BuyerLifecycleAdapter){}
  async execute(requestId:string,intent:LifecycleIntent):Promise<'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed'> {
    const session=this.adapter.session();if(!session?.buyer||!session.userId||!longId(requestId))return 'rejected';
    const current=()=>{const now=this.adapter.session();return !!now&&now.buyer&&now.userId===session.userId&&now.version===session.version;};
    const key=`bidlify-lifecycle-pending:${session.userId}:${requestId}`;
    try{return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock)return 'busy';if(!current())return 'session-changed';if(this.adapter.storage.getItem(key)!==null)return 'unresolved';
      const snapshot=await this.adapter.readOwned(requestId);if(!current())return 'session-changed';
      const prepared=prepareLifecycle(requestId,session.userId,session.version,snapshot,intent);if(!prepared)return 'rejected';
      const marker=this.adapter.operationId();if(!/^[0-9a-f-]{36}$/i.test(marker))return 'rejected';this.adapter.storage.setItem(key,marker);
      if(!current())return 'session-changed';const result=await this.adapter.dispatch(requestId,prepared);if(!current())return 'session-changed';
      if(!result||result.requestId!==requestId||!version(result.rowVersion)||this.adapter.storage.getItem(key)!==marker)return 'unresolved';
      this.adapter.storage.removeItem(key);return 'confirmed';
    });}catch{return current()?'unresolved':'session-changed';}
  }
}
