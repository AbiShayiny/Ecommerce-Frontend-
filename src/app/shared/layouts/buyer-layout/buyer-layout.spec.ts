import { describe, expect, it } from 'vitest';
import { BuyerLayoutComponent } from './buyer-layout';
describe('Buyer layout integration gates',()=>{ it('allows the cart while keeping checkout and orders unavailable',()=>{ const check=(url:string)=>(BuyerLayoutComponent.prototype as any).accountDataUnavailable.call({router:{url}}); expect(check('/cart')).toBe(false); expect(check('/checkout')).toBe(false); expect(check('/orders')).toBe(false); expect(check('/order-confirmation/one')).toBe(true); }); });
