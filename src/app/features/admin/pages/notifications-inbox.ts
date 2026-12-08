import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { AccountProfileService } from '../../../core/services/account-profile.service';
import { NotificationInboxComponent } from '../../../shared/components/notifications/notification-inbox';
import { PortalLayoutComponent } from '../../../shared/layouts/portal-layout/portal-layout';
@Component({standalone:true,imports:[NotificationInboxComponent,PortalLayoutComponent],template:`
@if (auth.isAdminSignedIn()) { <app-portal-layout portalTitle="Admin Portal" [userName]="profile.profile()?.name || 'Admin'" [userSubtitle]="profile.profile()?.email || ''" [navItems]="navItems" (signOut)="signOut()"><app-notification-inbox /></app-portal-layout> }
`})
export class AdminNotificationInboxPage {
 protected readonly auth=inject(AuthService); protected readonly profile=inject(AccountProfileService); private readonly router=inject(Router);
 protected readonly navItems=[{label:'Dashboard',route:'/admin/dashboard'},{label:'Notifications',route:'/admin/notifications'}];
 protected signOut():void {this.auth.signOutAdmin();void this.router.navigate(['/admin/login']);}
}
