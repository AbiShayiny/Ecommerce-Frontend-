export interface OperationBinding {
  actorId:string;
  sessionVersion:number;
  targetId:string;
  action:string;
  fingerprint:string;
  expectedVersion:string|null;
}

export interface PendingOperation extends OperationBinding { operationId:string; }

export interface CommittedOperationReceipt<T> extends PendingOperation {
  status:'committed';
  result:T;
}

export type PendingRead = { kind:'none' } | { kind:'invalid'|'mismatch' } | { kind:'match'; marker:PendingOperation; raw:string };

const operationIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validOperationId(value:unknown):value is string {
  return typeof value==='string'&&operationIdPattern.test(value);
}

export async function operationFingerprint(value:unknown):Promise<string> {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export function readPending(storage:Pick<Storage,'getItem'>,key:string,binding:Omit<OperationBinding,'expectedVersion'> & {expectedVersion?:string|null}):PendingRead {
  const raw=storage.getItem(key);
  if(raw===null)return {kind:'none'};
  let value:unknown;
  try { value=JSON.parse(raw); } catch { return {kind:'invalid'}; }
  if(!value||typeof value!=='object')return {kind:'invalid'};
  const marker=value as Partial<PendingOperation>;
  if(!validOperationId(marker.operationId)||typeof marker.actorId!=='string'||!Number.isSafeInteger(marker.sessionVersion)||
    typeof marker.targetId!=='string'||typeof marker.action!=='string'||typeof marker.fingerprint!=='string'||
    (marker.expectedVersion!==null&&typeof marker.expectedVersion!=='string'))return {kind:'invalid'};
  if(marker.actorId!==binding.actorId||marker.sessionVersion!==binding.sessionVersion||marker.targetId!==binding.targetId||
    marker.action!==binding.action||marker.fingerprint!==binding.fingerprint||
    (binding.expectedVersion!==undefined&&marker.expectedVersion!==binding.expectedVersion))return {kind:'mismatch'};
  return {kind:'match',marker:marker as PendingOperation,raw};
}

export function receiptMatches<T>(value:unknown,marker:PendingOperation):value is CommittedOperationReceipt<T> {
  if(!value||typeof value!=='object')return false;
  const receipt=value as Partial<CommittedOperationReceipt<T>>;
  return receipt.status==='committed'&&receipt.operationId===marker.operationId&&receipt.actorId===marker.actorId&&
    receipt.sessionVersion===marker.sessionVersion&&receipt.targetId===marker.targetId&&receipt.action===marker.action&&
    receipt.fingerprint===marker.fingerprint&&receipt.expectedVersion===marker.expectedVersion&&'result' in receipt;
}

export function writePending(storage:Pick<Storage,'setItem'>,key:string,marker:PendingOperation):string {
  const raw=JSON.stringify(marker);
  storage.setItem(key,raw);
  return raw;
}

export function clearPending(storage:Pick<Storage,'getItem'|'removeItem'>,key:string,expected:string):boolean {
  if(storage.getItem(key)!==expected)return false;
  storage.removeItem(key);
  return true;
}
