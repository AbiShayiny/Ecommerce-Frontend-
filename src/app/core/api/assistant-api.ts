import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
export interface AssistantConversationCreated { conversationId:string; createdAtUtc:string; }
export interface AssistantHistoryMessage { messageId:string; sequenceNumber:number; role:'Buyer'|'Assistant'; content:string; createdAtUtc:string; }
export interface AssistantHistory { conversationId:string; createdAtUtc:string; messages:AssistantHistoryMessage[]; pagination:{pageSize:number;hasMore:boolean;nextBeforeSequence:number|null}; }
export interface AssistantConversationListItem { conversationId:string; createdAtUtc:string; }
export interface AssistantConversationList { items:AssistantConversationListItem[]; page:number; pageSize:number; totalCount:number; totalPages:number; }
export interface AssistantSubmission { conversationId:string; buyerMessage:AssistantHistoryMessage; assistantMessage:AssistantHistoryMessage; recommendations:{productId:number;name:string;category:string;price:number;isInStock:boolean;warrantyDurationMonths:number;imageUrl:string|null}[]; }
export interface AssistantRecommendation { productId:number; name:string; category:string; price:number; isInStock:boolean; warrantyDurationMonths:number; imageUrl:string|null; }
export interface AssistantRecommendationResponse { content:string; recommendations:AssistantRecommendation[]; }
export interface AssistantMessageRequest { message:string; }
@Injectable({providedIn:'root'})
export class AssistantApi {
 private readonly http=inject(HttpClient); private readonly urls=inject(ApiUrl);
 create(){return this.http.post<AssistantConversationCreated>(this.urls.resolve('assistant/conversations'),{});}
 list(page=1,pageSize=20){return this.http.get<AssistantConversationList>(this.urls.resolve('assistant/conversations'),{params:new HttpParams().set('page',page).set('pageSize',pageSize)});}
 history(id:string,beforeSequence:number|null=null){let params=new HttpParams().set('pageSize',20);if(beforeSequence!==null)params=params.set('beforeSequence',beforeSequence);return this.http.get<AssistantHistory>(this.urls.resolve(`assistant/conversations/${id}`),{params});}
 submit(id:string,message:string){const body:AssistantMessageRequest={message};return this.http.post<AssistantSubmission>(this.urls.resolve(`assistant/conversations/${id}/messages`),body);}
 recommend(message:string){return this.http.post<AssistantRecommendationResponse>(this.urls.resolve('assistant/recommendations'),{message});}
}
