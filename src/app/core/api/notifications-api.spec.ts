import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiAccessToken, apiAuthInterceptor } from './api-auth.interceptor';
import { ApiUrl } from './api-url';
import { NotificationsApi } from './notifications-api';
import { AuthService } from '../services/auth.service';
describe('notifications API',()=>{it('uses authenticated recipient-scoped routes and cursor query without mutation retries',()=>{
 const session=signal({status:'authenticated',role:'Buyer',userId:'one',expiresAt:Date.now()+100000});
 TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([apiAuthInterceptor])),provideHttpClientTesting(),{provide:AuthService,useValue:{session,sessionVersion:()=>1}}]});
 TestBed.inject(ApiAccessToken).set('synthetic-token');const api=TestBed.inject(NotificationsApi),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);
 api.list('unread','opaque-cursor').subscribe();const list=http.expectOne(r=>r.url===urls.resolve('notifications'));expect(list.request.method).toBe('GET');expect(list.request.params.get('read')).toBe('unread');expect(list.request.params.get('pageSize')).toBe('20');expect(list.request.params.get('cursor')).toBe('opaque-cursor');expect(list.request.headers.get('Authorization')).toBe('Bearer synthetic-token');list.flush({items:[],unreadCount:4,nextCursor:null});
 api.markRead('9223372036854775807').subscribe();const mark=http.expectOne(urls.resolve('notifications/9223372036854775807/read'));expect(mark.request.method).toBe('PUT');expect(mark.request.body).toBeNull();mark.flush(null,{status:204,statusText:'No Content'});http.verify();
});});
