import { AssistantSubmission } from '../api/assistant-api';

// Internal mock-adapter boundary; the production composer remains unavailable.
export interface AssistantMessageAdapter {
 session():{userId:string;version:number;buyer:boolean}|null;
 readOwnedConversation(id:string):Promise<{conversationId:string}|null>;
 submit(id:string,message:string):Promise<AssistantSubmission>;
 locks:Pick<LockManager,'request'>;
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
 operationId():string;
 timeoutMs:number;
}
const guid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=='00000000-0000-0000-0000-000000000000';
export class AssistantMessageCoordinator {
 constructor(private readonly adapter:AssistantMessageAdapter){}
 async send(conversationId:string,message:string):Promise<'confirmed'|'rejected'|'unresolved'|'busy'|'session-changed'> {
  const session=this.adapter.session();if(!session?.buyer||!session.userId||!guid(conversationId)||typeof message!=='string'||!message.trim()||message.length>2000)return 'rejected';
  const current=()=>{const now=this.adapter.session();return !!now&&now.buyer&&now.userId===session.userId&&now.version===session.version;};
  const key=`bidlify-assistant-pending:${session.userId}:${conversationId.toLowerCase()}`;
  try{return await this.adapter.locks.request(key,{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock)return 'busy';if(!current())return 'session-changed';if(this.adapter.storage.getItem(key)!==null)return 'unresolved';
   const conversation=await this.adapter.readOwnedConversation(conversationId);if(!current())return 'session-changed';
   if(!conversation||conversation.conversationId.toLowerCase()!==conversationId.toLowerCase())return 'rejected';
   const marker=this.adapter.operationId();if(!guid(marker)||!Number.isFinite(this.adapter.timeoutMs)||this.adapter.timeoutMs<=0)return 'rejected';this.adapter.storage.setItem(key,marker);
   if(!current())return 'session-changed';
   let timer:ReturnType<typeof setTimeout>|undefined;
   try {
    const response=await Promise.race([this.adapter.submit(conversationId,message.trim()),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),this.adapter.timeoutMs);})]);
    if(!current())return 'session-changed';
    const a=response?.buyerMessage,b=response?.assistantMessage;
    if(!response||response.conversationId?.toLowerCase()!==conversationId.toLowerCase()||!a||!b||!guid(a.messageId)||!guid(b.messageId)||a.messageId===b.messageId||a.role!=='Buyer'||b.role!=='Assistant'||!Number.isSafeInteger(a.sequenceNumber)||!Number.isSafeInteger(b.sequenceNumber)||a.sequenceNumber<=0||b.sequenceNumber!==a.sequenceNumber+1||typeof a.content!=='string'||typeof b.content!=='string'||!Array.isArray(response.recommendations)||this.adapter.storage.getItem(key)!==marker)return 'unresolved';
    this.adapter.storage.removeItem(key);return 'confirmed';
   } finally {if(timer!==undefined)clearTimeout(timer);}
  });}catch{return current()?'unresolved':'session-changed';}
 }
}
