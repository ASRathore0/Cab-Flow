import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { AppSettings, ReviewItem, RouteItem, Vehicle } from '../types';

export interface FleetVehicle extends Vehicle {
  schedules_min_fare_per_seat?: number | string | null;
}

interface StopOption {
  stop_name: string;
  city: string;
  landmark?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

interface MetaContextValue {
  routes: RouteItem[];
  stops: StopOption[];
  vehicles: FleetVehicle[];
  reviews: ReviewItem[];
  settings: AppSettings;
  loading: boolean;
  refreshMeta: () => Promise<void>;
}

const MetaContext = createContext<MetaContextValue | undefined>(undefined);

export function MetaProvider({ children }: { children: React.ReactNode }) {
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [stops, setStops] = useState<StopOption[]>([]);
  const [vehicles, setVehicles] = useState<FleetVehicle[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    company_name: 'Sunny Taxi Services',
    support_phone: '9006066877',
    support_whatsapp: '919006066877',
    allow_guest_booking: true,
    allow_cash_payment: true,
    seat_hold_minutes: 5,
  });
  const [loading, setLoading] = useState(true);

  const refreshMeta = async () => {
    try {
      const res = await api.get('/meta');
      setRoutes(res.data.routes || []);
      setStops(res.data.stops || []);
      setVehicles(res.data.vehicles || []);
      setReviews(res.data.reviews || []);
      if (res.data.settings) {
        setSettings((prev) => ({ ...prev, ...res.data.settings }));
      }
    } catch {
      // keep safe defaults
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMeta();
  }, []);

  return (
    <MetaContext.Provider value={{ routes, stops, vehicles, reviews, settings, loading, refreshMeta }}>
      {children}
    </MetaContext.Provider>
  );
}

export function useMeta() {
  const ctx = useContext(MetaContext);
  if (!ctx) throw new Error('useMeta must be used inside MetaProvider');
  return ctx;
}
