// ============================================================
// TOKEN INFO COMPONENT - Visor de claims del JWT
//
// Muestra los claims del token decodificado en una tabla.
// Util para verificar la integracion con Azure Entra ID y
// demostrar en la evaluacion que el JWT contiene los claims
// correctos (roles, scopes, tenant, etc.)
// ============================================================
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService, JwtClaims } from '../../../auth/auth.service';

interface ClaimRow {
  claim: string;
  value: string;
  description: string;
}

@Component({
  selector: 'app-token-info',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="token-panel" *ngIf="claims">
      <div class="panel-header" (click)="toggle()">
        <span class="panel-title">
          <span class="icon">🔑</span>
          JWT Claims del Token Azure
        </span>
        <span class="panel-badge badge-valid" *ngIf="!isExpired">✓ Valido</span>
        <span class="panel-badge badge-expired" *ngIf="isExpired">✗ Expirado</span>
        <span class="chevron" [class.open]="isOpen">▼</span>
      </div>

      <div class="panel-body" *ngIf="isOpen">
        <!-- Barra de tiempo restante del token -->
        <div class="token-ttl" *ngIf="!isExpired">
          <span class="ttl-label">Token expira en:</span>
          <div class="ttl-bar-wrapper">
            <div class="ttl-bar" [style.width.%]="ttlPercent"
                 [class.ttl-low]="ttlPercent < 25"></div>
          </div>
          <span class="ttl-time">{{ timeLeft }}</span>
        </div>

        <!-- Tabla de claims -->
        <table class="claims-table">
          <thead>
            <tr>
              <th>Claim</th>
              <th>Valor</th>
              <th>Descripcion</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let row of claimRows" [class.highlight]="row.claim === 'roles' || row.claim === 'scp'">
              <td class="claim-name"><code>{{ row.claim }}</code></td>
              <td class="claim-value">{{ row.value }}</td>
              <td class="claim-desc">{{ row.description }}</td>
            </tr>
          </tbody>
        </table>

        <!-- Raw token -->
        <details class="raw-token">
          <summary>Ver token JWT crudo</summary>
          <textarea class="token-raw" readonly [value]="rawToken"></textarea>
        </details>
      </div>
    </div>

    <div class="no-token" *ngIf="!claims">
      <span>⚠️ No hay token activo.</span>
    </div>
  `,
  styles: [`
    .token-panel {
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      overflow: hidden;
      margin: 16px 0;
      background: white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }
    .panel-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
      background: #1a1a2e;
      color: white;
      cursor: pointer;
      user-select: none;
    }
    .panel-header:hover { background: #16213e; }
    .panel-title { flex: 1; font-weight: 600; font-size: 0.95rem; }
    .icon { font-size: 1.1rem; }
    .panel-badge {
      font-size: 0.75rem;
      padding: 3px 10px;
      border-radius: 12px;
      font-weight: 600;
    }
    .badge-valid { background: #22c55e; color: #052e16; }
    .badge-expired { background: #ef4444; color: white; }
    .chevron { transition: transform 0.2s; font-size: 0.8rem; }
    .chevron.open { transform: rotate(180deg); }
    .panel-body { padding: 16px 18px; }

    .token-ttl {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      font-size: 0.85rem;
      color: #374151;
    }
    .ttl-label { white-space: nowrap; font-weight: 500; }
    .ttl-bar-wrapper {
      flex: 1;
      height: 8px;
      background: #e5e7eb;
      border-radius: 4px;
      overflow: hidden;
    }
    .ttl-bar {
      height: 100%;
      background: #22c55e;
      border-radius: 4px;
      transition: width 1s linear, background 0.3s;
    }
    .ttl-bar.ttl-low { background: #f59e0b; }
    .ttl-time { white-space: nowrap; font-weight: 600; color: #1a1a2e; }

    .claims-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    .claims-table th {
      text-align: left;
      padding: 8px 12px;
      background: #f9fafb;
      border-bottom: 2px solid #e5e7eb;
      color: #374151;
      font-weight: 600;
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .claims-table td { padding: 9px 12px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
    .claims-table tr:last-child td { border-bottom: none; }
    .claims-table tr.highlight td { background: #fffbeb; }
    .claim-name code {
      background: #f3f4f6;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.82rem;
      color: #0f3460;
      font-weight: 600;
    }
    .claim-value {
      max-width: 280px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: #1f2937;
      font-family: monospace;
      font-size: 0.82rem;
    }
    .claim-desc { color: #6b7280; font-size: 0.8rem; }

    .raw-token { margin-top: 16px; }
    .raw-token summary { cursor: pointer; color: #6b7280; font-size: 0.82rem; padding: 4px 0; }
    .token-raw {
      width: 100%;
      height: 80px;
      margin-top: 8px;
      font-size: 0.72rem;
      font-family: monospace;
      background: #1e1e1e;
      color: #d4d4d4;
      border: none;
      border-radius: 6px;
      padding: 8px;
      resize: vertical;
    }
    .no-token { padding: 12px; color: #f59e0b; font-size: 0.9rem; }
  `],
})
export class TokenInfoComponent implements OnInit {
  claims: JwtClaims | null = null;
  claimRows: ClaimRow[] = [];
  rawToken = '';
  isOpen = true;
  isExpired = false;
  ttlPercent = 100;
  timeLeft = '';

  private intervalId: ReturnType<typeof setInterval> | null = null;

  constructor(private authService: AuthService) {}

  ngOnInit(): void {
    this.authService.accessToken$.subscribe(token => {
      if (token) {
        this.rawToken = token;
        this.claims = this.authService.decodeToken(token);
        if (this.claims) {
          this.buildClaimRows(this.claims);
          this.startTtlTimer(this.claims);
        }
      }
    });

    // Si no hay token en el Subject todavia, pedirlo
    this.authService.getAccessToken().subscribe(token => {
      if (token && !this.claims) {
        this.rawToken = token;
        this.claims = this.authService.decodeToken(token);
        if (this.claims) {
          this.buildClaimRows(this.claims);
          this.startTtlTimer(this.claims);
        }
      }
    });
  }

  toggle(): void {
    this.isOpen = !this.isOpen;
  }

  private buildClaimRows(c: JwtClaims): void {
    this.claimRows = [
      { claim: 'preferred_username', value: c['preferred_username'] as string ?? '-', description: 'Email / UPN del usuario en Azure AD' },
      { claim: 'name',               value: c['name'] as string ?? '-',               description: 'Nombre completo del usuario' },
      { claim: 'oid',                value: c['oid'] as string ?? '-',                description: 'Object ID unico del usuario en Azure' },
      { claim: 'tid',                value: c['tid'] as string ?? '-',                description: 'Tenant ID de la organizacion' },
      { claim: 'aud',                value: c['aud'] as string ?? '-',                description: 'Audience: a quien esta destinado el token' },
      { claim: 'iss',                value: String(c['iss'] ?? '-'),                  description: 'Issuer: quien emitio el token (Azure)' },
      { claim: 'roles',              value: (c['roles'] as string[])?.join(', ') ?? '(ninguno)', description: '⭐ App Roles asignados (APPROLE_Operador)' },
      { claim: 'scp',                value: String(c['scp'] ?? '(ninguno)'),          description: '⭐ Scopes autorizados (Access)' },
      { claim: 'exp',                value: new Date((c['exp'] as number) * 1000).toLocaleString(), description: 'Fecha de expiracion del token' },
      { claim: 'iat',                value: new Date((c['iat'] as number) * 1000).toLocaleString(), description: 'Fecha de emision del token' },
    ];
  }

  private startTtlTimer(c: JwtClaims): void {
    if (this.intervalId) clearInterval(this.intervalId);

    const iatMs  = (c['iat'] as number) * 1000;
    const expMs  = (c['exp'] as number) * 1000;
    const totalMs = expMs - iatMs;

    const update = () => {
      const nowMs    = Date.now();
      const leftMs   = expMs - nowMs;
      this.isExpired = leftMs <= 0;

      if (!this.isExpired) {
        this.ttlPercent = Math.max(0, Math.min(100, (leftMs / totalMs) * 100));
        const mins  = Math.floor(leftMs / 60000);
        const secs  = Math.floor((leftMs % 60000) / 1000);
        this.timeLeft = `${mins}m ${secs}s`;
      } else {
        this.ttlPercent = 0;
        this.timeLeft = 'Expirado';
        if (this.intervalId) clearInterval(this.intervalId);
      }
    };

    update();
    this.intervalId = setInterval(update, 1000);
  }
}
