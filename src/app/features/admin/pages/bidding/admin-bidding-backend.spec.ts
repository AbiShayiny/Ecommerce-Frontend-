import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { AdminBiddingComponent } from './admin-bidding';

describe('admin bidding backend settings',()=>{
  it('loads and updates settings without requesting unsupported oversight APIs',()=>{
    TestBed.configureTestingModule({imports:[AdminBiddingComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{sessionVersion:()=>1,isAdminSignedIn:()=>true}}]});
    const fixture=TestBed.createComponent(AdminBiddingComponent),http=TestBed.inject(HttpTestingController),urls=TestBed.inject(ApiUrl);fixture.detectChanges();
    const settings={minimumDurationMinutes:60,maximumDurationMinutes:10080,defaultDurationMinutes:1440,awardWindowMinutes:2880,allowScheduledBidding:true,allowExtensions:true,maximumExtensions:1,maximumExtensionMinutes:1440,enableDeadlineReminders:true,reminderBeforeMinutes:30};
    http.expectOne(urls.resolve('admin/bidding/settings')).flush({id:1,effectiveAtUtc:'2026-12-07T00:00:00Z',changedByAdminUserId:null,changeReason:'Initial',settings});fixture.detectChanges();
    const component=fixture.componentInstance as any;component.changeReason='Policy update';component.updatePolicy();const update=http.expectOne(urls.resolve('admin/bidding/settings'));expect(update.request.method).toBe('PUT');expect(update.request.body.expectedCurrentVersionId).toBe(1);update.flush({id:2,effectiveAtUtc:'2026-12-08T00:00:00Z',changedByAdminUserId:null,changeReason:'Policy update',settings});fixture.detectChanges();expect(fixture.nativeElement.textContent).toContain('Policy updated');http.verify();fixture.destroy();
  });
});
