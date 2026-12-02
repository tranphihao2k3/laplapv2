import { DashboardContent } from "@/components/dashboard-content";
import { AlertsPanel } from "@/components/admin/alerts-panel";
import { QuickActions } from "@/components/admin/quick-actions";

export default function Page() {
  return (
    <div className="space-y-4 px-3 py-4 sm:space-y-6 sm:px-4 sm:py-6 lg:px-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Tổng quan</h1>
        <p className="text-xs text-muted-foreground sm:text-sm">Các chỉ số cốt lõi hôm nay — các nhóm chi tiết được thu gọn bên dưới</p>
      </div>
      <AlertsPanel />
      <QuickActions />
      <DashboardContent />
    </div>
  );
}
