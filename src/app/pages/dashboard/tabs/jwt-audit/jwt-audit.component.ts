import { Component } from '@angular/core';
import { TokenInfoComponent } from '../../../../shared/components/token-info/token-info.component';

@Component({
  selector: 'app-jwt-audit-tab',
  standalone: true,
  imports: [TokenInfoComponent],
  templateUrl: './jwt-audit.component.html',
})
export class JwtAuditTabComponent {}
