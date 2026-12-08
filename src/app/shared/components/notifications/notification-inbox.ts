import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { NotificationFilter } from '../../../core/api/notifications-api';
import { NotificationsStore } from '../../../core/services/notifications.store';
@Component({selector:'app-notification-inbox',standalone:true,imports:[DatePipe],template:`
<section class="notification-inbox" aria-label="Notification inbox"><h1>Notifications</h1>
@if (store.page(); as page) { <p>Unread: {{ page.unreadCount }}</p> }
<label for="notification-filter">Show</label> <select id="notification-filter" [value]="store.filter()" [disabled]="store.busy() || store.status() === 'loading'" (change)="filter($any($event.target).value)"><option value="all">All</option><option value="unread">Unread</option><option value="read">Read</option></select>
@if (store.notice()) { <p role="status">{{ store.notice() }}</p> }
@if (store.status() === 'loading') { <p role="status">Loading notifications...</p> }
@else if (store.status() === 'error') { <p role="alert">{{ store.error() }} <button type="button" (click)="store.load()">Retry</button></p> }
@else if (store.page(); as page) {
  @if (!page.items.length) { <p>No notifications in this view.</p> }
  @else { <ul>@for (item of page.items; track item.id) { <li><article><h2>{{ item.title }}</h2><p>{{ item.message }}</p><p>{{ item.isRead ? 'Read' : 'Unread' }} - {{ item.createdAtUtc | date:'medium' }}</p>@if (item.readAtUtc) { <p>Read at {{ item.readAtUtc | date:'medium' }}</p> } @if (!item.isRead) { <button type="button" [disabled]="store.busy()" (click)="store.markRead(item.id)">Mark as read</button> }</article></li> }</ul> }
  <nav aria-label="Notification pages"><button type="button" [disabled]="store.busy()" (click)="store.load()">First page</button> <button type="button" [disabled]="store.busy() || !page.nextCursor" (click)="store.next()">Next page</button></nav>
}
</section>`,styles:[`.notification-inbox { max-width: 60rem; margin: 1.5rem auto; padding: 1rem; } ul { list-style: none; padding: 0; } li { padding: 1rem; margin: .75rem 0; border: 1px solid #ddd; border-radius: .5rem; } h2 { font-size: 1.1rem; }`]})
export class NotificationInboxComponent { protected readonly store=inject(NotificationsStore); protected filter(value:string):void {if(value==='all'||value==='unread'||value==='read')this.store.setFilter(value as NotificationFilter);} }
