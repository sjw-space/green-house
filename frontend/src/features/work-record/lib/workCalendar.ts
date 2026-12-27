type PlannedWork = { plannedStartDate: string; plannedEndDate: string | null };

/** Monday-first weeks of a month (YYYY-MM); null pads the first and last week. */
export function calendarCells(month: string): Array<string | null> {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const sundayBased = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const leading = (sundayBased + 6) % 7;
  const cells: Array<string | null> = Array.from(
    { length: leading },
    () => null,
  );
  for (let day = 1; day <= lastDay; day += 1) {
    cells.push(`${month}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function includesDate(operation: PlannedWork, date: string) {
  return (
    operation.plannedStartDate <= date &&
    (operation.plannedEndDate ?? operation.plannedStartDate) >= date
  );
}

/**
 * The day the phone calendar lists: the one in the URL, else today in this month, else the
 * month's first day with work.
 */
export function calendarDay(
  requested: string | null,
  month: string,
  businessDate: string,
  operations: PlannedWork[],
) {
  const days = calendarCells(month).filter((day) => day != null);
  if (requested && days.includes(requested)) return requested;
  if (days.includes(businessDate)) return businessDate;
  return (
    days.find((day) =>
      operations.some((operation) => includesDate(operation, day)),
    ) ?? days[0]
  );
}
