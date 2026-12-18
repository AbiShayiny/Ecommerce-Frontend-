
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { AssistantConversationStore } from '../../../core/services/assistant-conversation.store';

@Component({
  selector: 'app-assistant-conversation',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './assistant-conversation.html',
  styleUrl: './assistant-conversation.scss',
})
export class AssistantConversationComponent {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(AssistantConversationStore);
  protected readonly draft = signal('');

  protected readonly suggestedQuestions = [
    'How does Click & Collect work?',
    'What laptops are in stock?',
    'How do I checkout and pay?',
    'How can I track my order status?',
    'What is the return & support policy?',
  ];

  public send(text = this.draft()): void {
    const message = text.trim();

    if (!message || message.length > 2000 || !this.store.conversation() ||
        ['loading', 'creating', 'sending', 'uncertain'].includes(this.store.status())) {
      return;
    }

    this.store.send(message);

    if (text === this.draft()) {
      this.draft.set('');
    }
  }
}
