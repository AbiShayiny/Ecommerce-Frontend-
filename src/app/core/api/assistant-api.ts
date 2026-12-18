
import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiUrl } from './api-url';
import { Observable, throwError } from 'rxjs';

export interface AssistantConversationCreated {
  conversationId: string;
  createdAtUtc: string;
}

export interface AssistantConversationListItem {
  conversationId: string;
  createdAtUtc: string;
}

export interface AssistantConversationList {
  items: AssistantConversationListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface AssistantHistoryMessage {
  messageId: string;
  sequenceNumber: number;
  role: 'Buyer' | 'Assistant';
  content: string;
  createdAtUtc: string;
}

export interface AssistantHistory {
  conversationId: string;
  createdAtUtc: string;
  messages: AssistantHistoryMessage[];
  pagination: {
    pageSize: number;
    hasMore: boolean;
    nextBeforeSequence: number | null;
  };
}

export interface AssistantMessageRequest {
  message: string;
}

// Actual Backend response
export interface AssistantSendResponse {
  userMessage: AssistantHistoryMessage;
  assistantMessage: AssistantHistoryMessage;
}

// Synthetic/development response only
export interface AssistantSubmission {
  conversationId: string;
  buyerMessage: AssistantHistoryMessage;
  assistantMessage: AssistantHistoryMessage;
  recommendations: AssistantRecommendation[];
}

export interface AssistantRecommendation {
  productId: number;
  name: string;
  category: string;
  price: number;
  isInStock: boolean;
  warrantyDurationMonths: number;
  imageUrl: string | null;
}

export interface AssistantRecommendationResponse {
  content: string;
  recommendations: AssistantRecommendation[];
}

@Injectable({ providedIn: 'root' })
export class AssistantApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);

  create() {
    return this.http.post<AssistantConversationCreated>(
      this.urls.resolve('assistant/conversations'),
      {},
    );
  }

  history(id: string, beforeSequence: number | null = null) {
    let params = new HttpParams().set('pageSize', 20);

    if (beforeSequence !== null) {
      params = params.set('beforeSequence', beforeSequence);
    }

    return this.http.get<AssistantHistory>(
      this.urls.resolve(`assistant/conversations/${id}`),
      { params },
    );
  }

  send(id: string, message: string) {
    const body: AssistantMessageRequest = { message };

    return this.http.post<AssistantSendResponse>(
      this.urls.resolve(`assistant/conversations/${id}/messages`),
      body,
    );
  }

  // The existing recommendations component must be told this feature is unavailable.
  recommend(_message: string): Observable<AssistantRecommendationResponse> {
    return throwError(() => new Error('Assistant recommendations are unavailable.'));
  }
}
