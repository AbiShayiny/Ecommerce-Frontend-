import type { BuyerBiddingAward } from './buyer-bidding-api';

const idKeys=new Set(['biddingRequestId','biddingRequestItemId','supplierBidId','supplierBidItemId']);
const exactId=(x:unknown):x is string=>typeof x==='string'&&/^[1-9][0-9]{0,18}$/.test(x)&&BigInt(x)<=9223372036854775807n;
const guid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)&&!/^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(x);

// Quote only identifier number tokens while lexing JSON strings, before JSON.parse can round them.
export function parseLegacyAwardResponse(text:string,requestId:string):BuyerBiddingAward {
  if(!exactId(requestId))throw new Error('Invalid request ID');
  let out='',cursor=0,i=0;
  while(i<text.length){
    if(text[i]!== '"'){i++;continue;}
    const start=i++;let escaped=false;
    while(i<text.length){const c=text[i++];if(escaped){escaped=false;continue;}if(c==='\\'){escaped=true;continue;}if(c==='"')break;}
    const token=text.slice(start,i);let key:unknown;
    try{key=JSON.parse(token);}catch{throw new Error('Invalid award JSON');}
    let colon=i;while(/\s/.test(text[colon]??'')&&colon<text.length)colon++;
    if(text[colon]!==':'||typeof key!=='string'||!idKeys.has(key))continue;
    let begin=colon+1;while(/\s/.test(text[begin]??'')&&begin<text.length)begin++;
    const match=/^[0-9]+/.exec(text.slice(begin));
    if(!match||!exactId(match[0])||!/[\s,}\]]/.test(text[begin+match[0].length]??''))throw new Error('Invalid award identifier');
    out+=text.slice(cursor,begin)+'"'+match[0]+'"';cursor=begin+match[0].length;i=cursor;
  }
  let value:BuyerBiddingAward;
  try{value=JSON.parse(out+text.slice(cursor));}catch{throw new Error('Invalid award JSON');}
  if(!value||!guid(value.awardId)||value.biddingRequestId!==requestId||typeof value.awardedAtUtc!=='string'||!Number.isFinite(Date.parse(value.awardedAtUtc))||
    typeof value.currency!=='string'||!/^[A-Z]{3}$/.test(value.currency)||!Number.isFinite(value.merchandiseTotal)||value.merchandiseTotal<0||!Array.isArray(value.suppliers))throw new Error('Invalid award response');
  for(const supplier of value.suppliers){
    if(!Number.isSafeInteger(supplier.supplierId)||supplier.supplierId<=0||!guid(supplier.orderId)||typeof supplier.supplierBusinessName!=='string'||
      !Number.isFinite(supplier.merchandiseTotal)||supplier.merchandiseTotal<0||!Array.isArray(supplier.items))throw new Error('Invalid award supplier');
    for(const item of supplier.items)if(!exactId(item.biddingRequestItemId)||!exactId(item.supplierBidId)||!exactId(item.supplierBidItemId)||
      !Number.isSafeInteger(item.productId)||item.productId<=0||typeof item.productName!=='string'||!Number.isSafeInteger(item.quantity)||item.quantity<=0||
      !Number.isFinite(item.unitPrice)||item.unitPrice<0||!Number.isFinite(item.lineTotal)||item.lineTotal<0)throw new Error('Invalid award item');
  }
  return value;
}
