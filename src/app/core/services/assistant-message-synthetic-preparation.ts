import type { AssistantSubmission } from '../api/assistant-api';
import { syntheticAssistantIntentHash, type SyntheticAssistantLookupResponse, type SyntheticAssistantReceiptLookup, type SyntheticAssistantReceiptRecord } from '../api/synthetic-assistant-receipt';
import { AssistantMessageCoordinator, type AssistantMessageAdapter } from './assistant-message-coordinator';
import { operationFingerprint, type CommittedOperationReceipt, type PendingOperation } from './operation-recovery';

export type SyntheticAssistantStatus = 'idle'|'loading'|'recovered'|'unresolved'|'rejected'|'unavailable'|'busy'|'session-changed';
export interface SyntheticAssistantPorts {
  session:AssistantMessageAdapter['session'];
  readOwnedConversation:AssistantMessageAdapter['readOwnedConversation'];
  submitMock:(id:string,message:string,operation:PendingOperation)=>Promise<AssistantSubmission>;
  record:SyntheticAssistantReceiptRecord;
  receipt:SyntheticAssistantReceiptLookup;
  locks:AssistantMessageAdapter['locks'];
  storage:AssistantMessageAdapter['storage'];
  operationId:AssistantMessageAdapter['operationId'];
  timeoutMs:number;
  isCurrentConversation(id:string):boolean;
  subscribeContextChanges(onChange:()=>void):()=>void;
}

/** Explicit fixture boundary. It never invokes the production message endpoint or provider. */
export class SyntheticAssistantPreparation {
  private stateValue:{status:SyntheticAssistantStatus;message:string}={status:'idle',message:''};
  private readonly coordinator:AssistantMessageCoordinator;
  private readonly unsubscribe:()=>void;
  private generation=0;
  private disposed=false;
  private activeId:string|null=null;
  private lookupUnavailable=false;
  private inFlight=false;

  constructor(private readonly ports:SyntheticAssistantPorts) {
    this.unsubscribe=ports.subscribeContextChanges(()=>this.invalidate());
    this.coordinator=new AssistantMessageCoordinator({
      session:()=>this.activeId&&!this.disposed&&ports.isCurrentConversation(this.activeId)?ports.session():null,
      readOwnedConversation:id=>ports.readOwnedConversation(id),
      submit:async(id,message,marker)=>{
        const result=await ports.submitMock(id,message,marker);
        return ports.record.record({conversationId:id,operationId:marker.operationId,message,result});
      },
      receipt:(id,marker,message)=>this.lookup(id,marker,message),
      locks:ports.locks,storage:ports.storage,operationId:()=>ports.operationId(),timeoutMs:ports.timeoutMs
    });
  }
  get state():Readonly<{status:SyntheticAssistantStatus;message:string}> { return this.stateValue; }
  invalidate():void { this.generation++;this.activeId=null;this.stateValue={status:'idle',message:''}; }
  dispose():void { if(this.disposed)return;this.disposed=true;this.invalidate();this.unsubscribe(); }

  private async lookup(id:string,marker:PendingOperation,message:string):Promise<CommittedOperationReceipt<AssistantSubmission>|null> {
    const session=this.ports.session();
    if(!session?.buyer||session.userId!==marker.actorId||session.version!==marker.sessionVersion||marker.operationId!==id||
      marker.action!=='assistant-message'||marker.expectedVersion!==null||!this.activeId||
      !this.ports.isCurrentConversation(this.activeId)||marker.targetId!==this.activeId.toLowerCase()||
      marker.fingerprint!==await operationFingerprint({message}))return null;
    const intentHash=await syntheticAssistantIntentHash(message);
    if(!intentHash)return null;
    let response:unknown;
    try { response=await this.ports.receipt.lookup({conversationId:marker.targetId,operationId:id,intentHash}); }
    catch (error) {
      if(!(typeof error==='object'&&error!==null&&'status' in error&&(error as {status:unknown}).status===409))this.lookupUnavailable=true;
      return null;
    }
    const current=this.ports.session();
    if(this.disposed||!this.activeId||!this.ports.isCurrentConversation(this.activeId)||!current?.buyer||
      current.userId!==marker.actorId||current.version!==marker.sessionVersion||!response||typeof response!=='object')return null;
    const receipt=response as Partial<SyntheticAssistantLookupResponse>;
    if((receipt.status!=='committed-synthetic'&&receipt.status!=='durable-committed-synthetic')||receipt.operationId?.toLowerCase()!==id.toLowerCase()||
      receipt.conversationId?.toLowerCase()!==marker.targetId||receipt.intentHash!==intentHash||!receipt.result)return null;
    return {...marker,status:'committed',result:receipt.result};
  }

  async send(conversationId:string,message:string):Promise<SyntheticAssistantStatus> {
    if(this.disposed)return 'unavailable';
    if(this.inFlight)return 'busy';
    if(!this.ports.isCurrentConversation(conversationId)||!message.trim().startsWith('synthetic:')) {
      this.stateValue={status:'rejected',message:'A current synthetic conversation and message are required.'};return 'rejected';
    }
    this.activeId=conversationId;this.lookupUnavailable=false;this.inFlight=true;
    const generation=this.generation;
    this.stateValue={status:'loading',message:''};
    try {
      const outcome=await this.coordinator.send(conversationId,message);
      if(this.disposed||generation!==this.generation)return 'session-changed';
      if(!this.ports.isCurrentConversation(conversationId)) { this.invalidate();return 'session-changed'; }
      const status:SyntheticAssistantStatus=outcome==='confirmed'?'recovered':outcome==='unresolved'&&this.lookupUnavailable?'unavailable':outcome;
      const messages:Record<Exclude<SyntheticAssistantStatus,'idle'|'loading'>,string>={
        recovered:'Synthetic message evidence recovered; no provider response is implied.',
        unresolved:'The synthetic message outcome remains unresolved.',
        rejected:'The synthetic message or conversation was rejected.',
        unavailable:'Synthetic receipt lookup is unavailable; the pending operation remains unresolved.',
        busy:'Another synthetic message operation is in progress.',
        'session-changed':'The conversation or session changed.'
      };
      this.stateValue={status,message:messages[status as keyof typeof messages]};return status;
    } catch {
      if(this.disposed||generation!==this.generation)return 'session-changed';
      this.stateValue={status:'unresolved',message:'The synthetic message outcome remains unresolved.'};return 'unresolved';
    } finally { this.inFlight=false; }
  }
}
