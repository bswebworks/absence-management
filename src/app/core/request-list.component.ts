import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FIELD_ORDER, fieldLabel, formatField } from '../app.meta';
import { ApiService, ApprovalRequest, Decision, errorText } from './api.service';
import { SessionService } from './session.service';
import { StatusBadgeComponent } from './status-badge.component';
import { ViewerModalComponent } from './viewer-modal.component';

/**
 * A table of requests. Click a row to see its details and approval history.
 * mode 'mine'    : the employee can cancel a pending request
 * mode 'approve' : the manager can approve / reject a pending request (with a comment)
 */
@Component({
  selector: 'app-request-list',
  standalone: true,
  imports: [DatePipe, FormsModule, StatusBadgeComponent, ViewerModalComponent],
  template: `
  @if (!requests.length) {
    <p class="text-muted my-3">{{ empty }}</p>
  } @else {
  <div class="table-responsive">
  <table class="table table-hover align-middle mb-0">
    <thead><tr>
      <th scope="col">Reference</th><th scope="col">Request</th>
      @if (showEmployee) { <th scope="col">Employee</th> }
      <th scope="col">Submitted</th><th scope="col">Status</th><th scope="col"><span class="visually-hidden">Open</span></th>
    </tr></thead>
    <tbody>
    @for (r of requests; track r.reference) {
      <tr class="req-row" (click)="toggle(r)" [class.table-active]="open() === r.reference" [attr.data-ref]="r.reference">
        <td class="fw-bold text-nowrap">{{ r.reference }}</td>
        <td><div>{{ r.title }}</div><small class="text-muted">{{ r.type_name }}</small></td>
        @if (showEmployee) { <td>{{ r.employee.name }}<br><small class="text-muted">{{ r.employee.department }}</small></td> }
        <td class="text-nowrap">{{ r.created_at | date: 'd MMM y, HH:mm' }}</td>
        <td><app-status [status]="r.status" [label]="r.status_label" /></td>
        <td class="text-end" aria-hidden="true">{{ open() === r.reference ? '▴' : '▾' }}</td>
      </tr>
      @if (open() === r.reference) {
      <tr class="req-detail"><td [attr.colspan]="showEmployee ? 6 : 5">
        <div class="row g-4 py-2">
          <div class="col-lg-5">
            <h3 class="h6">Details</h3>
            <dl class="row mb-0 small">
              <dt class="col-5">Employee</dt><dd class="col-7">{{ r.employee.name }} · {{ r.employee.department }}</dd>
              <dt class="col-5">Approver</dt><dd class="col-7">{{ r.manager.name }}</dd>
              @for (f of fields(r); track f.key) { <dt class="col-5">{{ f.label }}</dt><dd class="col-7">{{ f.value }}</dd> }
              @if (r.decision_comment) { <dt class="col-5">Decision note</dt><dd class="col-7">{{ r.decision_comment }}</dd> }
            </dl>
          </div>
          <div class="col-lg-7">
            <h3 class="h6">Approval history</h3>
            <table class="table table-sm small mb-0 history">
              <thead><tr><th scope="col">When</th><th scope="col">Action</th><th scope="col">By</th><th scope="col">Comment</th></tr></thead>
              <tbody>
              @for (h of r.history; track $index) {
                <tr><td class="text-nowrap">{{ h.created_at | date: 'd MMM y, HH:mm' }}</td><td>{{ h.action_label }}</td><td>{{ h.actor_name }}</td><td>{{ h.comment || '—' }}</td></tr>
              }
              </tbody>
            </table>
          </div>
        </div>

        <button type="button" class="btn btn-sm btn-outline-secondary mt-3 open-viewer" (click)="viewing.set(r)">Open with its template</button>
        @if (error()) { <div class="alert alert-danger mt-3 mb-0 py-2" role="alert">{{ error() }}</div> }

        @if (r.status === 'pending' && mode === 'approve' && r.manager.id === session.userId()) {
          <div class="mt-3 decide">
            <label class="form-label fw-bold" [for]="'c-' + r.reference">Your comment <span class="fw-normal text-muted">(needed to reject)</span></label>
            <textarea class="form-control" rows="2" [id]="'c-' + r.reference" [(ngModel)]="comment"></textarea>
            <div class="mt-2 d-flex gap-2">
              <button type="button" class="btn btn-success" [disabled]="busy()" (click)="decide(r, 'approve')">Approve</button>
              <button type="button" class="btn btn-outline-danger" [disabled]="busy()" (click)="decide(r, 'reject')">Reject</button>
            </div>
          </div>
        }
        @if (r.status === 'pending' && mode === 'mine' && r.employee.id === session.userId()) {
          <button type="button" class="btn btn-outline-secondary mt-3" [disabled]="busy()" (click)="decide(r, 'cancel')">Cancel this request</button>
        }
      </td></tr>
      }
    }
    </tbody>
  </table>
  </div>
  }
  @if (viewing(); as v) {
    <app-viewer-modal [reference]="v.reference" [request]="v" (close)="viewing.set(null)" (decided)="viewerDecided($event)" />
  }`,
})
export class RequestListComponent {
  @Input() requests: ApprovalRequest[] = [];
  @Input() mode: 'mine' | 'approve' | 'view' = 'view';
  @Input() showEmployee = false;
  @Input() empty = 'Nothing here yet.';
  /** a request was approved / rejected / cancelled - the parent reloads */
  @Output() changed = new EventEmitter<ApprovalRequest>();

  session = inject(SessionService);
  private api = inject(ApiService);
  open = signal<string | null>(null);
  busy = signal(false);
  error = signal('');
  comment = '';
  /** the request open in the <approval-viewer> dialog */
  viewing = signal<ApprovalRequest | null>(null);

  toggle(r: ApprovalRequest) {
    this.open.set(this.open() === r.reference ? null : r.reference);
    this.error.set('');
    this.comment = '';
  }

  fields(r: ApprovalRequest) {
    const rank = (k: string) => { const i = FIELD_ORDER.indexOf(k); return i < 0 ? 999 : i; };
    return Object.entries(r.data).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false)
      .sort(([a], [b]) => rank(a) - rank(b))
      .map(([key, v]) => ({ key, label: fieldLabel(key), value: formatField(key, v) }));
  }

  /** the viewer approved / rejected / cancelled it: refresh the lists and the badge */
  viewerDecided(r: ApprovalRequest) {
    this.changed.emit(r);
    this.session.refreshPending();
  }

  async decide(r: ApprovalRequest, action: Decision) {
    if (action === 'reject' && !this.comment.trim()) { this.error.set('Please add a comment explaining why you reject it.'); return; }
    if (action === 'cancel' && !confirm(`Cancel ${r.reference}?`)) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const u = this.session.user();
      const updated = await this.api.decide(r.reference, action, { id: u.id, name: u.name }, this.comment.trim());
      this.comment = '';
      this.changed.emit(updated);
      this.session.refreshPending();
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
