import { describe, expect, it } from 'vitest';
import { clearPending, operationFingerprint, PendingOperation, readPending, receiptMatches, writePending } from './operation-recovery';

const marker:PendingOperation={operationId:'11111111-1111-4111-8111-111111111111',actorId:'synthetic-buyer',sessionVersion:3,targetId:'9223372036854775807',action:'cancel',fingerprint:'a'.repeat(64),expectedVersion:'AQIDBAUGBwg='};
function storage(){const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value),removeItem:(key:string)=>values.delete(key),values};}

describe('synthetic operation recovery contract',()=>{
  it('stores only a deterministic digest of the intent payload',async()=>{const intent={reason:'private synthetic reason',price:125.5};const first=await operationFingerprint(intent);expect(first).toMatch(/^[0-9a-f]{64}$/);expect(first).toBe(await operationFingerprint(intent));expect(first).not.toContain(intent.reason);});
  it('binds recovery to the actor, session, target, action, fingerprint and expected version',()=>{const store=storage(),raw=writePending(store,'key',marker);expect(readPending(store,'key',marker)).toEqual({kind:'match',marker,raw});expect(readPending(store,'key',{...marker,action:'publish'}).kind).toBe('mismatch');expect(readPending(store,'key',{...marker,expectedVersion:'AAAAAAAAAAA='}).kind).toBe('mismatch');});
  it('accepts only an exact committed receipt and clears only its original marker',()=>{const store=storage(),raw=writePending(store,'key',marker);const receipt={...marker,status:'committed' as const,result:{requestId:marker.targetId}};expect(receiptMatches(receipt,marker)).toBe(true);expect(receiptMatches({...receipt,operationId:'22222222-2222-4222-8222-222222222222'},marker)).toBe(false);store.setItem('key',JSON.stringify({...marker,operationId:'33333333-3333-4333-8333-333333333333'}));expect(clearPending(store,'key',raw)).toBe(false);expect(store.getItem('key')).not.toBeNull();});
  it('keeps malformed markers distinguishable from no pending operation',()=>{const store=storage();expect(readPending(store,'key',marker).kind).toBe('none');store.setItem('key','not-json');expect(readPending(store,'key',marker).kind).toBe('invalid');});
});
