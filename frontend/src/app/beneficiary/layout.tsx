/* Beneficiary layout (route: /beneficiary/*) — wraps every beneficiary page in the shared DashboardLayout shell with role="beneficiary", rendering the beneficiary sidebar and top bar around each child page. No backend API calls; purely a presentational wrapper. */
import { DashboardLayout } from '@/components/layout/DashboardLayout';

// Root layout for all /beneficiary/* pages — applies the role-specific dashboard shell
export default function BeneficiaryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DashboardLayout role="beneficiary">{children}</DashboardLayout>;
}
