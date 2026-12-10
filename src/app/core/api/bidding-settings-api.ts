import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';

export interface BiddingSettings {
  minimumDurationMinutes: number; maximumDurationMinutes: number; defaultDurationMinutes: number;
  awardWindowMinutes: number; allowScheduledBidding: boolean; allowExtensions: boolean;
  maximumExtensions: number; maximumExtensionMinutes: number;
  enableDeadlineReminders: boolean; reminderBeforeMinutes: number;
}

@Injectable({providedIn:'root'})
export class BiddingSettingsApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  get() { return this.http.get<BiddingSettings>(this.urls.resolve('buyer/bidding/settings')); }
}
