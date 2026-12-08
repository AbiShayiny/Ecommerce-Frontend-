import { Component, inject } from '@angular/core';
import { AiAssistantService } from '../../../core/services/ai-assistant.service';
import { AssistantConversationComponent } from '../assistant-conversation/assistant-conversation';
@Component({selector:'app-ai-chatbot',standalone:true,imports:[AssistantConversationComponent],templateUrl:'./ai-chatbot.html',styleUrl:'./ai-chatbot.scss'})
export class AiChatbotComponent {protected readonly ai=inject(AiAssistantService);protected readonly isOpen=this.ai.chatbotOpen;protected toggle():void{this.ai.toggleChatbot();}}
