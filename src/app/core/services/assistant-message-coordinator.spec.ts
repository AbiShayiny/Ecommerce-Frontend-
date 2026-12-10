import { beforeEach,describe,expect,it } from 'vitest';
import type { AssistantSubmission } from '../api/assistant-api';
import { CommittedOperationReceipt,PendingOperation } from './operation-recovery';
import { AssistantMessageAdapter,AssistantMessageCoordinator } from './assistant-message-coordinator';

const conversationId='11111111-1111-4111-8111-111111111111';
const operationId='44444444-4444-4444-8444-444444444444';
const buyerMessageId='22222222-2222-4222-8222-222222222222';
const assistantMessageId='33333333-3333-4333-8333-333333333333';

function setup(){
 const values=new Map<string,string>();
 let session:{userId:string;version:number;buyer:boolean}|null={userId:'synthetic-buyer',version:1,buyer:true};
 let mockedReceipt:CommittedOperationReceipt<AssistantSubmission>|null=null;
 let onSubmit:(operation:PendingOperation)=>void|Promise<void>=()=>{};
 let lockHeld=false;
 const submission:AssistantSubmission={conversationId,buyerMessage:{messageId:buyerMessageId,sequenceNumber:1,role:'Buyer',content:'Synthetic question',createdAtUtc:'2026-01-01T00:00:00Z'},assistantMessage:{messageId:assistantMessageId,sequenceNumber:2,role:'Assistant',content:'Synthetic answer',createdAtUtc:'2026-01-01T00:00:01Z'},recommendations:[]};
 const calls={submit:[] as PendingOperation[],receipt:[] as string[]};
 const adapter:AssistantMessageAdapter={
  session:()=>session,
  readOwnedConversation:async id=>({conversationId:id}),
  submit:async(_id,_message,operation)=>{calls.submit.push(operation);await onSubmit(operation);},
  receipt:async id=>{calls.receipt.push(id);return mockedReceipt;},
  locks:{request:((_name:unknown,_options:unknown,callback:(lock:Lock|null)=>unknown)=>{if(lockHeld)return callback(null);lockHeld=true;try{return Promise.resolve(callback({} as Lock)).finally(()=>lockHeld=false);}catch(error){lockHeld=false;throw error;}}) as LockManager['request']},
  storage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);},removeItem:key=>{values.delete(key);}},
  operationId:()=>operationId,
  timeoutMs:25
 };
 return {
  coordinator:new AssistantMessageCoordinator(adapter),adapter,submission,calls,values,
  setReceipt(value:CommittedOperationReceipt<AssistantSubmission>|null){mockedReceipt=value;},
  onSubmit(value:(operation:PendingOperation)=>void|Promise<void>){onSubmit=value;},
  switchAccount(){session={userId:'other-buyer',version:2,buyer:true};}
 };
}

function committed(operation:PendingOperation,submission:AssistantSubmission):CommittedOperationReceipt<AssistantSubmission>{
 return {...operation,status:'committed',result:submission};
}

describe('mock Assistant message recovery',()=>{
 let f:ReturnType<typeof setup>;
 beforeEach(()=>{f=setup();});

 it('binds actor, session, conversation, operation and exact message intent to the committed receipt',async()=>{
  f.onSubmit(operation=>f.setReceipt(committed(operation,f.submission)));
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('confirmed');
  expect(f.calls.submit).toHaveLength(1);
  expect(f.calls.submit[0]).toMatchObject({actorId:'synthetic-buyer',sessionVersion:1,targetId:conversationId,action:'assistant-message',operationId,expectedVersion:null});
  expect(f.calls.submit[0].fingerprint).toMatch(/^[0-9a-f]{64}$/);
  expect(f.calls.receipt).toEqual([operationId]);
  expect(f.values.size).toBe(0);
 });

 it('retains uncertainty after timeout and recovers a matching receipt without replay',async()=>{
  f.onSubmit(()=>new Promise<void>(()=>{}));
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('unresolved');
  const key=`bidlify-assistant-message:synthetic-buyer:${conversationId}`;
  const marker=JSON.parse(f.values.get(key)!) as PendingOperation;
  expect(marker.operationId).toBe(operationId);
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('unresolved');
  expect(f.calls.submit).toHaveLength(1);
  f.setReceipt(committed(marker,f.submission));
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('confirmed');
  expect(f.calls.submit).toHaveLength(1);
  expect(f.values.has(key)).toBe(false);
 });

 it('rejects mismatched operation receipts and preserves uncertainty',async()=>{
  f.onSubmit(operation=>f.setReceipt({...committed(operation,f.submission),actorId:'different-buyer'}));
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('unresolved');
  expect(f.values.size).toBe(1);
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('unresolved');
  expect(f.calls.submit).toHaveLength(1);
 });

 it('rejects conflicting message intent without replaying an unresolved operation',async()=>{
  f.onSubmit(()=>{throw new Error('uncertain mock response');});
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('unresolved');
  expect(await f.coordinator.send(conversationId,'Different question')).toBe('unresolved');
  expect(f.calls.submit).toHaveLength(1);
 });

 it('does not replay an opaque marker left by the previous coordinator',async()=>{
  f.values.set(`bidlify-assistant-pending:synthetic-buyer:${conversationId}`,operationId);
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('unresolved');
  expect(f.calls.submit).toHaveLength(0);
 });

 it('blocks concurrent duplicate message submissions',async()=>{
  let entered!:()=>void;
  let release!:()=>void;
  const started=new Promise<void>(resolve=>entered=resolve);
  const gate=new Promise<void>(resolve=>release=resolve);
  f.onSubmit(async()=>{entered();await gate;});
  const first=f.coordinator.send(conversationId,'Synthetic question');
  await started;
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('busy');
  release();
  expect(await first).toBe('unresolved');
  expect(f.calls.submit).toHaveLength(1);
 });

 it('does not accept a response after Buyer session changes',async()=>{
  f.onSubmit(operation=>{f.setReceipt(committed(operation,f.submission));f.switchAccount();});
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('session-changed');
  expect(f.values.size).toBe(1);
 });

 it('checks conversation ownership and rejects invalid provider response shapes',async()=>{
  f.adapter.readOwnedConversation=async()=>null;
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('rejected');
  expect(f.calls.submit).toHaveLength(0);
  f.adapter.readOwnedConversation=async id=>({conversationId:id});
  f.onSubmit(operation=>f.setReceipt(committed(operation,{...f.submission,conversationId:'different-conversation'})));
  expect(await f.coordinator.send(conversationId,'Synthetic question')).toBe('unresolved');
  expect(f.values.size).toBe(1);
 });
});
