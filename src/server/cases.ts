import { createServerFn } from '@tanstack/react-start'

import { getDb } from '../db/client'
import type { Case, ContractRow } from '../db/schema'
import { parseCaseJson, toCaseRow } from '../lib/caseInput'
import { memoAt } from '../lib/caseLog'
import { effectiveRate, groupByCase, type ContractLike, type EffectiveRate } from '../lib/contract'
import { formatJst } from '../lib/jst'
import { hourlyExcl, toExcl } from '../lib/rate'
import { statusGroup, type StatusGroup } from '../lib/status'
import {
  addMemo,
  changeStatus,
  deleteCase,
  deleteLogEntry,
  findDuplicate,
  getCase,
  insertCase,
  listCases,
  listCompanySites,
  listContracts,
  listContractsByCase,
  listLog,
  revertLastStatusChange,
  setCompanySite,
  setNextAction,
  updateCase,
} from './repository'
import {
  caseSaveInput,
  importInput,
  memoInput,
  nextActionInput,
  statusChangeInput,
} from './cases.schema'
import { idInput } from './zod'

export type CaseListItem = Case & {
  /** The rate the case is judged by: contract in force, else legacy actual rate, else the case sheet */
  rate: EffectiveRate
  /** Derived from `rate` (tax excluded monthly, hourly, base hours) */
  monthlyExcl: number
  hourly: number
  hours: number
  group: StatusGroup
}

function todayJst(): string {
  return formatJst(new Date().toISOString(), { withTime: false })
}

export function decorate(c: Case, contracts: readonly ContractLike[], today: string): CaseListItem {
  const rate = effectiveRate(c, contracts, today)
  return {
    ...c,
    rate,
    monthlyExcl: toExcl(rate.monthlyIncl),
    hourly: hourlyExcl(rate.monthlyIncl, rate.hours),
    hours: rate.hours,
    group: statusGroup(c.status),
  }
}

/** Decorates every case with its own contracts (one query for all contracts, grouped in memory) */
export function decorateAll(rows: Case[], contracts: ContractRow[], today: string): CaseListItem[] {
  const byCase = groupByCase(contracts)
  return rows.map((c) => decorate(c, byCase.get(c.id) ?? [], today))
}

export const listCasesFn = createServerFn().handler(async () => {
  const db = getDb()
  const [rows, contracts, sites] = await Promise.all([
    listCases(db),
    listContracts(db),
    listCompanySites(db),
  ])
  const today = todayJst()
  return { cases: decorateAll(rows, contracts, today), sites, today }
})

export const getCaseDetail = createServerFn()
  .validator(idInput)
  .handler(async ({ data }) => {
    const db = getDb()
    const c = await getCase(db, data.id)
    if (!c) throw new Response('Not Found', { status: 404 })
    const [log, contracts, sites] = await Promise.all([
      listLog(db, data.id),
      listContractsByCase(db, data.id),
      listCompanySites(db),
    ])
    const today = todayJst()
    return {
      item: decorate(c, contracts, today),
      contracts,
      log,
      companyUrl: sites[c.company] ?? null,
      today,
    }
  })

export const saveCase = createServerFn({ method: 'POST' })
  .validator(caseSaveInput)
  .handler(async ({ data }) => {
    const db = getDb()
    const row = toCaseRow(data.values)
    // Set the company's official site from the form value (clear it if empty). It lives in the companies table, not a case column
    await setCompanySite(db, row.company, data.values.companyUrl)
    if (data.id) {
      const existing = await getCase(db, data.id)
      if (!existing) throw new Response('Not Found', { status: 404 })
      // The tax basis records how it was imported. The edit form takes tax-included values, so do not overwrite it.
      // Only StatusChanger changes the status (so a log entry is kept)
      await updateCase(db, data.id, {
        ...row,
        status: existing.status,
        sourceTaxBasis: existing.sourceTaxBasis,
      })
      return { id: data.id }
    }
    const id = await insertCase(db, row, { importNote: 'フォーム', at: new Date().toISOString() })
    return { id }
  })

export const changeCaseStatus = createServerFn({ method: 'POST' })
  .validator(statusChangeInput)
  .handler(async ({ data }) => {
    const result = await changeStatus(getDb(), data.id, data.to, new Date().toISOString())
    return result === 'ok' ? { ok: true as const } : { ok: false as const, reason: result }
  })

/** "Undo" in the notification. Reverts the latest status change */
export const undoStatusChange = createServerFn({ method: 'POST' })
  .validator(idInput)
  .handler(async ({ data }) => ({ result: await revertLastStatusChange(getDb(), data.id) }))

export const saveNextAction = createServerFn({ method: 'POST' })
  .validator(nextActionInput)
  .handler(async ({ data }) => {
    await setNextAction(getDb(), data.id, {
      nextAction: data.nextAction,
      nextActionDue: data.nextActionDue,
    })
    return { ok: true as const }
  })

export const addCaseMemo = createServerFn({ method: 'POST' })
  .validator(memoInput)
  .handler(async ({ data }) => ({
    id: await addMemo(getDb(), data.id, data.body, memoAt(data.date)),
  }))

export const deleteCaseMemo = createServerFn({ method: 'POST' })
  .validator(idInput)
  .handler(async ({ data }) => {
    await deleteLogEntry(getDb(), data.id)
    return { ok: true as const }
  })

export const deleteCaseFn = createServerFn({ method: 'POST' })
  .validator(idInput)
  .handler(async ({ data }) => {
    await deleteCase(getDb(), data.id)
    return { ok: true as const }
  })

export const importCase = createServerFn({ method: 'POST' })
  .validator(importInput)
  .handler(async ({ data }) => {
    const parsed = parseCaseJson(data.json)
    if (!parsed.ok) return { ok: false as const, issues: parsed.issues }
    const db = getDb()
    const row = toCaseRow(parsed.input)
    const dup = await findDuplicate(db, {
      sourceUrl: row.sourceUrl,
      company: row.company,
      title: row.title,
    })
    if (dup)
      return {
        ok: false as const,
        duplicate: { id: dup.id, company: dup.company, title: dup.title },
      }
    // Set it only when the JSON has companyUrl (do not erase an existing link when absent)
    if (parsed.input.companyUrl) await setCompanySite(db, row.company, parsed.input.companyUrl)
    const id = await insertCase(db, row, {
      importNote: '取込フォーム',
      at: new Date().toISOString(),
    })
    return { ok: true as const, id }
  })
