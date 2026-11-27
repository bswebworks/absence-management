import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, ApprovalRequest, errorText } from '../core/api.service';
import { addDays, pretty, today } from '../core/dates';
import { PEOPLE, Person, initials, personById } from '../core/people';
import { SessionService } from '../core/session.service';
import { StatusBadgeComponent } from '../core/status-badge.component';
import { DEPARTMENTS, LEAVE_TYPES } from './policy';

@Component({
  selector: 'app-department',
  standalone: true,
  imports: [FormsModule, StatusBadgeComponent],
  template: `
  <div class="d-flex flex-wrap align-items-end gap-3 mb-3">
    <div class="me-auto">
      <h1 class="mb-1">{{ dept().name }}</h1>
      <p class="text-muted mb-0">{{ dept().about }}</p>
    </div>
    <div>
      <label class="form-label mb-1" for="dept">Department</label>
      <select id="dept" class="form-select" [ngModel]="deptName()" (ngModelChange)="deptName.set($event)">
        @for (d of departments; track d.name) { <option [value]="d.name">{{ d.name }}{{ d.name === session.user().department ? ' (mine)' : '' }}</option> }
      </select>
    </div>
  </div>
  @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }

  <div class="row g-4">
    <div class="col-lg-4">
      <div class="card mb-4">
        <div class="card-header"><h2 class="h6 mb-0">About</h2></div>
        <div class="card-body">
          <dl class="row mb-0 small">
            <dt class="col-5">Head</dt><dd class="col-7">{{ head()?.name }}<br><span class="text-muted">{{ head()?.title }}</span></dd>
            <dt class="col-5">Location</dt><dd class="col-7">{{ dept().location }}</dd>
            <dt class="col-5">Email</dt><dd class="col-7">{{ dept().email }}</dd>
            <dt class="col-5">Extension</dt><dd class="col-7">{{ dept().extension }}</dd>
            <dt class="col-5">People</dt><dd class="col-7">{{ members().length }}</dd>
            <dt class="col-5">Leave rule</dt><dd class="col-7">{{ dept().rule }}</dd>
          </dl>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="h6 mb-0">Today</h2></div>
        <div class="card-body d-flex gap-4">
          <div><span class="stat">{{ members().length - awayToday().length }}</span><br><small class="text-muted">in office</small></div>
          <div><span class="stat">{{ awayToday().length }}</span><br><small class="text-muted">on leave</small></div>
        </div>
      </div>
    </div>

    <div class="col-lg-8">
      <div class="card mb-4">
        <div class="card-header"><h2 class="h6 mb-0">People</h2></div>
        <div class="table-responsive">
          <table class="table align-middle mb-0">
            <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Reports to</th><th scope="col">Today</th></tr></thead>
            <tbody>
            @for (p of members(); track p.id) {
              <tr>
                <td><span class="d-inline-flex gap-2 align-items-center"><span class="avatar sm">{{ initials(p.name) }}</span>{{ p.name }}</span></td>
                <td>{{ p.title }}</td>
                <td>{{ managerName(p) }}</td>
                <td>@if (isAway(p)) { <span class="badge text-bg-info">On leave</span> } @else { <span class="text-muted">In office</span> }</td>
              </tr>
            }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h2 class="h6 mb-0">Leave in the next 60 days</h2></div>
        <div class="card-body">
          @if (!upcoming().length) { <p class="text-muted mb-0">Nobody in {{ dept().name }} has leave planned.</p> }
          @else {
          <div class="table-responsive">
            <table class="table table-sm mb-0">
              <thead><tr><th scope="col">Who</th><th scope="col">Type</th><th scope="col">From</th><th scope="col">To</th><th scope="col">Days</th><th scope="col">Status</th></tr></thead>
              <tbody>
              @for (r of upcoming(); track r.reference) {
                <tr>
                  <td>{{ r.employee.name }}</td><td>{{ typeName(r.data['leave_type']) }}</td>
                  <td>{{ pretty(r.data['from']) }}</td><td>{{ pretty(r.data['to']) }}</td><td>{{ r.data['days'] }}</td>
                  <td><app-status [status]="r.status" [label]="r.status_label" /></td>
                </tr>
              }
              </tbody>
            </table>
          </div>
          }
        </div>
      </div>
    </div>
  </div>`,
})
export class DepartmentComponent {
  session = inject(SessionService);
  private api = inject(ApiService);
  departments = DEPARTMENTS;
  initials = initials;
  pretty = pretty;
  todayStr = today();

  deptName = signal(this.session.user().department);
  dept = computed(() => DEPARTMENTS.find(d => d.name === this.deptName()) ?? DEPARTMENTS[0]);
  head = computed(() => personById(this.dept().headId));
  members = computed(() => PEOPLE.filter(p => p.department === this.dept().name));
  leaves = signal<ApprovalRequest[]>([]);   // approved + pending leave of everybody
  awayToday = computed(() => this.members().filter(p => this.isAway(p)));
  upcoming = computed(() => {
    const end = addDays(this.todayStr, 60);
    return this.leaves().filter(r => r.employee.department === this.dept().name && r.data['to'] >= this.todayStr && r.data['from'] <= end)
      .sort((a, b) => a.data['from'].localeCompare(b.data['from']));
  });
  error = signal('');

  constructor() {
    effect(() => {
      const u = this.session.user();
      untracked(() => { this.deptName.set(u.department); this.load(); });
    }, { allowSignalWrites: true });
  }

  async load() {
    this.error.set('');
    try { this.leaves.set(await this.api.list({ type: 'leave', status: 'approved,pending' })); }
    catch (e) { this.error.set(errorText(e)); }
  }

  isAway(p: Person) {
    return this.leaves().some(r => r.status === 'approved' && r.employee.id === p.id && r.data['from'] <= this.todayStr && r.data['to'] >= this.todayStr);
  }
  managerName(p: Person) { return personById(p.managerId)?.name ?? '-'; }
  typeName(code: string) { return LEAVE_TYPES.find(t => t.code === code)?.name ?? code; }
}
