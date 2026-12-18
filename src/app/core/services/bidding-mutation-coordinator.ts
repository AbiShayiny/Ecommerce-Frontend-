import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { validOrderId } from '../api/order-id';

export interface BiddingMutationClaim {
  key:string; userScope:string; feature:'buyer'|'supplier'; resourceType:string; resourceId:string;
  mutationType:string; trackingId:string; tabId:string; fence:number; createdAt:number; heartbeatAt:number;
  state:'in-flight'|'reconciliation-required';
}
export interface ConfirmedBiddingConversion { key:string; requestId:string; orderIds:string[]; confirmedAt:number; }

/** IndexedDB is authoritative. A notification or elapsed time never releases a claim. */
@Injectable({providedIn:'root'})
export class BiddingMutationCoordinator {
  private readonly tabId=crypto.randomUUID();
  private readonly channel=typeof BroadcastChannel==='undefined'?null:new BroadcastChannel('bidlify-bidding-mutations-v1');
  readonly changes=new Subject<void>();
  constructor(){if(this.channel)this.channel.onmessage=()=>this.changes.next();}
  private notify(key:string):void{this.channel?.postMessage({key});this.changes.next();}
  private async scope(userId:string):Promise<string>{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(userId));return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');}
  private async db():Promise<IDBDatabase> {
    if(typeof indexedDB==='undefined')throw new Error('Bidding mutation protection is unavailable.');
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('bidlify-bidding-mutations',2);
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('mutationLocks'))db.createObjectStore('mutationLocks',{keyPath:'key'});if(!db.objectStoreNames.contains('fencingCounters'))db.createObjectStore('fencingCounters');if(!db.objectStoreNames.contains('confirmedConversions'))db.createObjectStore('confirmedConversions',{keyPath:'key'});};
      request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Bidding mutation storage is blocked.'));request.onsuccess=()=>resolve(request.result);
    });
  }
  async claim(userId:string,feature:'buyer'|'supplier',resourceType:string,resourceId:string,mutationType:string):Promise<BiddingMutationClaim> {
    const userScope=await this.scope(userId);
    const key=JSON.stringify([userScope,feature,resourceType,resourceId]);
    const trackingId=crypto.randomUUID(),db=await this.db();
    try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction(['mutationLocks','fencingCounters'],'readwrite'),locks=tx.objectStore('mutationLocks'),counters=tx.objectStore('fencingCounters');
      let claim:BiddingMutationClaim|undefined;let conflict=false;
      const get=locks.get(key);get.onsuccess=()=>{if(get.result){conflict=true;if(get.result.state==='in-flight'&&Date.now()-get.result.heartbeatAt>30000)locks.put({...get.result,state:'reconciliation-required'});return;}const counter=counters.get(key);counter.onsuccess=()=>{const fence=(counter.result??0)+1;if(!Number.isSafeInteger(fence)){tx.abort();return;}const now=Date.now();claim={key,userScope,feature,resourceType,resourceId,mutationType,trackingId,tabId:this.tabId,fence,createdAt:now,heartbeatAt:now,state:'in-flight'};counters.put(fence,key);locks.add(claim);};};
      tx.oncomplete=()=>{this.notify(key);if(conflict)reject(new Error('A previous bidding change is unresolved.'));else resolve(claim!);};tx.onabort=()=>reject(new Error('Bidding mutation protection failed.'));tx.onerror=()=>{};
    });}finally{db.close();}
  }
  private async update(claim:BiddingMutationClaim,remove:boolean,state:'in-flight'|'reconciliation-required'='reconciliation-required'):Promise<boolean>{
    const db=await this.db();try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction('mutationLocks','readwrite'),store=tx.objectStore('mutationLocks');let matched=false;
      const get=store.get(claim.key);get.onsuccess=()=>{const current=get.result as BiddingMutationClaim|undefined;if(!current||current.trackingId!==claim.trackingId||current.fence!==claim.fence)return;if(state==='in-flight'&&current.state!=='in-flight')return;matched=true;if(remove)store.delete(claim.key);else store.put({...current,state,heartbeatAt:Date.now()});};
      tx.oncomplete=()=>{if(matched)this.notify(claim.key);resolve(matched);};tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};
    });}finally{db.close();}
  }
  release(claim:BiddingMutationClaim):Promise<boolean>{return this.update(claim,true);}
  uncertain(claim:BiddingMutationClaim):Promise<boolean>{return this.update(claim,false);}
  heartbeat(claim:BiddingMutationClaim):Promise<boolean>{return this.update(claim,false,'in-flight');}
  async completeConversion(claim:BiddingMutationClaim,orderIds:string[]):Promise<boolean>{
    const db=await this.db();try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction(['mutationLocks','confirmedConversions'],'readwrite'),locks=tx.objectStore('mutationLocks');let matched=false;
      const get=locks.get(claim.key);get.onsuccess=()=>{const current=get.result as BiddingMutationClaim|undefined;if(!current||current.trackingId!==claim.trackingId||current.fence!==claim.fence||current.userScope!==claim.userScope||current.feature!=='buyer'||claim.feature!=='buyer'||claim.resourceType!=='conversion')return;matched=true;const conversionKey=JSON.stringify([claim.key,claim.fence,claim.trackingId]);tx.objectStore('confirmedConversions').put({key:conversionKey,mutationKey:claim.key,trackingId:claim.trackingId,fence:claim.fence,orderIds:[...new Set(orderIds)],confirmedAt:Date.now()});locks.delete(claim.key);};
      tx.oncomplete=()=>{if(matched)this.notify(claim.key);resolve(matched);};tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};
    });}finally{db.close();}
  }
  async pending(userId:string,feature:'buyer'|'supplier'):Promise<BiddingMutationClaim[]>{
    const scope=await this.scope(userId),db=await this.db();try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction('mutationLocks','readwrite'),store=tx.objectStore('mutationLocks');let values:BiddingMutationClaim[]=[];
      const request=store.getAll();request.onsuccess=()=>{values=(request.result as BiddingMutationClaim[]).filter(v=>v.userScope===scope&&v.feature===feature).map(v=>{if(v.state==='in-flight'&&Date.now()-v.heartbeatAt>30000){const stale={...v,state:'reconciliation-required' as const};store.put(stale);return stale;}return v;});};
      tx.oncomplete=()=>resolve(values);tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};
    });}finally{db.close();}
  }
  async confirmedConversions(userId:string):Promise<ConfirmedBiddingConversion[]>{
    const scope=await this.scope(userId),db=await this.db();try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction('confirmedConversions','readonly'),request=tx.objectStore('confirmedConversions').getAll();let values:ConfirmedBiddingConversion[]=[];
      request.onsuccess=()=>{values=(request.result as unknown[]).flatMap(value=>{
        if(!value||typeof value!=='object')return [];const row=value as {key?:unknown;mutationKey?:unknown;orderIds?:unknown;confirmedAt?:unknown};
        if(typeof row.key!=='string'||!Array.isArray(row.orderIds)||row.orderIds.length===0||!row.orderIds.every(id=>typeof id==='string'&&validOrderId(id))||typeof row.confirmedAt!=='number'||!Number.isFinite(row.confirmedAt))return [];
        let key:unknown;try{key=JSON.parse(typeof row.mutationKey==='string'?row.mutationKey:row.key);}catch{return [];}
        if(!Array.isArray(key)||key.length!==4||key[0]!==scope||key[1]!=='buyer'||key[2]!=='conversion'||typeof key[3]!=='string'||!/^[1-9][0-9]{0,18}$/.test(key[3])||BigInt(key[3])>9223372036854775807n)return [];
        return [{key:row.key,requestId:key[3],orderIds:[...new Set(row.orderIds as string[])],confirmedAt:row.confirmedAt}];
      });};
      tx.oncomplete=()=>resolve(values);tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};
    });}finally{db.close();}
  }
}
