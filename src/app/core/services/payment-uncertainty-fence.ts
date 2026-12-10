import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import { PAYMENT_SUBMISSION_LOCK } from './payment-submission-lock';
export { PAYMENT_SUBMISSION_LOCK } from './payment-submission-lock';

/** Browser-wide, non-identifying marker. It never stores a reference or order identity. */
export const PAYMENT_PENDING_MARKER = 'bidlify-payment-submission-pending-v1';
export type PaymentCoordinationResult = 'success' | 'rejected' | 'uncertain' | 'unavailable' | 'busy' | 'stale';
@Injectable({providedIn:'root'})
export class PaymentUncertaintyFence {
 private failed = false;
 isBlocked():boolean {
  try { return this.failed || localStorage.getItem(PAYMENT_PENDING_MARKER) !== null; }
  catch { this.failed = true; return true; }
 }
 private clear(expected:string):boolean {
  try { if (localStorage.getItem(PAYMENT_PENDING_MARKER)!==expected) throw new Error(); localStorage.removeItem(PAYMENT_PENDING_MARKER); if (localStorage.getItem(PAYMENT_PENDING_MARKER) !== null) throw new Error(); return true; }
  catch { this.failed = true; return false; }
 }
 async run(valid:()=>boolean, submit:()=>Promise<boolean>):Promise<PaymentCoordinationResult> {
  if (typeof navigator === 'undefined' || !navigator.locks || typeof navigator.locks.request !== 'function' || typeof crypto === 'undefined' || typeof crypto.randomUUID !== 'function' || this.failed) return 'unavailable';
  try {
   return await navigator.locks.request(PAYMENT_SUBMISSION_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
    if (!lock) return 'busy';
    if (!valid()) return 'stale';
    if (this.isBlocked()) return 'uncertain';
    const marker=crypto.randomUUID();
    try {
     localStorage.setItem(PAYMENT_PENDING_MARKER,marker);
     if (localStorage.getItem(PAYMENT_PENDING_MARKER) !== marker) throw new Error();
    } catch { this.failed = true; return 'unavailable'; }
    if (!valid()) return this.clear(marker) ? 'stale' : 'unavailable';
    try {
     const confirmed = await submit();
     if (!valid() || !confirmed) return 'uncertain';
     return this.clear(marker) ? 'success' : 'unavailable';
    } catch (error) {
     if (!valid()) return 'uncertain';
     if (error instanceof HttpErrorResponse && [400,401,403,404,409].includes(error.status)) return this.clear(marker) ? 'rejected' : 'unavailable';
     return 'uncertain';
    }
   });
  } catch { this.failed = true; return 'unavailable'; }
 }
}
