import { Injectable } from '@angular/core';
import type { AssistantSubmission } from '../api/assistant-api';
import { syntheticAssistantIntentHash, type SyntheticAssistantLookupResponse, type SyntheticAssistantReceiptLookup, type SyntheticAssistantReceiptRecord } from '../api/synthetic-assistant-receipt';
import type { PendingOperation } from './operation-recovery';
import { SyntheticAssistantPreparation } from './assistant-message-synthetic-preparation';

const BUYER_ID='44444444-4444-4444-8444-444444444444';
const CONVERSATION_ID='55555555-5555-4555-8555-555555555555';

class SyntheticAssistantStorage implements Pick<Storage,'getItem'|'setItem'|'removeItem'> {
  private readonly values=new Map<string,string>();
  getItem(key:string):string|null{return this.values.get(key)??null;}
  setItem(key:string,value:string):void{this.values.set(key,value);}
  removeItem(key:string):void{this.values.delete(key);}
}

const syntheticLocks=({
  request:(name:string,_options:unknown,callback:(lock:Lock|null)=>Promise<unknown>)=>Promise.resolve(callback({name,mode:'exclusive'} as Lock))
} as unknown) as Pick<LockManager,'request'>;

type StoredReceipt={conversationId:string;operationId:string;message:string;intentHash:string;result:AssistantSubmission};

/** Development-only Assistant composition. It never invokes an AI provider or production history endpoint. */
@Injectable({providedIn:'root'})
export class DevelopmentAssistantIntegration {
  readonly conversationId=CONVERSATION_ID;
  readonly defaultMessage='synthetic: recommend a laptop';
  private readonly storage=new SyntheticAssistantStorage();
  private readonly receipts=new Map<string,StoredReceipt>();
  private readonly listeners=new Set<()=>void>();
  private sequence=200;
  private readonly session={userId:BUYER_ID,version:1,buyer:true} as const;
  private readonly preparation:SyntheticAssistantPreparation;
  private readonly receiptLookup:SyntheticAssistantReceiptLookup={lookup:async request=>{
    const value=this.receipts.get(request.operationId);
    if(!value||value.conversationId.toLowerCase()!==request.conversationId.toLowerCase()||value.intentHash!==request.intentHash)return null;
    const response:SyntheticAssistantLookupResponse={status:'durable-committed-synthetic',operationId:value.operationId,conversationId:value.conversationId,intentHash:value.intentHash,result:value.result};
    return response;
  }};
  private readonly receiptRecord:SyntheticAssistantReceiptRecord={record:async request=>{
    const intentHash=await syntheticAssistantIntentHash(request.message);
    if(!intentHash||request.result.conversationId.toLowerCase()!==request.conversationId.toLowerCase())throw new Error('Invalid synthetic Assistant receipt');
    this.receipts.set(request.operationId,{conversationId:request.conversationId,operationId:request.operationId,message:request.message,intentHash,result:request.result});
  }};

  constructor(){
    this.preparation=new SyntheticAssistantPreparation({
      session:()=>this.session,
      readOwnedConversation:async id=>id.toLowerCase()===CONVERSATION_ID?{conversationId:CONVERSATION_ID}:null,
      submitMock:async (id,message,operation)=>this.mockSubmission(id,message,operation),
      record:this.receiptRecord,receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,
      operationId:()=>this.nextOperationId(),timeoutMs:5000,isCurrentConversation:id=>id.toLowerCase()===CONVERSATION_ID,
      subscribeContextChanges:(onChange:()=>void)=>{this.listeners.add(onChange);return()=>this.listeners.delete(onChange);}
    });
  }

  async send(message:string):Promise<string>{await this.preparation.send(CONVERSATION_ID,message);return this.preparation.state.message;}
  clear():void{this.preparation.invalidate();for(const listener of this.listeners)listener();}

  private nextOperationId():string{return `00000000-0000-4000-8000-${(this.sequence++).toString(16).padStart(12,'0')}`;}
  private async mockSubmission(id:string,message:string,operation:PendingOperation):Promise<AssistantSubmission>{
    const createdAtUtc=new Date().toISOString();
    return {conversationId:id,buyerMessage:{messageId:operation.operationId,sequenceNumber:1,role:'Buyer',content:message,createdAtUtc},
      assistantMessage:{messageId:`00000000-0000-4000-8000-${(this.sequence++).toString(16).padStart(12,'0')}`,sequenceNumber:2,role:'Assistant',content:'synthetic: Mock assistant response prepared; no provider response is implied.',createdAtUtc},recommendations:[]};
  }
}
