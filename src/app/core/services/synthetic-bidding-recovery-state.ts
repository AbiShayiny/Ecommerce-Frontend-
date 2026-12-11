/** Normalized presentation for synthetic preparation; it does not assert a business outcome. */
export type SyntheticBiddingRecoveryStatus = 'idle'|'loading'|'recovered'|'unresolved'|'rejected'|'busy'|'session-changed';
export interface SyntheticBiddingRecoveryState { status:SyntheticBiddingRecoveryStatus; message:string; }

export function syntheticBiddingRecoveryState(state:{status:'idle'|'loading'|'confirmed'|'committed'|'unresolved'|'rejected'|'busy'|'session-changed';message:string}):SyntheticBiddingRecoveryState {
  return {status:state.status==='confirmed'||state.status==='committed'?'recovered':state.status,message:state.message};
}
