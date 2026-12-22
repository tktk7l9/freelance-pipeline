import { createServerFn } from '@tanstack/react-start'

import { getDb } from '../db/client'
import { dateKey, toJstIso } from '../lib/calendar'
import { engagementPeriod, groupByCase } from '../lib/contract'
import { withDue } from '../lib/deadlines'
import { median, statsByRoute } from '../lib/rate'
import { statusGroup } from '../lib/status'
import { notYetOver, upcomingRange } from '../lib/upcoming'
import { decorateAll } from './cases'
import {
  listCases,
  listCompanySites,
  listContracts,
  listEventsBetween,
  readImprovements,
  recentLog,
} from './repository'

export const homeData = createServerFn().handler(async () => {
  const db = getDb()
  const now = toJstIso(new Date())
  const today = dateKey(now)
  const range = upcomingRange(today)
  const [rows, contracts, recent, sites, improvements, events] = await Promise.all([
    listCases(db),
    listContracts(db),
    recentLog(db, 10),
    listCompanySites(db),
    readImprovements(db),
    listEventsBetween(db, range.from, range.to),
  ])
  const active = rows.filter((c) => statusGroup(c.status) === 'active')
  // Joined = the current case. If several, newest start date first. Carries the contract rate, not the case-sheet cap
  const current = decorateAll(
    rows
      .filter((c) => c.status === 'joined')
      .sort((a, b) => b.startDate.localeCompare(a.startDate)),
    contracts,
    today,
  )
  const contractsByCase = groupByCase(contracts)
  const caseById = new Map(rows.map((c) => [c.id, c]))
  return {
    hasCases: rows.length > 0,
    current: current.map((c) => ({
      ...c,
      period: engagementPeriod(c, contractsByCase.get(c.id) ?? []),
    })),
    upcoming: notYetOver(events, now).map((e) => {
      const linked = e.caseId ? caseById.get(e.caseId) : undefined
      return {
        id: e.id,
        title: e.title,
        kind: e.kind,
        startsAt: e.startsAt,
        endsAt: e.endsAt,
        allDay: e.allDay,
        linkedCase: linked ? { id: linked.id, company: linked.company, title: linked.title } : null,
      }
    }),
    sites,
    improvements,
    due: withDue(active).map((c) => ({
      id: c.id,
      company: c.company,
      title: c.title,
      nextAction: c.nextAction,
      nextActionDue: c.nextActionDue,
    })),
    activeCount: active.length,
    medianIncl: median(active.map((c) => c.monthlyMaxIncl)),
    byRoute: statsByRoute(active),
    recent,
    today,
  }
})
