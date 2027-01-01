'use client';

import { useAppStore } from '@/lib/store';
import { Sidebar } from '@/components/shell/sidebar';
import { Header } from '@/components/shell/header';
import { Footer } from '@/components/shell/footer';
import DashboardView from '@/components/views/dashboard-view';
import { DevicesView } from '@/components/views/devices-view';
import { DeviceDetailView } from '@/components/views/device-detail-view';
import TelemetryView from '@/components/views/telemetry-view';
import AnalyticsView from '@/components/views/analytics-view';
import { FloorplanView } from '@/components/views/floorplan-view';
import { EnergyView } from '@/components/views/energy-view';
import { AutomationsView } from '@/components/views/automations-view';
import { ScenesView } from '@/components/views/scenes-view';
import { AlertsView } from '@/components/views/alerts-view';
import CommandConsoleView from '@/components/views/command-console-view';
import { MembersView } from '@/components/views/members-view';
import { DeveloperView } from '@/components/views/developer-view';
import { ReportsView } from '@/components/views/reports-view';
import { NotificationsView } from '@/components/views/notifications-view';
import { ActivityView } from '@/components/views/activity-view';
import { SettingsView } from '@/components/views/settings-view';
import { AboutView } from '@/components/views/about-view';
import { useRealtimeNotifications } from '@/lib/hooks';
import * as React from 'react';

function ViewRouter() {
  const view = useAppStore((s) => s.view);
  switch (view) {
    case 'dashboard':
      return <DashboardView />;
    case 'devices':
      return <DevicesView />;
    case 'device-detail':
      return <DeviceDetailView />;
    case 'telemetry':
      return <TelemetryView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'floorplan':
      return <FloorplanView />;
    case 'energy':
      return <EnergyView />;
    case 'automations':
      return <AutomationsView />;
    case 'scenes':
      return <ScenesView />;
    case 'alerts':
      return <AlertsView />;
    case 'command-console':
      return <CommandConsoleView />;
    case 'reports':
      return <ReportsView />;
    case 'developer':
      return <DeveloperView />;
    case 'members':
      return <MembersView />;
    case 'notifications':
      return <NotificationsView />;
    case 'activity':
      return <ActivityView />;
    case 'settings':
      return <SettingsView />;
    case 'about':
      return <AboutView />;
    default:
      return <DashboardView />;
  }
}

export default function AppDashboard() {
  useRealtimeNotifications();

  // Deep links: /app?demo=true&device=<id>&tab=twin opens that device tab and
  // /app?view=members opens a named view, so screens can be shared and
  // screenshotted directly.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const deviceId = params.get('device');
    if (deviceId) {
      useAppStore.getState().openDevice(deviceId, params.get('tab') ?? 'overview');
      return;
    }
    const view = params.get('view');
    const views = [
      'dashboard',
      'devices',
      'telemetry',
      'analytics',
      'floorplan',
      'energy',
      'automations',
      'scenes',
      'alerts',
      'command-console',
      'reports',
      'developer',
      'members',
      'notifications',
      'activity',
      'settings',
      'about',
    ] as const;
    if (view && (views as readonly string[]).includes(view)) {
      useAppStore.getState().setView(view as (typeof views)[number]);
    }
  }, []);

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar />
      <div className="flex min-h-screen flex-1 flex-col min-w-0">
        <Header />
        <main className="flex-1 min-w-0">
          <ViewRouter />
        </main>
        <Footer />
      </div>
    </div>
  );
}
