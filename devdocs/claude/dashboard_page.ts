'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { OccupancyWidget } from '@/components/dashboard/OccupancyWidget';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { DeviceStatusGrid } from '@/components/devices/DeviceStatusGrid';
import { useWebSocket } from '@/hooks/useWebSocket';
import { Users, Activity, Zap, Clock } from 'lucide-react';

interface DashboardStats {
  currentOccupancy: number;
  todayVisits: number;
  activeDevices: number;
  avgSessionTime: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    currentOccupancy: 0,
    todayVisits: 0,
    activeDevices: 0,
    avgSessionTime: 0,
  });

  const [loading, setLoading] = useState(true);

  // WebSocket connection for real-time updates
  const { lastMessage } = useWebSocket('/api/ws');

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  useEffect(() => {
    if (lastMessage) {
      handleWebSocketMessage(lastMessage);
    }
  }, [lastMessage]);

  const fetchDashboardStats = async () => {
    try {
      const response = await fetch('/api/analytics/dashboard-stats');
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleWebSocketMessage = (message: any) => {
    if (message.type === 'occupancy_update') {
      setStats(prev => ({
        ...prev,
        currentOccupancy: message.data.count,
      }));
    }
    // Handle other real-time updates
  };

  const statsCards = [
    {
      title: 'Current Occupancy',
      value: stats.currentOccupancy,
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      title: "Today's Visits",
      value: stats.todayVisits,
      icon: Activity,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      title: 'Active Devices',
      value: stats.activeDevices,
      icon: Zap,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50',
    },
    {
      title: 'Avg Session Time',
      value: `${stats.avgSessionTime} min`,
      icon: Clock,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">Real-time lab monitoring and control</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      {stat.title}
                    </p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">
                      {stat.value}
                    </p>
                  </div>
                  <div className={`p-3 rounded-full ${stat.bgColor}`}>
                    <Icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Occupancy & Devices */}
        <div className="lg:col-span-2 space-y-6">
          <OccupancyWidget />
          <DeviceStatusGrid />
        </div>

        {/* Right Column - Recent Activity */}
        <div>
          <RecentActivity />
        </div>
      </div>
    </div>
  );
}