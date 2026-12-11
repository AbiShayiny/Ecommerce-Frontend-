import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ApiUrl } from './api-url';
import { BiddingReceiptApi } from './bidding-receipt-api';
import { operationFingerprint, PendingOperation } from '../services/operation-recovery';

it('uses .NET whitespace trimming and rejects noncanonical row versions',async()=>{
 TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
 const api=TestBed.inject(BiddingReceiptApi),http=TestBed.inject(HttpTestingController),id='1',row='AQIDBAUGBwg=',operationId='11111111-1111-4111-8111-111111111111';
 const intent={action:'cancel' as const,rowVersion:row,reason:'\u0085\uFEFFsynthetic\uFEFF\u0085'};
 const marker:PendingOperation={actorId:'buyer',sessionVersion:1,targetId:id,action:'cancel',fingerprint:await operationFingerprint(intent),expectedVersion:row,operationId};
 const pending=api.lookupLifecycle(marker,intent);let request:any;
 await vi.waitFor(()=>{request=http.expectOne(r=>r.url.includes(`bidding/operations/${operationId}`));});
 const json='{"action":"cancel","id":1,"rowVersion":"AQIDBAUGBwg=","reason":"\\uFEFFsynthetic\\uFEFF"}';
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))),x=>x.toString(16).padStart(2,'0')).join('');
 expect(request.request.headers.get('Bidding-Intent-Hash')).toBe(hash);
 request.flush({status:'committed',operationId,requestId:id,action:'cancel',result:{id,rowVersion:'AQIDBAUGBwh='}});
 expect(await pending).toBeNull();
 const invalid={...intent,rowVersion:'AQIDBAUGBwh='};
 expect(await api.lookupLifecycle({...marker,expectedVersion:invalid.rowVersion,fingerprint:await operationFingerprint(invalid)},invalid)).toBeNull();
 http.verify();
});

describe('synthetic authoritative bidding receipt lookup',()=>{
  it('sends the backend intent digest and confirms only the matching committed publish result',async()=>{
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const api=TestBed.inject(BiddingReceiptApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
    const id='9223372036854775807',row='AQIDBAUGBwg=',operationId='11111111-1111-4111-8111-111111111111',intent={action:'publish' as const,rowVersion:row};
    const marker:PendingOperation={actorId:'buyer',sessionVersion:1,targetId:id,action:'publish',fingerprint:await operationFingerprint(intent),expectedVersion:row,operationId};
    const lookup=api.lookupPublish(marker,intent);let req:any;
    await vi.waitFor(()=>{req=http.expectOne(r=>r.url===urls.resolve(`bidding/operations/${operationId}`));});
    expect(req.request.method).toBe('GET');expect(req.request.params.get('requestId')).toBe(id);expect(req.request.params.get('action')).toBe('publish');
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`{"action":"publish","id":${id},"rowVersion":"${row}"}`));
    expect(req.request.headers.get('Bidding-Intent-Hash')).toBe(Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join(''));
    req.flush({status:'committed',operationId,requestId:id,action:'publish',result:{id,rowVersion:row}});
    expect((await lookup)?.result).toEqual({requestId:id,rowVersion:row});
    expect(await api.lookupPublish(marker,{...intent,rowVersion:'AAAAAAAAAAA='})).toBeNull();http.verify();
  });
});

it('recovers an existing coordinator marker through the read-only transport without mutation replay',async()=>{
  TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
  const api=TestBed.inject(BiddingReceiptApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
  const {BuyerLifecycleCoordinator}=await import('../../features/buyer/pages/bidding-settings/bidding-mutation-preparation');
  const id='9223372036854775807',row='AQIDBAUGBwg=',operationId='11111111-1111-4111-8111-111111111111',intent={action:'publish' as const,rowVersion:row};
  const marker:PendingOperation={actorId:'buyer',sessionVersion:1,targetId:id,action:'publish',fingerprint:await operationFingerprint(intent),expectedVersion:row,operationId};
  const values=new Map<string,string>([[`bidlify-lifecycle-pending:buyer:${id}`,JSON.stringify(marker)]]),dispatch=vi.fn();
  const coordinator=new BuyerLifecycleCoordinator({session:()=>({userId:'buyer',version:1,buyer:true}),readOwned:vi.fn(),dispatch,
    receipt:()=>api.lookupPublish(marker,intent),storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);},removeItem:k=>{values.delete(k);}},
    locks:{request:((_name:unknown,_options:unknown,callback:(lock:object|null)=>unknown)=>Promise.resolve(callback({}))) as LockManager['request']},operationId:()=>operationId});
  const pending=coordinator.execute(id,intent);let request:any;await vi.waitFor(()=>{request=http.expectOne(r=>r.url===urls.resolve(`bidding/operations/${operationId}`));});
  request.flush({status:'committed',operationId,requestId:id,action:'publish',result:{id,rowVersion:row}});
  expect(await pending).toBe('confirmed');expect(dispatch).not.toHaveBeenCalled();expect(values.size).toBe(0);http.verify();
});

it.each([
 {action:'cancel' as const,intent:{action:'cancel' as const,rowVersion:'AQIDBAUGBwg=',reason:'  Synthetic reason  '},json:'{"action":"cancel","id":9223372036854775807,"rowVersion":"AQIDBAUGBwg=","reason":"Synthetic reason"}'},
 {action:'extend' as const,intent:{action:'extend' as const,rowVersion:'AQIDBAUGBwg=',reason:'Synthetic reason',extensionMinutes:15},json:'{"action":"extend","id":9223372036854775807,"RowVersion":"AQIDBAUGBwg=","ExtensionMinutes":15,"reason":"Synthetic reason"}'}
])('uses the Backend $action hash and recovers without replay',async({action,intent,json})=>{
 TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
 const api=TestBed.inject(BiddingReceiptApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),id='9223372036854775807',operationId='11111111-1111-4111-8111-111111111111';
 const marker:PendingOperation={actorId:'buyer',sessionVersion:1,targetId:id,action,fingerprint:await operationFingerprint(intent),expectedVersion:intent.rowVersion,operationId};
 const promise=api.lookupLifecycle(marker,intent);let req:any;await vi.waitFor(()=>{req=http.expectOne(r=>r.url===urls.resolve(`bidding/operations/${operationId}`));});
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))),x=>x.toString(16).padStart(2,'0')).join('');
 expect(req.request.headers.get('Bidding-Intent-Hash')).toBe(hash);
 req.flush({status:'committed',operationId,requestId:id,action,result:action==='extend'?{biddingRequestId:id,rowVersion:intent.rowVersion}:{id,rowVersion:intent.rowVersion}});
 expect((await promise)?.result.requestId).toBe(id);
 expect(await api.lookupLifecycle({...marker,fingerprint:'wrong'},intent)).toBeNull();
 expect(await api.lookupLifecycle(marker,{...intent,reason:'Unicode café'})).toBeNull();http.verify();
});

it.each(['submit','revise','withdraw'] as const)('looks up the exact synthetic Supplier %s intent',async kind=>{
 TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
 const api=TestBed.inject(BiddingReceiptApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),id='9223372036854775807',bidId='9223372036854775806',operationId='11111111-1111-4111-8111-111111111111',row='AQIDBAUGBwg=';
 const input={items:[{biddingRequestItemId:id,productId:8,quantity:1,unitPrice:25.5,warrantyMonths:12,deliveryDays:3,specifications:null,terms:null}],terms:'Offer',revisionReason:null};
 const intent=kind==='submit'?{kind,requestId:id,input}:kind==='revise'?{kind,requestId:id,bidId,input:{...input,rowVersion:row,revisionReason:'Updated'}}:{kind,requestId:id,bidId,input:{rowVersion:row,reason:'Synthetic'}};
 const marker:PendingOperation={actorId:'supplier',sessionVersion:1,targetId:id,action:kind,fingerprint:await operationFingerprint(intent),expectedVersion:kind==='submit'?null:row,operationId};
 const result=api.lookupOffer(marker,intent);let request:any;await vi.waitFor(()=>{request=http.expectOne(r=>r.url===urls.resolve(`bidding/operations/${operationId}`));});
 expect(request.request.params.get('action')).toBe(`offer-${kind}`);expect(request.request.headers.get('Bidding-Intent-Hash')).toMatch(/^[a-f0-9]{64}$/);
 const items=`[{"BiddingRequestItemId":${id},"ProductId":8,"Quantity":1,"UnitPrice":25.5,"WarrantyMonths":12,"DeliveryDays":3,"Specifications":null,"Terms":null}]`;
 const canonical=kind==='submit'?`{"action":"offer-submit","requestId":${id},"Items":${items},"Terms":"Offer"}`:kind==='revise'?`{"action":"offer-revise","id":${bidId},"RowVersion":"${row}","Items":${items},"Terms":"Offer","RevisionReason":"Updated"}`:`{"action":"offer-withdraw","id":${bidId},"RowVersion":"${row}","reason":"Synthetic"}`;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical))),v=>v.toString(16).padStart(2,'0')).join('');
 expect(request.request.headers.get('Bidding-Intent-Hash')).toBe(digest);
 request.flush({status:'committed',operationId,requestId:id,action:`offer-${kind}`,result:{id:bidId,biddingRequestId:id,rowVersion:row,status:kind==='withdraw'?'Withdrawn':'Active'}});
 expect((await result)?.result.id).toBe(bidId);expect(await api.lookupOffer({...marker,actorId:'supplier',fingerprint:'wrong'},intent)).toBeNull();http.verify();
});

it('looks up the exact persisted award selection and versions without replay',async()=>{
 TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
 const api=TestBed.inject(BiddingReceiptApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),id='9223372036854775807',operationId='11111111-1111-4111-8111-111111111111',row='AQIDBAUGBwg=',awardId='22222222-2222-4222-8222-222222222222';
 const selection=[{requestItemId:id,bidId:id,bidItemId:id}],paymentMethod=1 as const;
 const prepared={requestId:id,requestRowVersion:row,paymentMethod,allocations:[{biddingRequestItemId:id,supplierBidId:id,supplierBidItemId:id,latestRevisionNumber:2,quotationRowVersion:row}]};
 const marker:PendingOperation={actorId:'buyer',sessionVersion:1,targetId:id,action:'award',fingerprint:await operationFingerprint({selection,paymentMethod}),expectedVersion:row,operationId};
 expect(await api.lookupAward(marker,null,selection,paymentMethod)).toBeNull();
 const pending=api.lookupAward(marker,prepared,selection,paymentMethod);let req:any;await vi.waitFor(()=>{req=http.expectOne(r=>r.url===urls.resolve(`bidding/operations/${operationId}`));});
 const json=`{"OperationId":"${operationId}","RequestRowVersion":"${row}","PaymentMethod":1,"Allocations":[{"BiddingRequestItemId":${id},"SupplierBidId":${id},"SupplierBidItemId":${id},"LatestRevisionNumber":2,"QuotationRowVersion":"${row}"}]}`;
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json))),v=>v.toString(16).padStart(2,'0')).join('');expect(req.request.headers.get('Bidding-Intent-Hash')).toBe(hash);
 req.flush({status:'committed',operationId,requestId:id,action:'award',result:{awardId,biddingRequestId:id}});expect((await pending)?.result.awardId).toBe(awardId);http.verify();
});

it('matches the .NET Unicode, escaped punctuation, Base64 plus and exponent decimal vectors',async()=>{
 TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
 const api=TestBed.inject(BiddingReceiptApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),id='9223372036854775807',operationId='11111111-1111-4111-8111-111111111111',row='+/////////8=',reason='é 漢 😀 <>&\u0027+`"\\/\n';
 const intent={action:'cancel' as const,rowVersion:row,reason};const marker:PendingOperation={actorId:'buyer',sessionVersion:1,targetId:id,action:'cancel',fingerprint:await operationFingerprint(intent),expectedVersion:row,operationId};
 const result=api.lookupLifecycle(marker,intent);let request:any;await vi.waitFor(()=>{request=http.expectOne(r=>r.url===urls.resolve(`bidding/operations/${operationId}`));});
 const canonical=`{"action":"cancel","id":${id},"rowVersion":"${row}","reason":"\\u00E9 \\u6F22 \\uD83D\\uDE00 \\u003C\\u003E\\u0026\\u0027\\u002B\\u0060\\u0022\\\\/"}`;
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical))),v=>v.toString(16).padStart(2,'0')).join('');expect(request.request.headers.get('Bidding-Intent-Hash')).toBe(hash);request.flush({status:'committed',operationId,requestId:id,action:'cancel',result:{id,rowVersion:row}});expect((await result)?.result.requestId).toBe(id);
 const input={items:[{biddingRequestItemId:id,productId:8,quantity:1,unitPrice:1e-7,warrantyMonths:0,deliveryDays:1,specifications:null,terms:null}],terms:null,revisionReason:null};const offer={kind:'submit' as const,requestId:id,input};const offerMarker:PendingOperation={actorId:'supplier',sessionVersion:1,targetId:id,action:'submit',fingerprint:await operationFingerprint(offer),expectedVersion:null,operationId};
 const offerResult=api.lookupOffer(offerMarker,offer);await vi.waitFor(()=>{request=http.expectOne(r=>r.url===urls.resolve(`bidding/operations/${operationId}`));});
 const offerJson=`{"action":"offer-submit","requestId":${id},"Items":[{"BiddingRequestItemId":${id},"ProductId":8,"Quantity":1,"UnitPrice":0.0000001,"WarrantyMonths":0,"DeliveryDays":1,"Specifications":null,"Terms":null}],"Terms":null}`;
 const offerHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(offerJson))),v=>v.toString(16).padStart(2,'0')).join('');expect(request.request.headers.get('Bidding-Intent-Hash')).toBe(offerHash);request.flush({status:'committed',operationId,requestId:id,action:'offer-submit',result:{id,biddingRequestId:id,rowVersion:row,status:'Active'}});expect((await offerResult)?.result.id).toBe(id);http.verify();
});
