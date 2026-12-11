import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QueueInfo } from '../../../../core/models';
import { NotificationService } from '../../../../core/services/notification.service';
import { RabbitmqAdminService } from '../../../../core/services/rabbitmq-admin.service';
import { httpErrorMessage } from '../../../../shared/utils/http-error';

@Component({
  selector: 'app-rabbitmq-console-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './rabbitmq-console.component.html',
})
export class RabbitmqConsoleTabComponent implements OnInit {
  queues: QueueInfo[] = [];
  isLoadingQueues = false;
  errorQueues = '';

  selectedDlqTask = 'email';
  isSendingDlq = false;
  newQueueName = '';

  constructor(
    private rabbit: RabbitmqAdminService,
    private notifications: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadQueues();
  }

  loadQueues(): void {
    this.isLoadingQueues = true;
    this.errorQueues = '';
    this.rabbit.listQueues().subscribe({
      next: data => { this.queues = data; this.isLoadingQueues = false; },
      error: err => { this.errorQueues = httpErrorMessage(err); this.isLoadingQueues = false; },
    });
  }

  triggerSimulatedFailure(): void {
    this.isSendingDlq = true;
    this.rabbit.simulateDlq({
      taskType: this.selectedDlqTask,
      orderId: 999,
      reason: 'Fallo forzado desde Frontend para demostración en vivo de Dead Letter Queue',
    }).subscribe({
      next: res => {
        this.notifications.info(`Simulación disparada: ${res.message}. El mensaje fue enviado a ${res.expectedDlq}.`);
        this.isSendingDlq = false;
        setTimeout(() => this.loadQueues(), 1000);
      },
      error: err => {
        this.notifications.error('Error al simular fallo a DLQ', err);
        this.isSendingDlq = false;
      },
    });
  }

  createCustomQueue(): void {
    const name = this.newQueueName.trim();
    if (!name) return;
    this.rabbit.createQueue(name).subscribe({
      next: () => {
        this.notifications.info(`Cola '${name}' creada exitosamente vía RabbitAdmin API.`);
        this.newQueueName = '';
        this.loadQueues();
      },
      error: err => this.notifications.error('Error al crear cola', err),
    });
  }

  purgeQueue(queueName: string): void {
    this.rabbit.purgeQueue(queueName).subscribe({
      next: () => {
        this.notifications.info(`Cola '${queueName}' purgada exitosamente.`);
        this.loadQueues();
      },
      error: err => this.notifications.error('Error al purgar cola', err),
    });
  }
}
