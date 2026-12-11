import { Injectable } from '@angular/core';
import type { SupplierOrderDetails } from '../api/supplier-orders-api';
import { syntheticAcknowledgementIntentHash, type SyntheticAcknowledgementLookup, type SyntheticAcknowledgementLookupResponse, type SyntheticAcknowledgementRecord, type SyntheticAcknowledgementRecordRequest } from '../api/synthetic-payment-acknowledgement-receipt';
import { syntheticCollectionIntentHash, syntheticCollectionMethod, type SyntheticCollectionLookup, type SyntheticCollectionLookupResponse, type SyntheticCollectionRecord, type SyntheticCollectionRecordRequest } from '../api/synthetic-collection-receipt';
import { syntheticPaymentReferenceIntentHash, type SyntheticPaymentReferenceLookup, type SyntheticPaymentReferenceLookupResponse, type SyntheticPaymentReferenceRecord, type SyntheticPaymentReferenceRecordRequest } from '../api/synthetic-payment-reference-receipt';
import { SyntheticPaymentReferencePreparation } from '../../features/buyer/pages/payment-reference/payment-reference-synthetic-adapter';
import { SyntheticPaymentAcknowledgementPreparation } from '../../features/supplier/pages/orders/payment-acknowledgement-synthetic-adapter';
import { SyntheticCollectionConfirmationPreparation } from '../../features/supplier/pages/orders/collection-confirmation-synthetic-adapter';
import type { PaymentUncertaintyFence } from './payment-uncertainty-fence';

const BUYER_ID='11111111-1111-4111-8111-111111111111';
const SUPPLIER_ID='22222222-2222-4222-8222-222222222222';
const ORDER_ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CURRENCY='LKR';
const AMOUNT=125;
const REFERENCE='synthetic-api09-reference';

class SyntheticPaymentStorage implements Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'> {
  private readonly values=new Map<string,string>();
  get length():number{return this.values.size;}
  getItem(key:string):string|null{return this.values.get(key)??null;}
  setItem(key:string,value:string):void{this.values.set(key,value);}
  removeItem(key:string):void{this.values.delete(key);}
  key(index:number):string|null{return [...this.values.keys()][index]??null;}
}

const syntheticLocks=({
  request:(name:string,_options:unknown,callback:(lock:Lock|null)=>Promise<unknown>)=>Promise.resolve(callback({name,mode:'exclusive'} as Lock))
} as unknown) as Pick<LockManager,'request'>;
const openFence=({isBlocked:()=>false} as unknown) as Pick<PaymentUncertaintyFence,'isBlocked'>;
const utcNow=():string=>new Date().toISOString();

type ReferenceRecord={request:SyntheticPaymentReferenceRecordRequest;hash:string};
type AcknowledgementRecord={request:SyntheticAcknowledgementRecordRequest;hash:string};
type CollectionRecord={request:SyntheticCollectionRecordRequest;hash:string;method:1|2};

/** Development-only composition for APIs 09–11. It never changes real order or payment state. */
@Injectable({providedIn:'root'})
export class DevelopmentPaymentIntegration {
  private readonly storage=new SyntheticPaymentStorage();
  private readonly referenceReceipts=new Map<string,ReferenceRecord>();
  private readonly acknowledgementReceipts=new Map<string,AcknowledgementRecord>();
  private readonly collectionReceipts=new Map<string,CollectionRecord>();
  private sequence=100;
  private readonly buyerSession={userId:BUYER_ID,version:1,buyer:true} as const;
  private readonly supplierSession={userId:SUPPLIER_ID,version:1,supplier:true} as const;
  private readonly referenceLookup:SyntheticPaymentReferenceLookup={lookup:async request=>{
    const value=this.referenceReceipts.get(request.operationId);
    if(!value||value.hash!==request.intentHash||value.request.orderId.toLowerCase()!==request.orderId.toLowerCase())return null;
    const response:SyntheticPaymentReferenceLookupResponse={status:'durable-recorded-synthetic',operationId:request.operationId,orderId:value.request.orderId,amountDue:value.request.amountDue,currency:value.request.currency,paymentStatus:'PendingSupplierVerification'};
    return response;
  }};
  private readonly referenceRecord:SyntheticPaymentReferenceRecord={record:async request=>{
    const hash=await syntheticPaymentReferenceIntentHash(request);
    if(!hash)throw new Error('Invalid synthetic payment reference fixture');
    this.referenceReceipts.set(request.operationId,{request:{...request},hash});
  }};
  private readonly acknowledgementLookup:SyntheticAcknowledgementLookup={lookup:async request=>{
    const value=this.acknowledgementReceipts.get(request.operationId);
    if(!value||value.hash!==request.intentHash||value.request.orderId.toLowerCase()!==request.orderId.toLowerCase())return null;
    const response:SyntheticAcknowledgementLookupResponse={status:'durable-recorded-synthetic',operationId:request.operationId,orderId:value.request.orderId,receivedAmount:value.request.amount,currency:value.request.currency,acknowledgement:'AcknowledgementRecorded'};
    return response;
  }};
  private readonly acknowledgementRecord:SyntheticAcknowledgementRecord={record:async request=>{
    const hash=await syntheticAcknowledgementIntentHash(request);
    if(!hash)throw new Error('Invalid synthetic acknowledgement fixture');
    this.acknowledgementReceipts.set(request.operationId,{request:{...request},hash});
  }};
  private readonly collectionLookup:SyntheticCollectionLookup={lookup:async request=>{
    const value=this.collectionReceipts.get(request.operationId);
    if(!value||value.hash!==request.intentHash||value.request.orderId.toLowerCase()!==request.orderId.toLowerCase())return null;
    const response:SyntheticCollectionLookupResponse={status:'durable-recorded-synthetic',operationId:request.operationId,orderId:value.request.orderId,amountDue:value.request.amountDue,currency:value.request.currency,paymentMethod:value.method,paymentStatus:3,confirmation:'PendingSecureHandoverVerification'};
    return response;
  }};
  private readonly collectionRecord:SyntheticCollectionRecord={record:async request=>{
    const method=syntheticCollectionMethod(request.method),hash=await syntheticCollectionIntentHash(request);
    if(method===null||!hash)throw new Error('Invalid synthetic collection fixture');
    this.collectionReceipts.set(request.operationId,{request:{...request},hash,method});
  }};
  private readonly reference:SyntheticPaymentReferencePreparation;
  private readonly acknowledgement:SyntheticPaymentAcknowledgementPreparation;
  private readonly collection:SyntheticCollectionConfirmationPreparation;

  constructor(){
    this.reference=new SyntheticPaymentReferencePreparation({
      session:()=>this.buyerSession,
      readOwned:async id=>id.toLowerCase()===ORDER_ID?{orderId:ORDER_ID,orderPaymentState:'AwaitingPayment',currency:CURRENCY,payment:{method:'OnlinePaymentAndCollect',status:'PendingSupplierVerification',amountDue:AMOUNT},total:AMOUNT}:null,
      submitMock:request=>this.referenceRecord.record(request),receipt:this.referenceLookup,legacyFence:openFence,
      locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.acknowledgement=new SyntheticPaymentAcknowledgementPreparation({
      session:()=>this.supplierSession,
      readOwned:async id=>id.toLowerCase()===ORDER_ID?this.supplierOrder('acknowledgement'):null,
      record:this.acknowledgementRecord,receipt:this.acknowledgementLookup,legacyFence:openFence,
      locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
    this.collection=new SyntheticCollectionConfirmationPreparation({
      session:()=>this.supplierSession,
      readOwned:async id=>id.toLowerCase()===ORDER_ID?this.supplierOrder('collection'):null,
      record:this.collectionRecord,receipt:this.collectionLookup,legacyFence:openFence,
      locks:syntheticLocks,storage:this.storage,operationId:()=>this.nextOperationId()
    });
  }

  async runPaymentReference():Promise<string>{await this.reference.submit(ORDER_ID,REFERENCE);return this.reference.state.status==='recovered'?`${this.reference.state.message} Evidence: ${REFERENCE}; payment status PendingSupplierVerification.`:this.reference.state.message;}
  async runPaymentAcknowledgement():Promise<string>{await this.acknowledgement.acknowledge(ORDER_ID,AMOUNT);return this.acknowledgement.state.status==='recovered'?`${this.acknowledgement.state.message} Evidence: AcknowledgementRecorded; funds are not independently verified.`:this.acknowledgement.state.message;}
  async runCollectionConfirmation():Promise<string>{await this.collection.confirm(ORDER_ID);return this.collection.state.status==='recovered'?`${this.collection.state.message} Evidence: PendingSecureHandoverVerification; physical handover is not verified.`:this.collection.state.message;}

  private nextOperationId():string{return `00000000-0000-4000-8000-${(this.sequence++).toString(16).padStart(12,'0')}`;}
  private supplierOrder(kind:'acknowledgement'|'collection'):SupplierOrderDetails{
    const collection=kind==='collection';
    return {orderId:ORDER_ID,orderPaymentState:collection?'PaymentConfirmed':'AwaitingPayment',total:AMOUNT,currency:CURRENCY,
      payment:{method:collection?'PayOnCollection':'OnlinePaymentAndCollect',status:collection?'Paid':'PendingSupplierVerification',amountDue:AMOUNT,confirmedAtUtc:collection?utcNow():null},
      items:[{productId:10,productName:'Synthetic product',quantity:1,unitPrice:AMOUNT,lineTotal:AMOUNT}],createdAtUtc:utcNow(),fulfillmentProgress:collection?'ReadyForCollection':'Received',preparingAtUtc:null,readyAtUtc:collection?utcNow():null,collectedAtUtc:null};
  }
}
