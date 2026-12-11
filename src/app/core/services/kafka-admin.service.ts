import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  KafkaActionResponse, KafkaAnalytics, KafkaConsumerGroupInfo, KafkaTopicConfigRequest,
  KafkaTopicCreateRequest, KafkaTopicInfo,
} from '../models';

/** Cliente del Admin REST de Kafka expuesto por el BFF (/admin/kafka). */
@Injectable({ providedIn: 'root' })
export class KafkaAdminService {
  private readonly baseUrl = `${environment.apiConfig.uri}/admin/kafka`;

  constructor(private http: HttpClient) {}

  listTopics(): Observable<KafkaTopicInfo[]> {
    return this.http.get<KafkaTopicInfo[]>(`${this.baseUrl}/topics`);
  }

  createTopic(body: KafkaTopicCreateRequest): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/topics`, body);
  }

  updateTopicConfig(name: string, body: KafkaTopicConfigRequest): Observable<unknown> {
    return this.http.put(`${this.baseUrl}/topics/${encodeURIComponent(name)}/config`, body);
  }

  deleteTopic(name: string): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/topics/${encodeURIComponent(name)}`);
  }

  listConsumerGroups(): Observable<KafkaConsumerGroupInfo[]> {
    return this.http.get<KafkaConsumerGroupInfo[]>(`${this.baseUrl}/consumer-groups`);
  }

  getAnalytics(): Observable<KafkaAnalytics> {
    return this.http.get<KafkaAnalytics>(`${this.baseUrl}/analytics`);
  }

  simulateEvent(simulateError: boolean): Observable<KafkaActionResponse> {
    return this.http.post<KafkaActionResponse>(`${this.baseUrl}/simulate`, {
      simulateError,
      orderId: Math.floor(Math.random() * 900) + 100,
    });
  }

  loadTest(count = 500): Observable<KafkaActionResponse> {
    return this.http.post<KafkaActionResponse>(`${this.baseUrl}/load-test`, { count, fixedKey: false });
  }

  reprocessDlt(): Observable<KafkaActionResponse> {
    return this.http.post<KafkaActionResponse>(`${this.baseUrl}/dlt/reprocess`, {});
  }
}
