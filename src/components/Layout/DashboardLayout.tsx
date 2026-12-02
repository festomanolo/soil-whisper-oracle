import React, { ReactNode } from 'react';
import { Leaf } from 'lucide-react';
import { useMboleaT } from '../../i18n/mbolea';
import Navigation from './Navigation';
import useSwipeNavigation from '../../hooks/useSwipeNavigation';
import PageTransition from '../UI/PageTransition';
import { useSensorData } from '../../context/SensorDataContext';
import NotificationBar from '../UI/NotificationBar';

interface DashboardLayoutProps {
  children: ReactNode;
}

const DashboardLayout = ({ children }: DashboardLayoutProps) => {
  // Define the routes in order for swipe navigation
  const routes = ['/', '/soil-health', '/recommendations', '/mbolea', '/recent-analysis', '/settings'];
  
  // Initialize swipe navigation
  useSwipeNavigation(routes);

  const m = useMboleaT();

  // Get ESP32 connection status
  const { isConnected } = useSensorData();

  return (
    <div className="min-h-screen bg-background">
      {/* Header – a translucent material that extends up under the status bar,
          so the clock sits on the app's own colour instead of overlapping it. */}
      <header className="sticky top-0 z-50 material-bar pt-safe border-b border-[hsl(var(--bar-hairline))]">
        <div className="flex items-center justify-between gap-3 px-4 h-14">
          <div className="flex items-center min-w-0 gap-2.5">
            <div className="w-8 h-8 rounded-[10px] bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0 shadow-sm">
              <Leaf size={17} strokeWidth={2.25} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[17px] font-semibold leading-tight tracking-[-0.01em] truncate">{m.appName}</h1>
              <p className="text-[11px] text-muted-foreground leading-tight truncate">{m.tagline}</p>
            </div>
          </div>
          <div
            role="status"
            className={`flex-shrink-0 flex items-center gap-1.5 pl-2 pr-2.5 h-7 rounded-full text-xs font-medium transition-colors duration-300 ${
              isConnected
                ? 'bg-green-500/15 text-green-700 dark:text-green-300'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-500' : 'bg-muted-foreground/60'}`} />
            <span>{isConnected ? m.connected : m.notConnected}</span>
          </div>
        </div>
      </header>

      {/* Notification Bar - below header */}
      <NotificationBar />

      {/* Main content with smooth scroll */}
      <main
        className="container mx-auto pt-5 px-4 animate-fade-in-up overflow-x-clip"
        style={{ paddingBottom: 'calc(5.5rem + var(--safe-bottom))' }}
      >
        <PageTransition>
          {children}
        </PageTransition>
      </main>
      {/* Navigation */}
      <Navigation />
    </div>
  );
};

export default DashboardLayout;

