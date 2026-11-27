import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { APP_CODE } from '../app.meta';
import { ApiService, PersonRef } from './api.service';
import { CONFIG } from './config';
import { PEOPLE, Person, isManager, personById } from './people';

/**
 * Local state: who the app is "acting as" (no login in this proof of concept).
 * Switch person in the header to raise requests as an employee or approve them as their manager.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private api = inject(ApiService);
  private storeKey = APP_CODE + '.actingAs';

  readonly userId = signal<string>(this.restore());
  readonly user = computed<Person>(() => personById(this.userId()) ?? PEOPLE[0]);
  readonly manager = computed<Person | null>(() => personById(this.user().managerId));
  readonly isManager = computed(() => isManager(this.userId()));
  /** requests waiting for my approval - the badge on "Approvals" */
  readonly pending = signal(0);

  constructor() {
    effect(() => { this.userId(); untracked(() => this.refreshPending()); }, { allowSignalWrites: true });
  }

  actAs(id: string) {
    if (!personById(id)) return;
    this.userId.set(id);
    try { localStorage.setItem(this.storeKey, id); } catch { /* private mode: just not remembered */ }
  }

  async refreshPending() {
    if (!this.isManager() || CONFIG.error) { this.pending.set(0); return; }
    try { this.pending.set((await this.api.list({ manager: this.userId(), status: 'pending' })).length); }
    catch { this.pending.set(0); }
  }

  /** the employee block the API stores with a request */
  employeeRef(): PersonRef {
    const u = this.user();
    return { id: u.id, name: u.name, email: u.email, department: u.department };
  }

  managerRef(): PersonRef | null {
    const m = this.manager();
    return m ? { id: m.id, name: m.name, email: m.email, department: m.department } : null;
  }

  private restore(): string {
    try {
      const id = localStorage.getItem(this.storeKey);
      if (id && personById(id)) return id;
    } catch { /* ignore */ }
    return 'E101';
  }
}
