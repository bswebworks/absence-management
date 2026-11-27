import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, ApprovalRequest, errorText } from '../core/api.service';
import { pretty, today } from '../core/dates';
import { MyRequestsComponent } from '../core/my-requests.component';
import { SessionService } from '../core/session.service';
import { HOLIDAYS, balances } from './policy';

@Component({
  selector: 'app-leave-info',
  standalone: true,
  imports: [MyRequestsComponent, RouterLink],
  template: `
  <div class="d-flex flex-wrap align-items-end gap-2 mb-3">
    <div class="me-auto">
      <h1 class="mb-1">Leave info</h1>
      <p class="text-muted mb-0">{{ session.user().name }} · balance for {{ year }}</p>
    </div>
    <a routerLink="/apply" class="btn btn-primary">Apply leave</a>
  </div>
  @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }

  <div class="row g-3 mb-4">
    @for (b of bal(); track b.type.code) {
      <div class="col-sm-6 col-xl-3">
        <div class="card h-100"><div class="card-body">
          <h2 class="h6">{{ b.type.name }}</h2>
          <p class="mb-2"><span class="stat">{{ b.left === null ? '∞' : b.left }}</span> <span class="text-muted">days left</span></p>
          @if (b.type.perYear) {
            <div class="progress mb-2" role="progressbar" [attr.aria-label]="b.type.name + ' used'" [attr.aria-valuenow]="b.used" aria-valuemin="0" [attr.aria-valuemax]="b.type.perYear">
              <div class="progress-bar" [style.width.%]="100 * b.used / b.type.perYear"></div>
              <div class="progress-bar bg-warning" [style.width.%]="100 * b.pending / b.type.perYear"></div>
            </div>
          }
          <small class="text-muted">{{ b.used }} used · {{ b.pending }} pending{{ b.type.perYear ? ' · ' + b.type.perYear + ' a year' : '' }}</small>
        </div></div>
      </div>
    }
  </div>

  <div class="row g-4">
    <div class="col-xl-9">
      <app-my-requests type="leave" heading="My leave requests" (changed)="load()" />
    </div>
    <div class="col-xl-3">
      <div class="card mb-4">
        <div class="card-header"><h2 class="h6 mb-0">Next approved leave</h2></div>
        <div class="card-body">
          @if (next(); as n) { <strong>{{ pretty(n.data['from']) }}</strong><br><small class="text-muted">{{ n.title }}</small> }
          @else { <span class="text-muted">None planned.</span> }
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="h6 mb-0">Public holidays</h2></div>
        <ul class="list-group list-group-flush">
          @for (h of holidays; track h.date) {
            <li class="list-group-item d-flex justify-content-between" [class.text-muted]="h.date < todayStr">
              <span>{{ h.name }}</span><small>{{ pretty(h.date) }}</small>
            </li>
          }
        </ul>
      </div>
    </div>
  </div>`,
})
export class LeaveInfoComponent {
  session = inject(SessionService);
  private api = inject(ApiService);
  year = new Date().getFullYear();
  pretty = pretty;
  todayStr = today();
  holidays = HOLIDAYS.filter(h => h.date.startsWith(String(this.year)) || h.date.startsWith(String(this.year + 1)));
  mine = signal<ApprovalRequest[]>([]);
  bal = computed(() => balances(this.mine(), this.year));
  next = computed(() => this.mine().filter(r => r.status === 'approved' && r.data['to'] >= this.todayStr)
    .sort((a, b) => a.data['from'].localeCompare(b.data['from']))[0] ?? null);
  error = signal('');

  constructor() {
    effect(() => { this.session.userId(); untracked(() => this.load()); }, { allowSignalWrites: true });
  }

  async load() {
    this.error.set('');
    try { this.mine.set(await this.api.list({ employee: this.session.userId(), type: 'leave' })); }
    catch (e) { this.error.set(errorText(e)); this.mine.set([]); }
  }
}
