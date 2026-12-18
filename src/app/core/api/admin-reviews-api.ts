import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface AdminReview { id:number; productId:number; productName:string; buyerUserId:string; orderId:string; rating:number; comment:string|null; createdAtUtc:string; updatedAtUtc:string; reviewerDisplayName:string; moderationStatus:number|string; moderationReason:string|null; moderatedAtUtc:string|null; etag:string; }
export interface AdminReviewsPage { items:AdminReview[]; page:number; pageSize:number; totalCount:number; totalPages:number; }
export interface ReviewModerationHistory { id:number; reviewId:number; adminUserId:string; previousStatus:number|string; newStatus:number|string; reason:string|null; createdAtUtc:string; }
@Injectable({providedIn:'root'})
export class AdminReviewsApi {
  private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
  list(query:{page?:number;pageSize?:number;status?:string;search?:string;productId?:number}={}) { let params=new HttpParams(); for(const [key,value] of Object.entries(query)) if(value!==undefined&&value!=='') params=params.set(key,String(value)); return this.http.get<AdminReviewsPage>(this.urls.resolve('admin/reviews'),{params}); }
  get(id:number) { return this.http.get<AdminReview>(this.urls.resolve(`admin/reviews/${id}`)); }
  moderate(id:number,status:string,reason:string|null,etag?:string) { return this.http.put<AdminReview>(this.urls.resolve(`admin/reviews/${id}/moderation-status`),{moderationStatus:status,reason,etag},{headers:etag?{'If-Match':etag}:{}}); }
  history(id:number) { return this.http.get<ReviewModerationHistory[]>(this.urls.resolve(`admin/reviews/${id}/history`)); }
}
