// Shapes of the data returned by the Express API.

export type Role = "USER" | "ADMIN";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface NamedRef {
  id: number;
  name: string;
  description?: string | null;
}

export interface Category extends NamedRef {
  is_active: boolean;
  product_count: number;
  active_product_count: number;
}

export interface Ingredient extends NamedRef {
  product_count: number;
}

export interface ProductSummary {
  id: number;
  name: string;
  brand: string | null;
  price: number | null;
  is_active: boolean;
  category_id: number;
  category_name: string;
  skin_types: string;
  ingredients: string;
  user_count: number;
  avg_rating: number | null;
  has_allergy_conflict: boolean;
}

export interface ProductDetail {
  id: number;
  name: string;
  brand: string | null;
  description: string | null;
  usage_instructions: string | null;
  price: number | null;
  is_active: boolean;
  category_id: number;
  category_name: string;
  user_count: number;
  avg_rating: number | null;
  ingredients: { id: number; name: string; is_key_ingredient: boolean }[];
  skin_types: { id: number; name: string }[];
  allergy_conflicts: { ingredient_id: number; ingredient_name: string }[];
}

export interface Recommended {
  id: number;
  name: string;
  brand: string | null;
  price: number | null;
  category_name: string;
}

export interface ProfileData {
  profile: {
    id: number;
    skin_type_id: number | null;
    skin_type: string | null;
    notes: string | null;
    updated_at: string;
  } | null;
  concerns: { concern_id: number; name: string; severity: number; notes: string | null }[];
  allergies: { ingredient_id: number; name: string }[];
}

export type CabinetStatus = "CURRENT" | "FINISHED" | "PAUSED" | "DISCONTINUED";

export interface CabinetItem {
  id: number;
  product_id: number;
  product_name: string;
  brand: string | null;
  category_name: string;
  product_is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  status: CabinetStatus;
  frequency: string | null;
  personal_notes: string | null;
  rating: number | null;
  has_allergy_conflict: boolean;
}

export type RoutineType = "MORNING" | "NIGHT" | "WEEKLY" | "CUSTOM";

export interface RoutineSummary {
  id: number;
  name: string;
  routine_type: RoutineType;
  description: string | null;
  is_active: boolean;
  step_count: number;
  product_names: string[];
}

export interface RoutineStep {
  id: number;
  step_order: number;
  product_id: number;
  product_name: string;
  brand: string | null;
  category_name: string;
  product_is_active: boolean;
  frequency: string | null;
  usage_instructions: string | null;
  notes: string | null;
  has_allergy_conflict: boolean;
}

export interface Routine {
  id: number;
  name: string;
  routine_type: RoutineType;
  description: string | null;
  is_active: boolean;
  updated_at: string;
  steps: RoutineStep[];
}

export interface ProgressRecord {
  id: number;
  recorded_date: string;
  acne_severity: number | null;
  dryness_level: number | null;
  oiliness_level: number | null;
  redness_level: number | null;
  overall_condition_score: number;
  image_url: string | null;
  notes: string | null;
}

export interface ProgressSummary {
  record_count: number;
  first_date: string | null;
  last_date: string | null;
  avg_overall: number | null;
  avg_acne: number | null;
  avg_dryness: number | null;
  avg_oiliness: number | null;
  avg_redness: number | null;
}

export interface TrendPoint {
  recorded_date: string;
  overall_score: number;
  change_from_previous: number | null;
  acne_severity: number | null;
}

export type AppointmentStatus = "REQUESTED" | "CONFIRMED" | "COMPLETED" | "CANCELLED";

export interface Appointment {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  notes: string | null;
  status: AppointmentStatus;
  created_at: string;
}

export interface DashboardData {
  summary: {
    full_name: string;
    skin_type: string | null;
    has_profile: boolean;
    concern_count: number;
    allergy_count: number;
    active_product_count: number;
    active_routine_count: number;
    next_appointment_id: number | null;
    next_appointment_date: string | null;
    next_appointment_time: string | null;
    next_appointment_status: AppointmentStatus | null;
    last_progress_date: string | null;
    last_overall_score: number | null;
  };
  routines: { id: number; name: string; routine_type: RoutineType; step_count: number; product_names: string[] }[];
}

export interface AdminStats {
  totals: {
    total_users: number;
    active_users: number;
    total_products: number;
    active_products: number;
    total_categories: number;
    total_appointments: number;
    pending_appointments: number;
    active_routines: number;
    new_users_last_7_days: number;
  };
  appointmentsByStatus: { status: AppointmentStatus; count: number }[];
  productsPerCategory: { category: string; product_count: number }[];
  skinTypes: { skin_type: string; user_count: number }[];
  topProducts: {
    id: number;
    name: string;
    brand: string | null;
    category: string;
    user_count: number;
    avg_rating: number | null;
    rank_in_category: number;
  }[];
  allergens: { name: string; user_count: number }[];
  recentUsers: { id: number; full_name: string; email: string; created_at: string }[];
}

export interface AdminUser {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  routine_count: number;
  appointment_count: number;
}

export interface AuditLog {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  details: Record<string, unknown> | null;
  created_at: string;
  user_id: number | null;
  user_name: string | null;
  user_email: string | null;
}
