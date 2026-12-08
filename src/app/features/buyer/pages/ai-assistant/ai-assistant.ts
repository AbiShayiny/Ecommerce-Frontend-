import { Component } from '@angular/core';
import { AssistantConversationComponent } from '../../../../shared/components/assistant-conversation/assistant-conversation';
@Component({selector:'app-ai-assistant-page',standalone:true,imports:[AssistantConversationComponent],template:`<div class="container"><h1>BIDLIFY AI Assistant</h1><app-assistant-conversation /></div>`})
export class AiAssistantPageComponent {}
