import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CustomerManagementComponent, TRANSPORTER_DIRECTORY } from '../customer-management/customer-management.component';

@Component({
  selector: 'app-transporter-management', standalone: true,
  imports: [CustomerManagementComponent],
  providers: [{provide: TRANSPORTER_DIRECTORY, useValue: true}],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './transporter-management.component.html'
})
export class TransporterManagementComponent {}
