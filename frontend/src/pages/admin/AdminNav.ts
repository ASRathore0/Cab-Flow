import {
  BarChart3,
  CalendarClock,
  Car,
  CreditCard,
  LayoutDashboard,
  Map,
  RefreshCw,
  Settings,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react';

export const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/bookings', label: 'Bookings', icon: Ticket },
  { to: '/admin/routes', label: 'Routes & Stops', icon: Map },
  { to: '/admin/schedules', label: 'Schedules', icon: CalendarClock },
  { to: '/admin/vehicles', label: 'Vehicles', icon: Car },
  { to: '/admin/drivers', label: 'Drivers', icon: UserCheck },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/refunds', label: 'Refunds', icon: RefreshCw },
  { to: '/admin/reports', label: 'Reports & Export', icon: BarChart3 },
  { to: '/admin/settings', label: 'Pricing & Settings', icon: Settings },
];
