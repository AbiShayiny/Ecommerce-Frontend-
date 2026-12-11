import type { AssistantSubmission } from '../api/assistant-api';
import { clearPending, CommittedOperationReceipt, operationFingerprint, PendingOperation, readPending, receiptMatches, validOperationId, writePending } from './operation-recovery';

// Internal mock-adapter boundary; the production Assistant composer/provider remains unavailable.
export interface AssistantMessageAdapter {
 session():{userId:string;version:number;buyer:boolean}|null;
 readOwnedConversation(id:string):Promise<{conversationId:string}|null>;
 submit(id:string,message:string,operation:PendingOperation):Promise<void>;
 receipt(operationId:string,marker:PendingOperation,message:string):Promise<CommittedOperationReceipt<AssistantSubmission>|null>;
 locks:Pick<LockManager,'request'>;
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
 operationId():string;
 timeoutMs:number;
}

const guid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)&&value!=='00000000-0000-0000-0000-000000000000';

export class AssistantMessageCoordinator {
 constructor(private readonly adapter:AssistantMessageAdapter){}

 async send(conversationId:string,message:string):Promise<'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed'> {
  const session=this.adapter.session();
  if(!session?.buyer||!session.userId||!guid(conversationId)||typeof message!=='string'||!message.trim()||message.length>2000)return 'rejected';
  if(!Number.isFinite(this.adapter.timeoutMs)||this.adapter.timeoutMs<=0)return 'rejected';
  const current=()=>{const now=this.adapter.session();return !!now&&now.buyer&&now.userId===session.userId&&now.version===session.version;};
  const targetId=conversationId.toLowerCase();
  const key=`bidlify-assistant-message:${session.userId}:${targetId}`;

  try {
   const binding={actorId:session.userId,sessionVersion:session.version,targetId,action:'assistant-message',
    fingerprint:await operationFingerprint({message:message.trim()}),expectedVersion:null};
   if(!current())return 'session-changed';
   return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
    if(!lock)return 'busy';
    if(!current())return 'session-changed';
    // Earlier coordinator versions stored an opaque marker that cannot be reconciled.
    if(this.adapter.storage.getItem(`bidlify-assistant-pending:${session.userId}:${targetId}`)!==null)return 'unresolved';
    const conversation=await this.adapter.readOwnedConversation(conversationId);
    if(!current())return 'session-changed';
    if(!conversation||!guid(conversation.conversationId)||conversation.conversationId.toLowerCase()!==targetId)return 'rejected';

    const pending=readPending(this.adapter.storage,key,binding);
    if(pending.kind==='invalid'||pending.kind==='mismatch')return 'unresolved';
    const validResult=(value:unknown,marker:PendingOperation):value is CommittedOperationReceipt<AssistantSubmission>=>
     receiptMatches<AssistantSubmission>(value,marker)&&this.validSubmission(value.result,targetId,message.trim());

    if(pending.kind==='match'){
     const receipt=await this.adapter.receipt(pending.marker.operationId,pending.marker,message.trim());
     if(!current())return 'session-changed';
     if(!validResult(receipt,pending.marker)||!clearPending(this.adapter.storage,key,pending.raw))return 'unresolved';
     return 'confirmed';
    }

    const operationId=this.adapter.operationId();
    if(!validOperationId(operationId))return 'rejected';
    const marker:PendingOperation={...binding,operationId};
    const raw=writePending(this.adapter.storage,key,marker);
    if(!current())return 'session-changed';
    let timer:ReturnType<typeof setTimeout>|undefined;
    try {
     await Promise.race([this.adapter.submit(conversationId,message.trim(),marker),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),this.adapter.timeoutMs);})]);
     if(!current())return 'session-changed';
     const receipt=await this.adapter.receipt(operationId,marker,message.trim());
     if(!current())return 'session-changed';
     if(!validResult(receipt,marker)||!clearPending(this.adapter.storage,key,raw))return 'unresolved';
     return 'confirmed';
    } finally {if(timer!==undefined)clearTimeout(timer);}
   });
  } catch {return current()?'unresolved':'session-changed';}
 }

 private validSubmission(value:AssistantSubmission,targetId:string,message:string):boolean {
  const buyer=value?.buyerMessage,assistant=value?.assistantMessage;
  return !!value&&guid(value.conversationId)&&value.conversationId.toLowerCase()===targetId&&!!buyer&&!!assistant&&
   guid(buyer.messageId)&&guid(assistant.messageId)&&buyer.messageId!==assistant.messageId&&buyer.role==='Buyer'&&assistant.role==='Assistant'&&
   Number.isSafeInteger(buyer.sequenceNumber)&&Number.isSafeInteger(assistant.sequenceNumber)&&buyer.sequenceNumber>0&&assistant.sequenceNumber===buyer.sequenceNumber+1&&
   buyer.content===message&&typeof assistant.content==='string'&&!!assistant.content.trim()&&Array.isArray(value.recommendations);
 }
}
