import { Badge, Card, Group, Stack, Text, Title } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { dateKey, formatEventTime } from '../../lib/calendar'
import { EVENT_KIND_LABEL } from '../../lib/enums'
import { KIND_COLOR, type CalendarEventRow } from '../../lib/scheduleEvents'
import { upcomingDateLabel } from '../../lib/upcoming'

export type UpcomingEvent = CalendarEventRow & {
  linkedCase: { id: string; company: string; title: string } | null
}

/**
 * The coming week's events. An interview is as time-critical as a due date, and it used to be visible
 * only on the calendar tab. The title opens that day on the calendar; the line below opens the case,
 * which is what one reads right before an interview.
 */
export function UpcomingEvents({ items, today }: { items: UpcomingEvent[]; today: string }) {
  if (items.length === 0) return null
  return (
    <Stack gap="xs">
      <Title order={2}>これからの予定</Title>
      {items.map((e) => {
        const day = dateKey(e.startsAt)
        return (
          <Card key={e.id} withBorder padding="sm">
            <Stack gap={2}>
              <Group gap="xs">
                <Text size="sm" fw={700}>
                  {upcomingDateLabel(e.startsAt, today)} {formatEventTime(e)}
                </Text>
                <Badge color={KIND_COLOR[e.kind]} variant="light" size="sm">
                  {EVENT_KIND_LABEL[e.kind]}
                </Badge>
              </Group>
              <Link
                to="/calendar"
                search={{ m: day.slice(0, 7), d: day, v: 'day' }}
                className="row-link"
              >
                <Text span fw={600} lineClamp={2}>
                  {e.title}
                </Text>
              </Link>
              {e.linkedCase ? (
                <Link to="/cases/$id" params={{ id: e.linkedCase.id }} className="row-link">
                  <Text span size="xs" c="dimmed" lineClamp={1}>
                    {e.linkedCase.company}・{e.linkedCase.title}
                  </Text>
                </Link>
              ) : null}
            </Stack>
          </Card>
        )
      })}
    </Stack>
  )
}
