import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
export type NotificationFilter = 'all' | 'unread' | 'read';
export interface NotificationItem { id:string; notificationType:string; title:string; message:string; isRead:boolean; createdAtUtc:string; readAtUtc:string|null; relatedEntityType:string|null; relatedEntityId:string|null; }
export interface NotificationPage { items:NotificationItem[]; unreadCount:number; nextCursor:string|null; }
@Injectable({providedIn:'root'})
export class NotificationsApi {
 private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
 list(read:NotificationFilter='all',cursor:string|null=null) { let params=new HttpParams().set('pageSize',20).set('read',read);if(cursor!==null)params=params.set('cursor',cursor);return this.http.get<NotificationPage>(this.urls.resolve('notifications'),{params}); }
 markRead(id:string) {return this.http.put<void>(this.urls.resolve(`notifications/${id}/read`),null);}
}
