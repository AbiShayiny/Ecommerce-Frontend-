// Internal preparation only. These values are not wired to transaction controls or HTTP dispatch.
// Server-side ownership, current state, deadline and version checks remain authoritative.
import { clearPending, CommittedOperationReceipt, operationFingerprint, PendingOperation, readPending, receiptMatches, validOperationId, writePending } from '../../../../core/services/operation-recovery';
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
export type BuyerLifecycleSnapshot = {id:string;buyerId:string;sessionVersion:number;rowVersion:string;status:'Draft'|'Scheduled'|'Open'};
export function prepareLifecycle(requestId:string,buyerId:string,sessionVersion:number,
  snapshot:BuyerLifecycleSnapshot, intent:LifecycleIntent):LifecycleIntent|null {
  if(!longId(requestId)||snapshot?.id!==requestId||snapshot.buyerId!==buyerId||snapshot.sessionVersion!==sessionVersion||!version(snapshot.rowVersion)||intent.rowVersion!==snapshot.rowVersion)return null;
  if((intent.action==='publish'&&snapshot.status!=='Draft')||
    (intent.action==='cancel'&&snapshot.status!=='Open'&&snapshot.status!=='Scheduled')||
    (intent.action==='extend'&&snapshot.status!=='Open'))return null;
  if(intent.action!=='publish'&&(!intent.reason||!intent.reason.trim()))return null;
  if(intent.action==='extend'&&(!Number.isSafeInteger(intent.extensionMinutes)||intent.extensionMinutes<=0))return null;
  return intent;
}

export interface BuyerLifecycleAdapter {
  session():{userId:string;version:number;buyer:boolean}|null;
  readOwned(requestId:string):Promise<BuyerLifecycleSnapshot>;
  canPrepare?(snapshot:BuyerLifecycleSnapshot,intent:LifecycleIntent):boolean;
  // Synthetic adapter contract: dispatch returns only after mutation and receipt commit atomically.
  dispatch(requestId:string,intent:LifecycleIntent,operation:PendingOperation):Promise<CommittedOperationReceipt<{requestId:string;rowVersion:string}>>;
  receipt(operationId:string,marker:PendingOperation,intent:LifecycleIntent):Promise<CommittedOperationReceipt<{requestId:string;rowVersion:string}>|null>;
  locks:Pick<LockManager,'request'>;
  storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
  operationId():string;
}

export interface BuyerAwardAdapter {
  session():{userId:string;version:number;buyer:boolean}|null;
  readOwnedEligibility(requestId:string):Promise<AwardEligibilityEvidence>;
  // Eligibility is evidence for preparation only. dispatch's exact receipt establishes a commit.
  dispatch(prepared:PreparedAward,operation:PendingOperation):Promise<CommittedOperationReceipt<{awardId:string;biddingRequestId:string}>>;
  receipt(operationId:string,marker:PendingOperation,prepared:PreparedAward|null):Promise<CommittedOperationReceipt<{awardId:string;biddingRequestId:string}>|null>;
  locks:Pick<LockManager,'request'>;
  storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
  operationId():string;
}
// Synthetic adapter boundary only; no production award dispatch is enabled.
export class BuyerAwardCoordinator {
  constructor(private readonly adapter:BuyerAwardAdapter){}
  async execute(requestId:string,selection:readonly {requestItemId:string;bidId:string;bidItemId:string}[],paymentMethod:1|2):Promise<'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed'> {
    const session=this.adapter.session();if(!session?.buyer||!session.userId||!longId(requestId))return 'rejected';
    const current=()=>{const now=this.adapter.session();return !!now&&now.buyer&&now.userId===session.userId&&now.version===session.version;};
    const key=`bidlify-award-pending:${session.userId}:${requestId}`;
    try{
      const binding={actorId:session.userId,sessionVersion:session.version,targetId:requestId,action:'award',fingerprint:await operationFingerprint({selection,paymentMethod})};
      const committed=(receipt:unknown,marker:PendingOperation):boolean=>receiptMatches<{awardId:string;biddingRequestId:string}>(receipt,marker)&&
        receipt.result?.biddingRequestId===requestId&&typeof receipt.result.awardId==='string'&&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(receipt.result.awardId);
      return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock)return 'busy';if(!current())return 'session-changed';
      const pending=readPending(this.adapter.storage,key,binding);
      if(pending.kind==='invalid'||pending.kind==='mismatch')return 'unresolved';
      if(pending.kind==='match'){
        const receipt=await this.adapter.receipt(pending.marker.operationId,pending.marker,(pending.marker as PendingOperation & {preparedAward?:PreparedAward}).preparedAward??null);if(!current())return 'session-changed';
        if(!committed(receipt,pending.marker)||!clearPending(this.adapter.storage,key,pending.raw))return 'unresolved';
        return 'confirmed';
      }
      const evidence=await this.adapter.readOwnedEligibility(requestId);if(!current())return 'session-changed';
      if(evidence.requestId!==requestId)return 'rejected';const prepared=prepareAward(evidence,session.userId,session.version,selection,paymentMethod);if(!prepared)return 'rejected';
      const operationId=this.adapter.operationId();if(!validOperationId(operationId))return 'rejected';
      const marker:PendingOperation & {preparedAward:PreparedAward}={...binding,expectedVersion:prepared.requestRowVersion,operationId,preparedAward:prepared};
      const raw=writePending(this.adapter.storage,key,marker);
      if(!current())return 'session-changed';const receipt=await this.adapter.dispatch(prepared,marker);if(!current())return 'session-changed';
      if(!committed(receipt,marker)||!clearPending(this.adapter.storage,key,raw))return 'unresolved';
      return 'confirmed';
      });
    }catch{return current()?'unresolved':'session-changed';}
  }
}

// No production control constructs this adapter. A missing server receipt means an uncertain marker cannot be cleared here.
export class BuyerLifecycleCoordinator {
  constructor(private readonly adapter:BuyerLifecycleAdapter){}
  async execute(requestId:string,intent:LifecycleIntent):Promise<'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed'> {
    const session=this.adapter.session();if(!session?.buyer||!session.userId||!longId(requestId))return 'rejected';
    const current=()=>{const now=this.adapter.session();return !!now&&now.buyer&&now.userId===session.userId&&now.version===session.version;};
    const key=`bidlify-lifecycle-pending:${session.userId}:${requestId}`;
    try{
      const binding={actorId:session.userId,sessionVersion:session.version,targetId:requestId,action:intent.action,
        fingerprint:await operationFingerprint(intent)};
      const committed=(receipt:unknown,marker:PendingOperation):boolean=>receiptMatches<{requestId:string;rowVersion:string}>(receipt,marker)&&
        receipt.result?.requestId===requestId&&version(receipt.result.rowVersion);
      return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock)return 'busy';if(!current())return 'session-changed';
      const pending=readPending(this.adapter.storage,key,{...binding,expectedVersion:intent.rowVersion});
      if(pending.kind==='invalid'||pending.kind==='mismatch')return 'unresolved';
      if(pending.kind==='match'){
        const receipt=await this.adapter.receipt(pending.marker.operationId,pending.marker,intent);if(!current())return 'session-changed';
        if(!committed(receipt,pending.marker)||!clearPending(this.adapter.storage,key,pending.raw))return 'unresolved';
        return 'confirmed';
      }
      const snapshot=await this.adapter.readOwned(requestId);if(!current())return 'session-changed';
      const prepared=prepareLifecycle(requestId,session.userId,session.version,snapshot,intent);if(!prepared||this.adapter.canPrepare?.(snapshot,prepared)===false)return 'rejected';
      const operationId=this.adapter.operationId();if(!validOperationId(operationId))return 'rejected';
      const marker:PendingOperation={...binding,expectedVersion:prepared.rowVersion,operationId};
      const raw=writePending(this.adapter.storage,key,marker);
      if(!current())return 'session-changed';const receipt=await this.adapter.dispatch(requestId,prepared,marker);if(!current())return 'session-changed';
      if(!committed(receipt,marker)||!clearPending(this.adapter.storage,key,raw))return 'unresolved';
      return 'confirmed';
      });
    }catch{return current()?'unresolved':'session-changed';}
  }
}
