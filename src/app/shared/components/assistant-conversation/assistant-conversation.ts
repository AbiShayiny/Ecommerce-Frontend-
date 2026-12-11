import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { AssistantConversationStore } from '../../../core/services/assistant-conversation.store';
import { DevelopmentAssistantIntegration } from '../../../core/services/development-assistant-integration';
import { environment } from '../../../../environments/environment';
@Component({selector:'app-assistant-conversation',standalone:true,imports:[DatePipe,FormsModule],template:`
<section aria-label="Assistant conversation">
<p>AI replies are currently unavailable while the provider is unconfigured.</p>
@if (syntheticDevelopmentEnabled) { <section aria-label="Synthetic Assistant development integration"><h2>Development-only Assistant flow</h2><p>Conversation {{syntheticConversationId}} is fixture-owned. Provider calls and production history are disabled.</p><form (ngSubmit)="runSyntheticMessage()"><label for="synthetic-assistant-message">Synthetic message</label><input id="synthetic-assistant-message" name="syntheticAssistantMessage" [ngModel]="syntheticMessage()" (ngModelChange)="syntheticMessage.set($event)" maxlength="2000"><button type="submit" [disabled]="syntheticLoading()">{{syntheticLoading()?'Sending...':'Send synthetic message'}}</button></form>@if(syntheticStatus()){<p role="status">{{syntheticStatus()}}</p>}</section> }
@if (!auth.isBuyerSignedIn()) { <p>Sign in as a Buyer to start a conversation.</p> }
@else {
 @if (store.status()==='uncertain') { <p role="alert">{{ store.error() }}</p> }
 @if (store.listStatus()==='loading') { <p role="status">Loading conversations...</p> }
 @if (store.listStatus()==='error') { <p role="alert">{{ store.listError() }} <button type="button" (click)="store.retryConversations()">Retry discovery</button></p> }
 @if (store.conversations(); as conversations) { <nav aria-label="Your conversations"><h2>Your conversations</h2>@if (!conversations.items.length) { <p>No conversations found.</p> } @else { <ul>@for (item of conversations.items; track item.conversationId) { <li><button type="button" (click)="store.select(item.conversationId)">{{ item.createdAtUtc | date:'medium' }}</button></li> }</ul> } <p>Page {{ conversations.page }} of {{ conversations.totalPages }}</p><button type="button" [disabled]="conversations.page<=1 || store.listStatus()==='loading'" (click)="store.newerConversations()">Previous conversations</button> <button type="button" [disabled]="conversations.page>=conversations.totalPages || store.listStatus()==='loading'" (click)="store.olderConversations()">More conversations</button></nav> }
 @if (!store.conversation()) { @if (store.status()!=='error' && store.error()) { <p role="alert">{{ store.error() }}</p> } <button type="button" [disabled]="store.status()==='creating' || store.listStatus()==='loading' || store.status()==='uncertain'" (click)="store.start()">{{ store.status()==='creating' ? 'Starting...' : 'Start conversation' }}</button> }
 @else {
  @if (store.status()==='loading') { <p role="status">Loading conversation...</p> }
  @else if (store.status()==='error') { <p role="alert">{{ store.error() }} <button type="button" (click)="store.refresh()">Retry history</button></p> }
  @else if (store.conversation(); as conversation) {
   @if (!conversation.messages.length) { <p>No messages in this conversation.</p> }
   @else { <ol>@for (message of conversation.messages; track message.messageId) { <li><strong>{{ message.role }}</strong><p>{{ message.content }}</p><time>{{ message.createdAtUtc | date:'medium' }}</time></li> }</ol> }
   @if (conversation.next) { <button type="button" (click)="store.older()">Load older messages</button> }
   <button type="button" (click)="store.refresh()">Refresh history</button>
  }
 }
}
</section>`})
export class AssistantConversationComponent {
 protected readonly auth=inject(AuthService);protected readonly store=inject(AssistantConversationStore);private readonly developmentAssistant=inject(DevelopmentAssistantIntegration);
 protected readonly syntheticDevelopmentEnabled=environment.syntheticBiddingPreparation;protected readonly syntheticConversationId=this.developmentAssistant.conversationId;protected readonly syntheticMessage=signal(this.developmentAssistant.defaultMessage);protected readonly syntheticLoading=signal(false);protected readonly syntheticStatus=signal('');
 protected runSyntheticMessage():void{if(!this.syntheticDevelopmentEnabled||this.syntheticLoading())return;this.syntheticLoading.set(true);this.syntheticStatus.set('Sending synthetic Assistant message...');void this.developmentAssistant.send(this.syntheticMessage()).then(message=>{this.syntheticLoading.set(false);this.syntheticStatus.set(message);});}
}
