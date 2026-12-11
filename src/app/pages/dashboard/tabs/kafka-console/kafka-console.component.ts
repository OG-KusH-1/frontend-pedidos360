import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  KafkaAnalytics, KafkaConsumerGroupInfo, KafkaTopicConfigRequest, KafkaTopicCreateRequest, KafkaTopicInfo,
} from '../../../../core/models';
import { KafkaAdminService } from '../../../../core/services/kafka-admin.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { httpErrorMessage } from '../../../../shared/utils/http-error';

@Component({
  selector: 'app-kafka-console-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './kafka-console.component.html',
})
export class KafkaConsoleTabComponent implements OnInit {
  kafkaTopics: KafkaTopicInfo[] = [];
  kafkaConsumerGroups: KafkaConsumerGroupInfo[] = [];
  kafkaAnalytics: KafkaAnalytics | null = null;
  isLoadingKafka = false;
  errorKafka = '';
  isSimulatingKafka = false;
  newKafkaTopic = {
    name: '',
    partitions: 3,
    replicationFactor: 3,
    retentionMs: '604800000',
    retentionBytes: '52428800',
    cleanupPolicy: 'delete',
  };

  constructor(
    private kafka: KafkaAdminService,
    private notifications: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadKafkaData();
  }

  loadKafkaData(): void {
    this.isLoadingKafka = true;
    this.errorKafka = '';

    this.kafka.listTopics().subscribe({
      next: data => { this.kafkaTopics = data; this.isLoadingKafka = false; },
      error: err => {
        this.errorKafka = httpErrorMessage(err, 'Error conectando a Kafka');
        this.isLoadingKafka = false;
      },
    });
    this.kafka.listConsumerGroups().subscribe({
      next: data => { this.kafkaConsumerGroups = data; },
      error: () => {},
    });
    this.kafka.getAnalytics().subscribe({
      next: data => { this.kafkaAnalytics = data; },
      error: () => {},
    });
  }

  createKafkaTopic(): void {
    const t = this.newKafkaTopic;
    if (!t.name.trim()) return;
    const payload: KafkaTopicCreateRequest = {
      name: t.name,
      partitions: t.partitions,
      replicationFactor: t.replicationFactor,
      retentionMs: t.retentionMs,
      cleanupPolicy: t.cleanupPolicy,
      ...(t.retentionBytes?.trim() ? { retentionBytes: t.retentionBytes.trim() } : {}),
    };
    this.kafka.createTopic(payload).subscribe({
      next: () => {
        this.notifications.info(`Tópico Kafka '${t.name}' creado vía AdminClient.`);
        t.name = '';
        this.loadKafkaData();
      },
      error: err => this.notifications.error('Error al crear tópico', err),
    });
  }

  updateKafkaTopicRetention(topicName: string): void {
    const newRetention = prompt(`Nuevo retention.ms para '${topicName}' (ej: 86400000 = 24h, 604800000 = 7d):`, '86400000');
    if (!newRetention) return;
    const newRetentionBytes = prompt(`Nuevo retention.bytes para '${topicName}' (opcional, ej: 52428800 = 50MB; Cancelar/vacío para mantener actual):`, '52428800');
    const payload: KafkaTopicConfigRequest = { retentionMs: newRetention };
    if (newRetentionBytes && newRetentionBytes.trim()) {
      payload.retentionBytes = newRetentionBytes.trim();
    }
    this.kafka.updateTopicConfig(topicName, payload).subscribe({
      next: () => {
        this.notifications.info(`Retención de '${topicName}' actualizada (${newRetention} ms${payload.retentionBytes ? `, ${payload.retentionBytes} bytes` : ''}).`);
        this.loadKafkaData();
      },
      error: err => this.notifications.error('Error al actualizar configuración', err),
    });
  }

  deleteKafkaTopic(topicName: string): void {
    if (!confirm(`¿Seguro que deseas eliminar el tópico '${topicName}'?`)) return;
    this.kafka.deleteTopic(topicName).subscribe({
      next: () => {
        this.notifications.info(`Tópico '${topicName}' eliminado.`);
        this.loadKafkaData();
      },
      error: err => this.notifications.error('Error al eliminar tópico', err),
    });
  }

  simulateKafkaEvent(simulateError: boolean): void {
    this.isSimulatingKafka = true;
    this.kafka.simulateEvent(simulateError).subscribe({
      next: res => {
        this.notifications.info(res.message ?? 'Evento Kafka emitido.');
        this.isSimulatingKafka = false;
        setTimeout(() => this.loadKafkaData(), 1500);
      },
      error: err => {
        this.notifications.error('Error simulando evento Kafka', err);
        this.isSimulatingKafka = false;
      },
    });
  }

  runKafkaLoadTest(): void {
    this.isSimulatingKafka = true;
    this.kafka.loadTest(500).subscribe({
      next: res => {
        const throughput = res?.throughputMsgSec ?? 'N/A';
        const prefix = res?.message ? `${res.message} · ` : '';
        this.notifications.info(`${prefix}Prueba de carga (500 eventos): throughputMsgSec = ${throughput} msg/s`);
        this.isSimulatingKafka = false;
        setTimeout(() => this.loadKafkaData(), 1500);
      },
      error: err => {
        this.notifications.error('Error ejecutando prueba de carga Kafka', err);
        this.isSimulatingKafka = false;
      },
    });
  }

  reprocessKafkaDlt(): void {
    this.isSimulatingKafka = true;
    this.kafka.reprocessDlt().subscribe({
      next: res => {
        this.notifications.info(res?.message || 'Mensajes DLT reprocesados correctamente.');
        this.isSimulatingKafka = false;
        this.loadKafkaData();
      },
      error: err => {
        this.notifications.error('Error reprocesando mensajes DLT', err);
        this.isSimulatingKafka = false;
      },
    });
  }
}
