import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
export interface AssistantConversationCreated { conversationId:string; createdAtUtc:string; }
export interface AssistantHistoryMessage { messageId:string; sequenceNumber:number; role:'Buyer'|'Assistant'; content:string; createdAtUtc:string; }
export interface AssistantHistory { conversationId:string; createdAtUtc:string; messages:AssistantHistoryMessage[]; pagination:{pageSize:number;hasMore:boolean;nextBeforeSequence:number|null}; }
@Injectable({providedIn:'root'})
export class AssistantApi {
 private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
 create(){return this.http.post<AssistantConversationCreated>(this.urls.resolve('assistant/conversations'),{});}
 history(id:string,beforeSequence:number|null=null){let params=new HttpParams().set('pageSize',20);if(beforeSequence!==null)params=params.set('beforeSequence',beforeSequence);return this.http.get<AssistantHistory>(this.urls.resolve(`assistant/conversations/${id}`),{params});}
}
