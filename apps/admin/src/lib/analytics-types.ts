export type WeeklyUserStat = {
  week_start: string;
  count: number;
};

export type DemandStat = {
  request_count: number;
  share_percent: number;
};

export type AreaDemandStat = DemandStat & {
  area_label: string;
};

export type CategoryDemandStat = DemandStat & {
  category_name: string;
};

export type RequestStatusStat = {
  status: string;
  count: number;
};

export type PlatformStatistics = {
  generated_at: string;
  summary: {
    new_users_current_week: number;
    total_users: number;
    repeat_customers: number;
    customers_with_requests: number;
    requests_last_30_days: number;
    total_requests: number;
    approved_workers: number;
    total_bookings: number;
    completed_bookings: number;
    request_to_booking_rate: number;
    booking_completion_rate: number;
    total_reviews: number;
    average_rating: number;
  };
  weekly_new_users: WeeklyUserStat[];
  demanded_areas: AreaDemandStat[];
  demanded_categories: CategoryDemandStat[];
  request_statuses: RequestStatusStat[];
};
