import { Routes } from '@angular/router';
import { ApprovalsComponent } from './core/approvals.component';
import { ApplyLeaveComponent } from './pages/apply-leave.component';
import { DepartmentComponent } from './pages/department.component';
import { LeaveInfoComponent } from './pages/leave-info.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'apply' },
  { path: 'apply', component: ApplyLeaveComponent, title: 'Apply leave · AMS' },
  { path: 'leave', component: LeaveInfoComponent, title: 'Leave info · AMS' },
  { path: 'department', component: DepartmentComponent, title: 'Department · AMS' },
  { path: 'approvals', component: ApprovalsComponent, title: 'Approvals · AMS' },
  { path: '**', redirectTo: 'apply' },
];
