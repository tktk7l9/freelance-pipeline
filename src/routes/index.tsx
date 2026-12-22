import { createFileRoute } from '@tanstack/react-router'

import { EmptyState } from '../components/EmptyState'
import { PageShell } from '../components/PageShell'
import { CurrentCase } from '../components/home/CurrentCase'
import { DueList } from '../components/home/DueList'
import { Improvements } from '../components/home/Improvements'
import { PipelineStats } from '../components/home/PipelineStats'
import { RecentLog } from '../components/home/RecentLog'
import { UpcomingEvents } from '../components/home/UpcomingEvents'
import { homeData } from '../server/home'

export const Route = createFileRoute('/')({ component: Home, loader: () => homeData() })

function Home() {
  const {
    hasCases,
    current,
    upcoming,
    sites,
    improvements,
    due,
    activeCount,
    medianIncl,
    byRoute,
    recent,
    today,
  } = Route.useLoaderData()
  return (
    <PageShell title="ホーム">
      {/* The major task (find what is due, then update it) comes first; the rest follows (SHIG 20, 77) */}
      <DueList items={due} sites={sites} today={today} />
      <UpcomingEvents items={upcoming} today={today} />
      <CurrentCase items={current} sites={sites} today={today} />
      <Improvements items={improvements} />
      <PipelineStats activeCount={activeCount} medianIncl={medianIncl} byRoute={byRoute} />
      {hasCases ? (
        <RecentLog items={recent} sites={sites} />
      ) : (
        <EmptyState
          emoji="📋"
          title="まだ案件がありません"
          description="案件タブの取込から登録できます。"
        />
      )}
    </PageShell>
  )
}
