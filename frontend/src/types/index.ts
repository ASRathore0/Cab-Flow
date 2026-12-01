export type UserRole = 'admin' | 'dispatcher' | 'driver' | 'customer';

export interface User {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  role_display?: string;
  status: 'active' | 'blocked';
  customer?: Customer | null;
  driver?: Driver | null;
}

export interface Customer {
  id: number;
  user_id?: number;
  full_name: string;
  phone: string;
  email?: string | null;
  emergency_contact?: string | null;
  default_pickup_stop?: string | null;
  referral_code?: string | null;
  is_blocked: boolean;
}

export interface SavedPassenger {
  id: number;
  customer_id: number;
  name: string;
  age?: number | null;
  gender?: 'male' | 'female' | 'other' | null;
  phone?: string | null;
}

export interface RouteStop {
  id: number;
  route_id: number;
  stop_name: string;
  city: string;
  stop_order: number;
  arrival_offset_minutes: number;
  fare_from_origin: number;
  fare_to_destination: number;
  latitude?: number | null;
  longitude?: number | null;
  landmark?: string | null;
  is_pickup: boolean;
  is_drop: boolean;
}

export interface RouteItem {
  id: number;
  name: string;
  slug: string;
  origin_city: string;
  destination_city: string;
  distance_km: number;
  estimated_duration_minutes: number;
  base_fare: number;
  description?: string | null;
  is_active: boolean;
  stops: RouteStop[];
  schedules_count?: number;
}

export interface VehicleSeat {
  id: number;
  seat_code: string;
  seat_label: string;
  row_index: number;
  col_index: number;
  seat_type: 'driver' | 'window' | 'middle' | 'aisle';
  is_bookable: boolean;
  extra_fare: number;
  status?: 'available' | 'locked' | 'booked' | 'blocked';
  locked_until?: string | null;
  locked_by_token?: string | null;
}

export interface Vehicle {
  id: number;
  registration_number: string;
  model: string;
  vehicle_type: string;
  seat_capacity: number;
  has_ac: boolean;
  seat_layout_config?: { rows: number; cols: number; description?: string };
  photo_url?: string | null;
  amenities?: string[] | null;
  status: 'active' | 'maintenance' | 'inactive';
  seats?: VehicleSeat[];
}

export interface Driver {
  id: number;
  user_id?: number;
  full_name: string;
  phone: string;
  license_number?: string;
  license_expiry?: string | null;
  assigned_vehicle_id?: number | null;
  assigned_vehicle?: Vehicle | null;
  status: 'active' | 'on_leave' | 'inactive';
  rating: number;
}

export interface TripItem {
  id: number;
  departure_date: string;
  departure_time: string;
  arrival_time?: string | null;
  fare_per_seat: number;
  seat_capacity: number;
  available_seats: number;
  status: 'scheduled' | 'boarding' | 'started' | 'completed' | 'cancelled';
  booking_closed?: boolean;
  matched_pickup?: RouteStop | null;
  matched_drop?: RouteStop | null;
  route: RouteItem;
  vehicle: Vehicle;
  driver?: Driver | null;
  seats?: VehicleSeat[];
  hold_minutes?: number;
  allow_cash_payment?: boolean;
  allow_guest_booking?: boolean;
}

export interface BookingPassenger {
  id?: number;
  seat_code: string;
  full_name: string;
  age?: number | null;
  gender?: 'male' | 'female' | 'other' | null;
  phone?: string | null;
  boarding_status?: 'pending' | 'boarded' | 'no_show';
}

export interface Booking {
  id: number;
  pnr: string;
  schedule_id: number;
  pickup_stop_id: number;
  drop_stop_id: number;
  pickup_name: string;
  drop_name: string;
  contact_name: string;
  contact_phone: string;
  contact_email?: string | null;
  passenger_count: number;
  fare_per_seat: number;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  promo_code?: string | null;
  payment_method: 'razorpay' | 'cash';
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded' | 'partially_refunded';
  booking_status: 'pending' | 'confirmed' | 'boarded' | 'completed' | 'cancelled' | 'no_show';
  special_instructions?: string | null;
  qr_token: string;
  confirmed_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  schedule?: {
    id: number;
    departure_date: string;
    departure_time: string;
    arrival_time?: string | null;
    status: string;
    route?: RouteItem;
    vehicle?: Vehicle;
    driver?: Driver | null;
    trip_updates?: Array<{ id: number; status: string; message: string; issue_type?: string; created_at: string }>;
  };
  passengers?: BookingPassenger[];
  seats?: Array<{ id: number; seat_code: string; fare: number }>;
  latest_payment?: {
    id: number;
    gateway: string;
    razorpay_order_id?: string | null;
    razorpay_payment_id?: string | null;
    amount: number;
    status: string;
    paid_at?: string | null;
  } | null;
  cancellation?: {
    id: number;
    reason: string;
    cancellation_fee: number;
    refund_amount: number;
    status: string;
    refund?: {
      id: number;
      amount: number;
      status: string;
      gateway_refund_id?: string | null;
    } | null;
  } | null;
}

export interface ReviewItem {
  id: number;
  passenger_name: string;
  city?: string | null;
  rating: number;
  comment: string;
  route?: { id: number; name: string } | null;
}

export interface AppSettings {
  company_name?: string;
  support_phone?: string;
  support_whatsapp?: string;
  support_email?: string;
  office_address?: string;
  allow_guest_booking?: boolean;
  allow_cash_payment?: boolean;
  seat_hold_minutes?: number;
  free_cancellation_hours?: number;
  cancellation_fee_percent?: number;
  late_cancellation_fee_percent?: number;
}
