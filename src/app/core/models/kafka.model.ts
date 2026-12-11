export interface KafkaTopicInfo {
  name: string;
  partitions: number;
  replicationFactor: number;
  retentionMs: string;
  retentionBytes?: string;
  cleanupPolicy: string;
}

export interface KafkaConsumerGroupInfo {
  groupId: string;
  state: string;
  membersCount: number;
  coordinator: string;
  topics: string[];
  totalLag?: number;
}

export interface KafkaRecentEvent {
  eventType: string;
  partition: number;
  offset: number;
  summary: string;
}

export interface KafkaAnalytics {
  totalOrderEventsProcessed?: number;
  totalDuplicatesIgnored?: number;
  totalMetricEventsProcessed?: number;
  totalDltEvents?: number;
  recentEvents?: KafkaRecentEvent[];
}

export interface KafkaTopicCreateRequest {
  name: string;
  partitions: number;
  replicationFactor: number;
  retentionMs: string;
  cleanupPolicy: string;
  retentionBytes?: string;
}

export interface KafkaTopicConfigRequest {
  retentionMs: string;
  retentionBytes?: string;
}

export interface KafkaActionResponse {
  message?: string;
  throughputMsgSec?: number | string;
}
