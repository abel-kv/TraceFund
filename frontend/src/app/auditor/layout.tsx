/*
 * Route: /auditor/* (layout for every auditor page)
 * Wraps all auditor screens in the shared DashboardLayout shell with the
 * "auditor" role, which renders the sidebar navigation, header, and
 * role-specific menu links. No backend API calls — presentational only.
 */
import { DashboardLayout } from '@/components/layout/DashboardLayout';

// Main layout for the auditor section; children are the individual auditor pages.
export default function AuditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DashboardLayout role="auditor">{children}</DashboardLayout>;
}
