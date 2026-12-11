import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BindingInfo, ExchangeInfo, ExchangeType, QueueInfo } from '../../../../core/models';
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

  // Exchanges
  exchanges: ExchangeInfo[] = [];
  isLoadingExchanges = false;
  errorExchanges = '';
  readonly exchangeTypes: ExchangeType[] = ['direct', 'topic', 'fanout', 'headers'];
  newExchange: { name: string; type: ExchangeType } = { name: '', type: 'direct' };

  // Bindings
  bindings: BindingInfo[] = [];
  isLoadingBindings = false;
  errorBindings = '';
  newBinding = { exchangeName: '', queueName: '', routingKey: '' };

  constructor(
    private rabbit: RabbitmqAdminService,
    private notifications: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadQueues();
    this.loadExchanges();
    this.loadBindings();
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

  deleteQueue(queueName: string): void {
    if (!confirm(`¿Seguro que deseas ELIMINAR la cola '${queueName}'? Se perderán sus mensajes.`)) return;
    this.rabbit.deleteQueue(queueName).subscribe({
      next: () => {
        this.notifications.info(`Cola '${queueName}' eliminada.`);
        this.loadQueues();
        this.loadBindings();
      },
      error: err => this.notifications.error(`Error al eliminar la cola '${queueName}'`, err),
    });
  }

  // --- Exchanges ---
  loadExchanges(): void {
    this.isLoadingExchanges = true;
    this.errorExchanges = '';
    this.rabbit.listExchanges().subscribe({
      next: data => { this.exchanges = data; this.isLoadingExchanges = false; },
      error: err => { this.errorExchanges = httpErrorMessage(err); this.isLoadingExchanges = false; },
    });
  }

  /** Exchanges internos de RabbitMQ (default y amq.*) no se pueden eliminar. */
  isProtectedExchange(name: string): boolean {
    return !name || name.startsWith('amq.');
  }

  /** Exchanges validos como origen de un binding (excluye el default). */
  bindableExchanges(): ExchangeInfo[] {
    return this.exchanges.filter(ex => !!ex.name);
  }

  createExchange(): void {
    const name = this.newExchange.name.trim();
    if (!name) return;
    this.rabbit.createExchange({ name, type: this.newExchange.type, durable: true, autoDelete: false }).subscribe({
      next: () => {
        this.notifications.info(`Exchange '${name}' (${this.newExchange.type}) creado exitosamente.`);
        this.newExchange.name = '';
        this.loadExchanges();
      },
      error: err => this.notifications.error(`Error al crear el exchange '${name}'`, err),
    });
  }

  deleteExchange(name: string): void {
    if (!confirm(`¿Seguro que deseas eliminar el exchange '${name}'?`)) return;
    this.rabbit.deleteExchange(name).subscribe({
      next: () => {
        this.notifications.info(`Exchange '${name}' eliminado.`);
        this.loadExchanges();
        this.loadBindings();
      },
      error: err => this.notifications.error(`Error al eliminar el exchange '${name}'`, err),
    });
  }

  // --- Bindings ---
  loadBindings(): void {
    this.isLoadingBindings = true;
    this.errorBindings = '';
    this.rabbit.listBindings().subscribe({
      next: data => { this.bindings = data; this.isLoadingBindings = false; },
      error: err => { this.errorBindings = httpErrorMessage(err); this.isLoadingBindings = false; },
    });
  }

  createBinding(): void {
    const { exchangeName, queueName } = this.newBinding;
    const routingKey = this.newBinding.routingKey.trim();
    if (!exchangeName || !queueName) return;
    this.rabbit.createBinding({ queueName, exchangeName, routingKey }).subscribe({
      next: () => {
        this.notifications.info(`Binding creado: ${exchangeName} → ${queueName} (routing key: '${routingKey}').`);
        this.newBinding.routingKey = '';
        this.loadBindings();
      },
      error: err => this.notifications.error('Error al crear el binding', err),
    });
  }

  deleteBinding(b: BindingInfo): void {
    if (!confirm(`¿Eliminar el binding ${b.source} → ${b.destination} (routing key '${b.routingKey}')?`)) return;
    this.rabbit.deleteBinding(b.source, b.destination, b.routingKey ?? '').subscribe({
      next: () => {
        this.notifications.info('Binding eliminado.');
        this.loadBindings();
      },
      error: err => this.notifications.error('Error al eliminar el binding', err),
    });
  }
}
