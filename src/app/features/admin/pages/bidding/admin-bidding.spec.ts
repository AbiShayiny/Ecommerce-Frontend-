import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { AdminBiddingComponent } from './admin-bidding';

const settings={minimumDurationMinutes:30,maximumDurationMinutes:100,defaultDurationMinutes:60,awardWindowMinutes:45,allowScheduledBidding:true,allowExtensions:false,maximumExtensions:0,maximumExtensionMinutes:0,enableDeadlineReminders:false,reminderBeforeMinutes:0};
const policy=(id:number)=>({id,effectiveAtUtc:'2026-01-01T00:00:00Z',changedByAdminUserId:null,changeReason:'Policy',settings});
function setup(initialVersion=1,initialSignedIn=true){
  const version=signal(initialVersion), signedIn=signal(initialSignedIn);
  TestBed.configureTestingModule({imports:[AdminBiddingComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:version,isAdminSignedIn:()=>signedIn()}}]});
  const fixture=TestBed.createComponent(AdminBiddingComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl),component=fixture.componentInstance as any;
  fixture.detectChanges();return {version,signedIn,fixture,http,urls,component};
}

describe('Admin bidding settings',()=>{
  it('loads settings for a newly refreshed generation-zero admin session',()=>{
    const {fixture,http,urls}=setup(0);expect(fixture.nativeElement.textContent).toContain('Loading policy');
    const request=http.expectOne(urls.resolve('admin/bidding/settings'));expect(request.request.method).toBe('GET');request.flush(policy(42));fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Policy version 42');http.verify();fixture.destroy();
  });
  it('shows unsupported oversight without requesting nonexistent endpoints',()=>{
    const {fixture,http,urls}=setup();http.expectOne(urls.resolve('admin/bidding/settings')).flush(policy(42));fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Request oversight and activity summaries are not available');http.expectNone(r=>r.url.includes('/v2')||r.url.endsWith('/dashboard'));http.verify();fixture.destroy();
  });
  it('updates settings with the exact current version and reloads on conflict',()=>{
    const {fixture,http,urls,component:c}=setup();http.expectOne(urls.resolve('admin/bidding/settings')).flush(policy(42));
    c.changeReason='Approved policy update';c.updatePolicy();let put=http.expectOne(urls.resolve('admin/bidding/settings'));expect(put.request.method).toBe('PUT');expect(put.request.body.expectedCurrentVersionId).toBe(42);expect(put.request.body.changeReason).toBe('Approved policy update');put.flush(policy(43));
    c.changeReason='Another change';c.updatePolicy();put=http.expectOne(urls.resolve('admin/bidding/settings'));put.flush({}, {status:409,statusText:'Conflict'});http.expectOne(urls.resolve('admin/bidding/settings')).flush(policy(44));
    expect(c.policyError()).toContain('Policy changed');expect(c.settings().id).toBe('44');http.verify();fixture.destroy();
  });
  it('rejects invalid policy locally and does not send a PUT',()=>{
    const {fixture,http,urls,component:c}=setup();http.expectOne(urls.resolve('admin/bidding/settings')).flush(policy(42));c.changeReason='Invalid';c.draft.update((d:typeof settings)=>({...d,minimumDurationMinutes:0}));c.updatePolicy();
    http.expectNone(r=>r.method==='PUT');http.verify();fixture.destroy();
  });
  it('shows a settings error and retries the supported endpoint',()=>{
    const {fixture,http,urls,component:c}=setup();http.expectOne(urls.resolve('admin/bidding/settings')).flush({}, {status:503,statusText:'Unavailable'});fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Bidding policy is unavailable');
    c.loadSettings();http.expectOne(urls.resolve('admin/bidding/settings')).flush(policy(42));expect(c.settings().id).toBe('42');http.verify();fixture.destroy();
  });
  it('rejects stale responses and does not make requests without an admin session',()=>{
    const {fixture,http,urls,version,signedIn,component:c}=setup();const request=http.expectOne(urls.resolve('admin/bidding/settings'));version.set(2);signedIn.set(false);fixture.detectChanges();request.flush(policy(42));
    expect(c.settings()).toBeNull();c.loadSettings();c.updatePolicy();http.expectNone(()=>true);http.verify();fixture.destroy();
  });
});
