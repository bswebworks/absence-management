import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-status',
  standalone: true,
  template: `<span class="badge" [class]="cls[status] || 'text-bg-secondary'">{{ label || status }}</span>`,
})
export class StatusBadgeComponent {
  @Input({ required: true }) status = '';
  @Input() label = '';
  cls: Record<string, string> = {
    pending: 'text-bg-warning', approved: 'text-bg-success', rejected: 'text-bg-danger', cancelled: 'text-bg-secondary',
  };
}
