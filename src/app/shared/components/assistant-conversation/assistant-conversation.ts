import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { AssistantConversationStore } from '../../../core/services/assistant-conversation.store';
@Component({selector:'app-assistant-conversation',standalone:true,imports:[DatePipe],template:`
<section aria-label="Assistant conversation">
<p>AI replies are currently unavailable. Conversation history is available only for a conversation started during this session.</p>
@if (!auth.isBuyerSignedIn()) { <p>Sign in as a Buyer to start a conversation.</p> }
@else {
 @if (store.status()==='uncertain') { <p role="alert">{{ store.error() }} A new conversation may have been created, but cannot be recovered here.</p> }
 @else if (!store.conversation()) { @if (store.error()) { <p role="alert">{{ store.error() }}</p> } <button type="button" [disabled]="store.status()==='creating'" (click)="store.start()">{{ store.status()==='creating' ? 'Starting...' : 'Start conversation' }}</button> }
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
export class AssistantConversationComponent {protected readonly auth=inject(AuthService);protected readonly store=inject(AssistantConversationStore);}
