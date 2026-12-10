import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from './api-auth.interceptor';
import { ApiUrl } from './api-url';
import { AssistantApi } from './assistant-api';
import { AuthService } from '../services/auth.service';

describe('assistant API',()=>{it('uses authenticated creation, discovery, history and typed message contracts',()=>{
 const session=signal({status:'authenticated',role:'Buyer',userId:'one',expiresAt:Date.now()+100000});
 TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([apiAuthInterceptor])),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}}]});
 TestBed.inject(ApiAccessToken).set('synthetic-token');const api=TestBed.inject(AssistantApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
 api.create().subscribe();const create=http.expectOne(urls.resolve('assistant/conversations'));expect(create.request.method).toBe('POST');expect(create.request.body).toEqual({});expect(create.request.headers.get('Authorization')).toBe('Bearer synthetic-token');create.flush({conversationId:'11111111-1111-4111-8111-111111111111',createdAtUtc:'2026-01-01T00:00:00Z'});
 api.list(2).subscribe();const list=http.expectOne(r=>r.url===urls.resolve('assistant/conversations')&&r.method==='GET');expect(list.request.params.get('page')).toBe('2');expect(list.request.params.get('pageSize')).toBe('20');list.flush({items:[{conversationId:'11111111-1111-4111-8111-111111111111',createdAtUtc:'2026-01-01T00:00:00Z'}],page:2,pageSize:20,totalCount:21,totalPages:2});
 api.history('11111111-1111-4111-8111-111111111111',42).subscribe();const read=http.expectOne(r=>r.url===urls.resolve('assistant/conversations/11111111-1111-4111-8111-111111111111'));expect(read.request.method).toBe('GET');expect(read.request.params.get('pageSize')).toBe('20');expect(read.request.params.get('beforeSequence')).toBe('42');read.flush({conversationId:'11111111-1111-4111-8111-111111111111',createdAtUtc:'2026-01-01T00:00:00Z',messages:[],pagination:{pageSize:20,hasMore:false,nextBeforeSequence:null}});
 api.submit('11111111-1111-4111-8111-111111111111','synthetic question').subscribe();const submit=http.expectOne(urls.resolve('assistant/conversations/11111111-1111-4111-8111-111111111111/messages'));expect(submit.request.method).toBe('POST');expect(submit.request.body).toEqual({message:'synthetic question'});submit.flush({conversationId:'11111111-1111-4111-8111-111111111111',buyerMessage:{messageId:'22222222-2222-4222-8222-222222222222',sequenceNumber:1,role:'Buyer',content:'synthetic question',createdAtUtc:'2026-01-01T00:00:00Z'},assistantMessage:{messageId:'33333333-3333-4333-8333-333333333333',sequenceNumber:2,role:'Assistant',content:'mocked response',createdAtUtc:'2026-01-01T00:00:00Z'},recommendations:[]});http.verify();
});});
