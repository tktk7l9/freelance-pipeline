import { describe, expect, it } from 'vitest'

import type { CalendarEventRow } from './scheduleEvents'
import { notYetOver, upcomingDateLabel, upcomingRange } from './upcoming'

const event = (o: Partial<CalendarEventRow>): CalendarEventRow => ({
  id: 'e1',
  title: 'テスト商談',
  kind: 'meeting',
  startsAt: '2030-11-10T10:00:00+09:00',
  endsAt: '2030-11-10T11:00:00+09:00',
  allDay: false,
  ...o,
})

describe('upcomingRange', () => {
  it('covers today and the week after it, across a month end', () => {
    expect(upcomingRange('2030-11-28')).toEqual({ from: '2030-11-28', to: '2030-12-05' })
  })
})

describe('notYetOver', () => {
  const now = '2030-11-10T10:30:00+09:00'

  it('keeps an event that is still running and drops one that has ended', () => {
    const running = event({ id: 'running' })
    const over = event({
      id: 'over',
      startsAt: '2030-11-10T09:00:00+09:00',
      endsAt: '2030-11-10T10:30:00+09:00',
    })
    expect(notYetOver([over, running], now).map((e) => e.id)).toEqual(['running'])
  })

  it('counts an event without an end as 60 minutes', () => {
    const noEnd = event({ endsAt: null, startsAt: '2030-11-10T09:31:00+09:00' })
    expect(notYetOver([noEnd], now)).toHaveLength(1)
    expect(notYetOver([noEnd], '2030-11-10T10:31:00+09:00')).toHaveLength(0)
  })

  it('keeps an all-day event until the day is over', () => {
    const allDay = event({ allDay: true, startsAt: '2030-11-10', endsAt: null })
    expect(notYetOver([allDay], '2030-11-10T23:59:59+09:00')).toHaveLength(1)
    expect(notYetOver([allDay], '2030-11-11T00:00:00+09:00')).toHaveLength(0)
  })
})

describe('upcomingDateLabel', () => {
  it('names today and tomorrow in words, and later days by date only', () => {
    expect(upcomingDateLabel('2030-11-30T10:00:00+09:00', '2030-11-30')).toBe(
      '今日 2030/11/30（土）',
    )
    expect(upcomingDateLabel('2030-12-01', '2030-11-30')).toBe('明日 2030/12/01（日）')
    expect(upcomingDateLabel('2030-12-02', '2030-11-30')).toBe('2030/12/02（月）')
  })
})
