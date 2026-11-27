import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, ApprovalRequest, errorText } from '../core/api.service';
import { nextWorkingDay, overlaps, pretty, today, workingDays, addDays } from '../core/dates';
import { PEOPLE } from '../core/people';
import { SessionService } from '../core/session.service';
import { HOLIDAYS, HOLIDAY_DATES, LEAVE_TYPES, balances } from './policy';

interface LeaveForm { leave_type: string; from: string; to: string; half_day: boolean; reason: string; contact: string; handover: string }

@Component({
  selector: 'app-apply-leave',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
  <h1 class="mb-1">Apply for leave</h1>
  <p class="text-muted">Your request goes to {{ session.manager()?.name ?? 'nobody' }} for approval.</p>

  <div class="row g-4">
    <div class="col-lg-8">
      @if (created(); as c) {
        <div class="alert alert-success" role="status">
          <strong>{{ c.reference }}</strong> sent to {{ c.manager.name }}: {{ c.title }}.
          <a routerLink="/leave" class="alert-link ms-1">See it in Leave info</a>
        </div>
      }
      @if (!session.manager()) {
        <div class="alert alert-info" role="status">{{ session.user().name }} has no approver in this demo - switch to someone else to apply for leave.</div>
      } @else {
      <form class="card" (ngSubmit)="submit()" #f="ngForm" novalidate>
        <div class="card-body">
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label is-required" for="lt">Leave type</label>
              <select id="lt" name="leave_type" class="form-select" [(ngModel)]="form.leave_type">
                @for (t of leaveTypes; track t.code) {
                  <option [value]="t.code">{{ t.name }}{{ leftOf(t.code) === null ? '' : ' (' + leftOf(t.code) + ' left)' }}</option>
                }
              </select>
              <div class="form-text">{{ typeNote() }}</div>
            </div>
            <div class="col-md-6">
              <label class="form-label" for="ho">Work handed over to</label>
              <select id="ho" name="handover" class="form-select" [(ngModel)]="form.handover">
                <option value="">- nobody -</option>
                @for (p of colleagues(); track p.id) { <option [value]="p.name">{{ p.name }} ({{ p.title }})</option> }
              </select>
            </div>
            <div class="col-md-4">
              <label class="form-label is-required" for="from">From</label>
              <input id="from" name="from" type="date" class="form-control" [(ngModel)]="form.from" (ngModelChange)="fromChanged()">
            </div>
            <div class="col-md-4">
              <label class="form-label is-required" for="to">To</label>
              <input id="to" name="to" type="date" class="form-control" [min]="form.from" [(ngModel)]="form.to">
            </div>
            <div class="col-md-4 d-flex align-items-end">
              <div class="form-check mb-2">
                <input id="half" name="half_day" type="checkbox" class="form-check-input" [(ngModel)]="form.half_day" [disabled]="form.from !== form.to">
                <label class="form-check-label" for="half">Half day</label>
              </div>
            </div>
            <div class="col-12">
              <div class="p-3 bg-light border d-flex flex-wrap gap-3 align-items-center">
                <span><span class="stat">{{ days() }}</span> working {{ days() === 1 ? 'day' : 'days' }}</span>
                <span class="text-muted small">{{ pretty(form.from) }} → {{ pretty(form.to) }} · weekends and public holidays are not counted</span>
              </div>
            </div>
            <div class="col-12">
              <label class="form-label is-required" for="reason">Reason</label>
              <textarea id="reason" name="reason" class="form-control" rows="3" maxlength="500" [(ngModel)]="form.reason" placeholder="e.g. Family function in Jaipur"></textarea>
            </div>
            <div class="col-md-6">
              <label class="form-label" for="contact">Contact while away</label>
              <input id="contact" name="contact" class="form-control" [(ngModel)]="form.contact">
            </div>
          </div>

          @if (tried() && problems().length) {
            <div class="alert alert-danger mt-3 mb-0" role="alert">
              <ul class="mb-0 ps-3 problems">@for (p of problems(); track p) { <li>{{ p }}</li> }</ul>
            </div>
          }
          @if (error()) { <div class="alert alert-danger mt-3 mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="card-footer d-flex gap-2">
          <button type="submit" class="btn btn-primary" [disabled]="busy()">Send for approval</button>
          <button type="button" class="btn btn-outline-secondary" (click)="reset()">Clear</button>
        </div>
      </form>
      }
    </div>

    <div class="col-lg-4">
      <div class="card mb-4">
        <div class="card-header"><h2 class="h6 mb-0">My balance {{ year }}</h2></div>
        <ul class="list-group list-group-flush">
          @for (b of bal(); track b.type.code) {
            <li class="list-group-item d-flex justify-content-between">
              <span>{{ b.type.name }}</span>
              <span><strong>{{ b.left === null ? '∞' : b.left }}</strong> <small class="text-muted">left @if (b.pending) {· {{ b.pending }} pending}</small></span>
            </li>
          }
        </ul>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="h6 mb-0">Coming holidays</h2></div>
        <ul class="list-group list-group-flush">
          @for (h of upcoming; track h.date) {
            <li class="list-group-item d-flex justify-content-between"><span>{{ h.name }}</span><small class="text-muted">{{ pretty(h.date) }}</small></li>
          }
        </ul>
      </div>
    </div>
  </div>`,
})
export class ApplyLeaveComponent {
  session = inject(SessionService);
  private api = inject(ApiService);
  leaveTypes = LEAVE_TYPES;
  pretty = pretty;
  year = new Date().getFullYear();
  upcoming = HOLIDAYS.filter(h => h.date >= today()).slice(0, 4);

  form: LeaveForm = this.blank();
  mine = signal<ApprovalRequest[]>([]);          // my leave requests, for balance + overlap checks
  bal = computed(() => balances(this.mine(), this.year));
  colleagues = computed(() => PEOPLE.filter(p => p.department === this.session.user().department && p.id !== this.session.userId()));
  created = signal<ApprovalRequest | null>(null);
  tried = signal(false);
  busy = signal(false);
  error = signal('');

  constructor() {
    effect(() => {
      this.session.userId();
      untracked(() => { this.form = this.blank(); this.created.set(null); this.tried.set(false); this.error.set(''); this.loadMine(); });
    }, { allowSignalWrites: true });
  }

  private blank(): LeaveForm {
    const d = nextWorkingDay(addDays(today(), 1), HOLIDAY_DATES);
    return { leave_type: 'casual', from: d, to: d, half_day: false, reason: '', contact: this.session?.user().phone ?? '', handover: '' };
  }

  async loadMine() {
    try { this.mine.set(await this.api.list({ employee: this.session.userId(), type: 'leave' })); }
    catch (e) { this.error.set(errorText(e)); }
  }

  leftOf(code: string) { return this.bal().find(b => b.type.code === code)?.left ?? null; }
  typeNote() { return LEAVE_TYPES.find(t => t.code === this.form.leave_type)?.note ?? ''; }

  days(): number {
    if (this.form.half_day && this.form.from === this.form.to) return workingDays(this.form.from, this.form.to, HOLIDAY_DATES) ? 0.5 : 0;
    return workingDays(this.form.from, this.form.to, HOLIDAY_DATES);
  }

  fromChanged() {
    if (!this.form.to || this.form.to < this.form.from) this.form.to = this.form.from;
    if (this.form.from !== this.form.to) this.form.half_day = false;
  }

  problems(): string[] {
    const f = this.form, out: string[] = [];
    if (!f.from || !f.to) out.push('Choose the first and last day.');
    else {
      if (f.to < f.from) out.push('"To" is before "From".');
      if (f.from < today() && f.leave_type !== 'sick') out.push('Only sick leave can start in the past.');
      if (this.days() === 0) out.push('Those days are all weekends or public holidays.');
      const left = this.leftOf(f.leave_type);
      if (left !== null && this.days() > left) out.push(`Not enough balance: ${left} left, ${this.days()} asked.`);
      const clash = this.mine().find(r => ['pending', 'approved'].includes(r.status) && overlaps(f.from, f.to, r.data['from'], r.data['to']));
      if (clash) out.push(`These dates overlap ${clash.reference} (${clash.status_label.toLowerCase()}).`);
    }
    if (f.reason.trim().length < 5) out.push('Write a short reason (at least 5 characters).');
    return out;
  }

  async submit() {
    this.tried.set(true);
    this.error.set('');
    const mgr = this.session.managerRef();
    if (this.problems().length || !mgr) return;
    this.busy.set(true);
    try {
      const f = this.form;
      const r = await this.api.create({
        request_type: 'leave', employee: this.session.employeeRef(), manager: mgr,
        data: { leave_type: f.leave_type, from: f.from, to: f.to, days: this.days(), half_day: f.half_day,
                reason: f.reason.trim(), contact: f.contact.trim(), handover: f.handover },
      });
      this.created.set(r);
      this.form = this.blank();
      this.tried.set(false);
      this.loadMine();
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }

  reset() { this.form = this.blank(); this.tried.set(false); this.error.set(''); }
}
