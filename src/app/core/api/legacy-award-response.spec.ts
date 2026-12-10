import { describe, expect, it } from 'vitest';
import { parseLegacyAwardResponse } from './legacy-award-response';

describe('legacy award response decoder',()=>{
  const id='9223372036854775807';
  const json=`{"awardId":"22222222-2222-4222-8222-222222222222","biddingRequestId":${id},"awardedAtUtc":"2026-01-01T00:00:00Z","currency":"LKR","merchandiseTotal":1,"suppliers":[{"supplierId":1,"supplierBusinessName":"Synthetic \\\"biddingRequestId\\\":123","orderId":"33333333-3333-4333-8333-333333333333","merchandiseTotal":1,"items":[{"biddingRequestItemId":${id},"supplierBidId":${id},"supplierBidItemId":${id},"productId":1,"productName":"Synthetic","quantity":1,"unitPrice":1,"lineTotal":1}]}]}`;
  it('preserves Int64 tokens and ignores text inside JSON strings',()=>{const value=parseLegacyAwardResponse(json,id);expect(value.biddingRequestId).toBe(id);expect(value.suppliers[0].items[0].supplierBidId).toBe(id);expect(value.suppliers[0].supplierBusinessName).toContain('biddingRequestId');});
  it('rejects mismatched requests, invalid identifiers and malformed responses',()=>{expect(()=>parseLegacyAwardResponse(json,'1')).toThrow();expect(()=>parseLegacyAwardResponse(json.replace(`"supplierBidId":${id}`, '"supplierBidId":9223372036854775808'),id)).toThrow();expect(()=>parseLegacyAwardResponse('{',id)).toThrow();});
});
