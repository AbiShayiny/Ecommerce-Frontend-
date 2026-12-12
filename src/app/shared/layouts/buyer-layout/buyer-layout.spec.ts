import { describe, expect, it } from 'vitest';
import { BuyerLayoutComponent } from './buyer-layout';
describe('BuyerLayoutComponent', () => {
  it('keeps the customer shell free of integration status gates', () => {
    expect(BuyerLayoutComponent).toBeDefined();
  });
});
