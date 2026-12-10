import { describe, expect, it, vi } from 'vitest';
import { OfferMutationAdapter, OfferMutationCoordinator, OfferIntent, OfferSnapshot } from './offer-mutation-coordinator';
import { SupplierBid } from '../../../../core/api/supplier-bidding-api';

const requestId='9223372036854775807', bidId='9223372036854775806', itemId='9223372036854775805', version='AQIDBAUGBwg=';
const input={items:[{biddingRequestItemId:itemId,productId:8,quantity:1,unitPrice:25,warrantyMonths:12,deliveryDays:3,specifications:null,terms:null}],terms:null,revisionReason:null};
const bid:SupplierBid={id:bidId,biddingRequestId:requestId,requestTitle:'Synthetic',requestDeadlineUtc:null,status:'Active',requestStatus:'Open',rowVersion:version,items:[],totalAmount:25,terms:null,createdAtUtc:'',updatedAtUtc:'',withdrawnAtUtc:null,withdrawalReason:null,revisionNumber:1};
function fixture() {
  let session={userId:'supplier-one',version:1,approved:true};const store=new Map<string,string>();
  const snapshot={opportunity:{request:{id:requestId},items:[{id:itemId,canQuote:true}],ownBid:null},bid:null} as unknown as OfferSnapshot;
  const dispatch=vi.fn(async (_:OfferIntent)=>bid);
  const adapter:OfferMutationAdapter={session:()=>session,readOwned:vi.fn(async()=>snapshot),dispatch,
    storage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{store.set(k,v);},removeItem:k=>{store.delete(k);}},
    locks:{request:((_name:unknown,_options:unknown,callback:(lock:object)=>unknown)=>Promise.resolve(callback({}))) as LockManager['request']},
    operationId:()=> '11111111-1111-4111-8111-111111111111'};
  return {coordinator:new OfferMutationCoordinator(adapter),adapter,snapshot,store,dispatch,switchAccount:()=>{session={userId:'supplier-two',version:2,approved:true};}};
}
describe('internal supplier offer coordinator',()=>{
  it('validates an owned current opportunity and keeps exact IDs for a synthetic submission',async()=>{const f=fixture();const result=await f.coordinator.execute({kind:'submit',requestId,input});expect(result).toBe('committed');expect(f.dispatch).toHaveBeenCalledOnce();expect(f.store.size).toBe(0);});
  it('rejects stale versions and non-owned or ineligible offer lines before dispatch',async()=>{const f=fixture();f.snapshot.bid=bid;expect(await f.coordinator.execute({kind:'revise',requestId,bidId,input:{...input,rowVersion:'AAAAAAAAAAA='}})).toBe('rejected');f.snapshot.bid=null;f.snapshot.opportunity.items[0].canQuote=false;expect(await f.coordinator.execute({kind:'submit',requestId,input})).toBe('rejected');expect(f.dispatch).not.toHaveBeenCalled();});
  it('keeps an uncertain outcome and blocks a duplicate without replay',async()=>{const f=fixture();f.dispatch.mockRejectedValueOnce(new Error('response lost'));expect(await f.coordinator.execute({kind:'submit',requestId,input})).toBe('unresolved');expect(await f.coordinator.execute({kind:'submit',requestId,input})).toBe('unresolved');expect(f.dispatch).toHaveBeenCalledOnce();expect(f.store.size).toBe(1);});
  it('supports a version-bound synthetic withdrawal and fences an account change',async()=>{const f=fixture();f.snapshot.bid=bid;f.dispatch.mockImplementationOnce(async()=>{f.switchAccount();return {...bid,status:'Withdrawn'};});expect(await f.coordinator.execute({kind:'withdraw',requestId,bidId,input:{rowVersion:version,reason:'Synthetic'}})).toBe('session-changed');expect(f.store.size).toBe(1);});
  it('dispatches synthetic revision and withdrawal with the current version',async()=>{const f=fixture();f.snapshot.bid=bid;expect(await f.coordinator.execute({kind:'revise',requestId,bidId,input:{...input,rowVersion:version}})).toBe('committed');f.dispatch.mockResolvedValueOnce({...bid,status:'Withdrawn'});expect(await f.coordinator.execute({kind:'withdraw',requestId,bidId,input:{rowVersion:version,reason:'Synthetic'}})).toBe('committed');expect(f.dispatch).toHaveBeenCalledTimes(2);});
  it('does not dispatch without an exclusive lock',async()=>{const f=fixture();f.adapter.locks={request:((_name:unknown,_options:unknown,callback:(lock:null)=>unknown)=>Promise.resolve(callback(null))) as LockManager['request']};expect(await f.coordinator.execute({kind:'submit',requestId,input})).toBe('busy');expect(f.dispatch).not.toHaveBeenCalled();});
});
