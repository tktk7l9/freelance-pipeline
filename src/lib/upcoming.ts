import { addDays, dateKey, formatDateWithWeekday } from './calendar'
import { toScheduleEvents, type CalendarEventRow } from './scheduleEvents'

/** How far ahead home looks: today and the 7 days after it */
export const UPCOMING_DAYS = 7

/** The date range to read for home's upcoming events */
export function upcomingRange(today: string): { from: string; to: string } {
  return { from: today, to: addDays(today, UPCOMING_DAYS) }
}

/**
 * Drops the events that are already over, keeping the input order. The end of an event is decided the
 * way the calendar does it (60 minutes when no end is set, the whole day for an all-day event), so an
 * event disappears here at the moment it turns gray there.
 */
export function notYetOver<T extends CalendarEventRow>(events: readonly T[], nowIso: string): T[] {
  const past = new Map(toScheduleEvents(events, nowIso).map((e) => [e.id, e.payload?.past]))
  return events.filter((e) => !past.get(e.id))
}

/** '今日 2026/09/20（日）' / '明日 …', or only the date for later days */
export function upcomingDateLabel(startsAt: string, today: string): string {
  const key = dateKey(startsAt)
  const date = formatDateWithWeekday(key)
  if (key === today) return `今日 ${date}`
  if (key === addDays(today, 1)) return `明日 ${date}`
  return date
}
