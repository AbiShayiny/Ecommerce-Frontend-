import type { BiddingReceiptApi } from '../../../../core/api/bidding-receipt-api';
import type { CommittedOperationReceipt, PendingOperation } from '../../../../core/services/operation-recovery';
import { syntheticBiddingRecoveryState } from '../../../../core/services/synthetic-bidding-recovery-state';
import { BuyerLifecycleCoordinator, type BuyerLifecycleAdapter, type BuyerLifecycleSnapshot } from './bidding-mutation-preparation';

export type ExtendIntent = { action:'extend'; rowVersion:string; extensionMinutes:number; reason:string };
export type ExtendReceipt = CommittedOperationReceipt<{ requestId:string; rowVersion:string }>;
export type ExtendOutcome = 'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed';
export type ExtendPreparationState = { status:'idle'|'loading'|ExtendOutcome; message:string };

/** Synthetic owned evidence, including the pinned-policy eligibility and current server deadline. */
export type SyntheticExtendSnapshot = BuyerLifecycleSnapshot & {
  canExtend:boolean; maximumExtensionMinutes:number; deadlineUtc:string; serverTimeUtc:string;
};
export interface SyntheticBuyerExtendPorts {
  session:BuyerLifecycleAdapter['session'];
  readOwned(requestId:string):Promise<SyntheticExtendSnapshot>;
  extendMock(requestId:string,intent:ExtendIntent,marker:PendingOperation):Promise<ExtendReceipt>;
  receipt:Pick<BiddingReceiptApi,'lookupLifecycle'>;
  locks:BuyerLifecycleAdapter['locks'];
  storage:BuyerLifecycleAdapter['storage'];
  operationId:BuyerLifecycleAdapter['operationId'];
}

const utcInstant=(value:unknown):number=>{
  if(typeof value!=='string')return NaN;
  const match=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d{1,7})?(?:Z|([+-])(\d\d):(\d\d))$/.exec(value);
  if(!match)return NaN;
  const [,y,m,d,h,minute,second,,offsetHour,offsetMinute]=match;
  const year=Number(y),month=Number(m),day=Number(d),leap=year%4===0&&(year%100!==0||year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  if(year<1||month<1||month>12||day<1||day>days[month-1]||Number(h)>23||Number(minute)>59||Number(second)>59||
    (offsetHour!==undefined&&(Number(offsetHour)>14||Number(offsetMinute)>59||(Number(offsetHour)===14&&Number(offsetMinute)!==0))))return NaN;
  return Date.parse(value);
};
const maximumDeadline=Date.parse('9999-12-31T23:59:59.999Z');
const minimumInstant=Date.parse('0001-01-01T00:00:00Z');

/** Synthetic preparation only; no production extension control constructs this adapter. */
export class SyntheticBuyerExtendPreparation {
  private readonly coordinator:BuyerLifecycleCoordinator;
  private currentState:ExtendPreparationState={status:'idle',message:''};

  constructor(ports:SyntheticBuyerExtendPorts) {
    this.coordinator=new BuyerLifecycleCoordinator({
      session:()=>ports.session(),
      readOwned:id=>ports.readOwned(id),
      canPrepare:(snapshot,intent)=>{
        if(intent.action!=='extend')return false;
        const evidence=snapshot as Partial<SyntheticExtendSnapshot>;
        const deadline=utcInstant(evidence.deadlineUtc),serverTime=utcInstant(evidence.serverTimeUtc),limit=evidence.maximumExtensionMinutes;
        return evidence.canExtend===true&&typeof limit==='number'&&Number.isSafeInteger(limit)&&limit>=1&&limit<=525600&&
          Number.isSafeInteger(intent.extensionMinutes)&&intent.extensionMinutes>=1&&intent.extensionMinutes<=limit&&
          typeof intent.reason==='string'&&intent.reason.length<=500&&Number.isFinite(deadline)&&Number.isFinite(serverTime)&&
          serverTime>=minimumInstant&&deadline>=minimumInstant&&serverTime<deadline&&deadline+intent.extensionMinutes*60000<=maximumDeadline;
      },
      dispatch:(id,intent,marker)=>{
        if(intent.action!=='extend'||marker.action!=='extend'||marker.targetId!==id||marker.expectedVersion!==intent.rowVersion)
          throw new Error('Invalid synthetic extension operation');
        return ports.extendMock(id,intent,marker);
      },
      receipt:(operationId,marker,intent)=>{
        if(intent.action!=='extend'||marker.action!=='extend'||marker.operationId!==operationId)return Promise.resolve(null);
        return ports.receipt.lookupLifecycle(marker,intent);
      },
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId()
    });
  }

  get state():Readonly<ExtendPreparationState> { return this.currentState; }
  get recoveryState() { return syntheticBiddingRecoveryState(this.currentState); }

  async extend(requestId:string,rowVersion:string,extensionMinutes:number,reason:string):Promise<ExtendOutcome> {
    if(this.currentState.status==='loading')return 'busy';
    this.currentState={status:'loading',message:''};
    try {
      const outcome=await this.coordinator.execute(requestId,{action:'extend',rowVersion,extensionMinutes,reason});
      const messages:Record<ExtendOutcome,string>={
        confirmed:'The synthetic extension receipt was confirmed.',
        rejected:'The request, extension policy, deadline or Buyer session could not be verified.',
        unresolved:'The extension outcome is unresolved. Keep the pending operation until its receipt can be verified.',
        busy:'Another extension recovery is in progress.',
        'session-changed':'The session changed before the extension outcome could be verified.'
      };
      this.currentState={status:outcome,message:messages[outcome]};
      return outcome;
    } catch {
      this.currentState={status:'unresolved',message:'The extension outcome could not be verified. Keep the pending operation.'};
      return 'unresolved';
    }
  }
}
