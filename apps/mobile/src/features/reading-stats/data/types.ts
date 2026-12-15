export type DayPages = { date: string; pages: number };

export type Period = 'week' | 'month' | 'year' | 'all';

export type WeekDayState = 'met' | 'today' | 'missed' | 'future';

export type WeekDay = {
  date: string;
  weekday: number; // 0 = Sunday … 6 = Saturday
  pages: number;
  state: WeekDayState;
  isToday: boolean; // today's letter is bold even after the goal is met
  fraction: number; // pages / target, capped at 1
};

export type PeriodBucket = {
  key: string; // YYYY-MM-DD for day buckets, YYYY-MM for month buckets
  kind: 'day' | 'month';
  pages: number;
  isCurrent: boolean;
};

export type PeriodSummary = {
  period: Period;
  start: string;
  end: string;
  pages: number;
  daysRead: number;
  averagePerReadDay: number;
  buckets: PeriodBucket[];
  previousPages: number | null;
  changePercent: number | null;
};
