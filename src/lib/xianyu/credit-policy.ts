export const XIANYU_FREE_DAILY_SEARCH_LIMIT = 2;

export function canReserveXianyuCredit(used: number, limit: number): boolean {
  return Number.isInteger(used) && Number.isInteger(limit) && used >= 0 && limit > 0 && used < limit;
}

export function getXianyuMonthlyPeriodKey(startedAt: Date): string {
  return `paid:${startedAt.toISOString()}`;
}

/** Mantém o dia do mês e limita-o ao último dia do mês seguinte. */
export function addOneCalendarMonth(startedAt: Date): Date {
  const end = new Date(startedAt);
  const day = end.getDate();
  end.setDate(1);
  end.setMonth(end.getMonth() + 1);
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  end.setDate(Math.min(day, lastDay));
  return end;
}
