import { Injectable } from '@angular/core';
import type { BiddingReceiptApi } from '../api/bidding-receipt-api';
import type { SaveSupplierBid, SupplierBid, SupplierOpportunityDetail, ReviseSupplierOfferInput } from '../api/supplier-bidding-api';
import type { CommittedOperationReceipt, PendingOperation } from './operation-recovery';
import { SyntheticBuyerAwardPreparation } from '../../features/buyer/pages/bidding-settings/buyer-award-synthetic-adapter';
import { SyntheticBuyerCancelPreparation } from '../../features/buyer/pages/bidding-settings/buyer-cancel-synthetic-adapter';
import { SyntheticBuyerExtendPreparation } from '../../features/buyer/pages/bidding-settings/buyer-extend-synthetic-adapter';
import { SyntheticBuyerPublishPreparation } from '../../features/buyer/pages/bidding-settings/buyer-publish-synthetic-adapter';
import { SyntheticSupplierRevisePreparation } from '../../features/supplier/pages/bidding/supplier-revise-synthetic-adapter';
import { SyntheticSupplierSubmitPreparation } from '../../features/supplier/pages/bidding/supplier-submit-synthetic-adapter';
import { SyntheticSupplierWithdrawPreparation } from '../../features/supplier/pages/bidding/supplier-withdraw-synthetic-adapter';

const BUYER_ID='11111111-1111-4111-8111-111111111111';
const SUPPLIER_ID='22222222-2222-4222-8222-222222222222';
const REQUEST_ID='1001';
const BID_ID='2001';
const REQUEST_ITEM_ID='3001';
const BID_ITEM_ID='4001';
const ROW_VERSION='AAAAAAAAAAA=';
const NEXT_ROW_VERSION='AQEBAQEBAQE=';

class SyntheticStorage implements Pick<Storage,'getItem'|'setItem'|'removeItem'> {
  private readonly values=new Map<string,string>();
  getItem(key:string):string|null{return this.values.get(key)??null;}
  setItem(key:string,value:string):void{this.values.set(key,value);}
  removeItem(key:string):void{this.values.delete(key);}
}

const syntheticLocks=({
  request:(name:string,_options:unknown,callback:(lock:Lock|null)=>Promise<unknown>)=>
    Promise.resolve(callback({name,mode:'exclusive'} as Lock))
} as unknown) as Pick<LockManager,'request'>;

const utcNow=():string=>new Date().toISOString();
const receipt=<T>(marker:PendingOperation,result:T):CommittedOperationReceipt<T>=>({...marker,status:'committed',result});

/** Development-only composition of the existing synthetic adapters and receipt lookup boundary. */
@Injectable({providedIn:'root'})
export class DevelopmentBiddingIntegration {
  private readonly storage=new SyntheticStorage();
  private readonly committed=new Map<string,CommittedOperationReceipt<unknown>>();
  private sequence=1;
  private readonly buyerSession={userId:BUYER_ID,version:1,buyer:true} as const;
  private readonly supplierSession={userId:SUPPLIER_ID,version:1,approved:true} as const;
  private readonly receiptLookup:Pick<BiddingReceiptApi,'lookupPublish'|'lookupLifecycle'|'lookupAward'|'lookupOffer'>;
  private readonly publish:SyntheticBuyerPublishPreparation;
  private readonly cancel:SyntheticBuyerCancelPreparation;
  private readonly extend:SyntheticBuyerExtendPreparation;
  private readonly award:SyntheticBuyerAwardPreparation;
  private readonly submit:SyntheticSupplierSubmitPreparation;
  private readonly revise:SyntheticSupplierRevisePreparation;
  private readonly withdraw:SyntheticSupplierWithdrawPreparation;

  constructor(){
    this.receiptLookup=({
      lookupPublish:(marker:PendingOperation)=>this.lookup(marker,'publish'),
      lookupLifecycle:(marker:PendingOperation)=>this.lookup(marker,marker.action),
      lookupAward:(marker:PendingOperation)=>this.lookup(marker,'award'),
      lookupOffer:(marker:PendingOperation)=>this.lookup(marker,marker.action)
    } as unknown) as Pick<BiddingReceiptApi,'lookupPublish'|'lookupLifecycle'|'lookupAward'|'lookupOffer'>;

    this.publish=new SyntheticBuyerPublishPreparation({
      session:()=>this.buyerSession,
      readOwned:async id=>({id,buyerId:BUYER_ID,sessionVersion:1,rowVersion:ROW_VERSION,status:'Draft'}),
      publishMock:async (id,_intent,marker)=>this.commit(marker,{requestId:id,rowVersion:NEXT_ROW_VERSION}),
      receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.cancel=new SyntheticBuyerCancelPreparation({
      session:()=>this.buyerSession,
      readOwned:async id=>({id,buyerId:BUYER_ID,sessionVersion:1,rowVersion:ROW_VERSION,status:'Open',canCancel:true}),
      cancelMock:async (id,_intent,marker)=>this.commit(marker,{requestId:id,rowVersion:NEXT_ROW_VERSION}),
      receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.extend=new SyntheticBuyerExtendPreparation({
      session:()=>this.buyerSession,
      readOwned:async id=>({id,buyerId:BUYER_ID,sessionVersion:1,rowVersion:ROW_VERSION,status:'Open',canExtend:true,
        maximumExtensionMinutes:120,serverTimeUtc:utcNow(),deadlineUtc:new Date(Date.now()+3600000).toISOString()}),
      extendMock:async (id,_intent,marker)=>this.commit(marker,{requestId:id,rowVersion:NEXT_ROW_VERSION}),
      receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.award=new SyntheticBuyerAwardPreparation({
      session:()=>this.buyerSession,
      readOwnedEligibility:async id=>({requestId:id,buyerId:BUYER_ID,sessionVersion:1,requestRowVersion:ROW_VERSION,status:'Closed',
        serverTimeUtc:utcNow(),awardDeadlineUtc:new Date(Date.now()+3600000).toISOString(),selections:[{
          requestItemId:REQUEST_ITEM_ID,bidId:BID_ID,bidItemId:BID_ITEM_ID,revision:2,quotationRowVersion:ROW_VERSION,eligible:true
        }]}),
      awardMock:async (_prepared,marker)=>this.commit(marker,{awardId:'00000000-0000-4000-8000-0000000000a1',biddingRequestId:REQUEST_ID}),
      receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.submit=new SyntheticSupplierSubmitPreparation({
      session:()=>this.supplierSession,
      readOwned:async ()=>this.supplierSnapshot(null),
      submitMock:async (_intent,marker)=>this.commit(marker,this.supplierBid('Active',ROW_VERSION,1)),
      receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.revise=new SyntheticSupplierRevisePreparation({
      session:()=>this.supplierSession,
      readOwned:async ()=>this.supplierSnapshot(this.supplierBid('Active',ROW_VERSION,1)),
      reviseMock:async (_intent,marker)=>this.commit(marker,this.supplierBid('Active',NEXT_ROW_VERSION,2)),
      receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.withdraw=new SyntheticSupplierWithdrawPreparation({
      session:()=>this.supplierSession,
      readOwned:async ()=>this.supplierSnapshot(this.supplierBid('Active',ROW_VERSION,1)),
      withdrawMock:async (_intent,marker)=>this.commit(marker,this.supplierBid('Withdrawn',NEXT_ROW_VERSION,1)),
      receipt:this.receiptLookup,locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
  }

  async runBuyerPublish():Promise<string>{await this.publish.publish(REQUEST_ID,ROW_VERSION);return this.publish.state.message;}
  async runBuyerCancel():Promise<string>{await this.cancel.cancel(REQUEST_ID,ROW_VERSION,'Synthetic cancellation');return this.cancel.state.message;}
  async runBuyerExtend():Promise<string>{await this.extend.extend(REQUEST_ID,ROW_VERSION,30,'Synthetic extension');return this.extend.state.message;}
  async runBuyerAward():Promise<string>{await this.award.award(REQUEST_ID,[{requestItemId:REQUEST_ITEM_ID,bidId:BID_ID,bidItemId:BID_ITEM_ID}],1);return this.award.state.message;}
  async runSupplierSubmit():Promise<string>{await this.submit.submit(REQUEST_ID,this.submitInput());return this.submit.state.message;}
  async runSupplierRevise():Promise<string>{await this.revise.revise(REQUEST_ID,BID_ID,this.reviseInput());return this.revise.state.message;}
  async runSupplierWithdraw():Promise<string>{await this.withdraw.withdraw(REQUEST_ID,BID_ID,{rowVersion:ROW_VERSION,reason:'Synthetic withdrawal'});return this.withdraw.state.message;}

  private nextOperationId():string{return `00000000-0000-4000-8000-${(this.sequence++).toString(16).padStart(12,'0')}`;}
  private commit<T>(marker:PendingOperation,result:T):CommittedOperationReceipt<T>{const value=receipt(marker,result);this.committed.set(marker.operationId,value);return value;}
  private lookup<T>(marker:PendingOperation,action:string):CommittedOperationReceipt<T>|null{
    const value=this.committed.get(marker.operationId);return value&&value.action===action?value as CommittedOperationReceipt<T>:null;
  }
  private supplierOpportunity():SupplierOpportunityDetail{
    const start=new Date(Date.now()-60000).toISOString(),end=new Date(Date.now()+3600000).toISOString();
    return {request:{id:REQUEST_ID,title:'Synthetic buyer request',startAtUtc:start,endAtUtc:end,itemCount:1,applicableItemCount:1},targetBudget:500,
      items:[{id:REQUEST_ITEM_ID,categoryId:1,referenceProductId:10,productName:'Synthetic product',quantity:2,specifications:'Synthetic specification',targetBudget:500,canQuote:true}],ownBid:null};
  }
  private supplierSnapshot(bid:SupplierBid|null):{opportunity:SupplierOpportunityDetail;bid:SupplierBid|null;supplierUserId:string;sessionVersion:number;canSubmit:boolean;canRevise:boolean;canWithdraw:boolean;serverTimeUtc:string}{
    const opportunity=this.supplierOpportunity();
    return {opportunity:{...opportunity,ownBid:bid},bid,supplierUserId:SUPPLIER_ID,sessionVersion:1,canSubmit:bid===null,canRevise:!!bid,canWithdraw:!!bid,serverTimeUtc:utcNow()};
  }
  private supplierBid(status:'Active'|'Withdrawn',rowVersion:string,revisionNumber:number):SupplierBid{
    const opportunity=this.supplierOpportunity();
    return {id:BID_ID,biddingRequestId:REQUEST_ID,requestTitle:opportunity.request.title,requestDeadlineUtc:opportunity.request.endAtUtc,
      requestStatus:'Open',status,totalAmount:251,terms:null,createdAtUtc:opportunity.request.startAtUtc??utcNow(),updatedAtUtc:utcNow(),
      withdrawnAtUtc:status==='Withdrawn'?utcNow():null,withdrawalReason:status==='Withdrawn'?'Synthetic withdrawal':null,revisionNumber,rowVersion,
      items:[{id:BID_ITEM_ID,biddingRequestItemId:REQUEST_ITEM_ID,productId:10,quantity:2,unitPrice:125.5,lineTotal:251,warrantyMonths:12,deliveryDays:5,specifications:null,terms:null}]};
  }
  private submitInput():SaveSupplierBid{return {items:[{biddingRequestItemId:REQUEST_ITEM_ID,productId:10,quantity:2,unitPrice:125.5,warrantyMonths:12,deliveryDays:5,specifications:null,terms:null}],terms:null,revisionReason:null};}
  private reviseInput():ReviseSupplierOfferInput{return {...this.submitInput(),rowVersion:ROW_VERSION,revisionReason:'Synthetic revision'};}
}
