import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listAllTimeline } from '../../lib/api/timeline'
import { listResearchGoals } from '../../lib/api/researchGoals'
import {
  TIMELINE_ENTRY_TYPES,
  TIMELINE_LANES,
  TIMELINE_OUTCOMES,
  formatTimelineDate,
  groupByPhase,
  isUnbound,
  openQuestions,
  provenanceRefs,
  type TimelineEntry,
} from '../../lib/schemas/timeline'
import { DecisionTreeBootstrap } from './DecisionTreeBootstrap'
import { DecisionTreeView } from './DecisionTreeView'
import { TimelineEntryEditor } from './TimelineEntryEditor'
import { AttachToGoalButton } from '../research/AttachToGoalButton'
import { AppFrame } from '../../components/ui/AppFrame'
import { StatusPill } from '../../components/ui/StatusPill'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/ui/Skeleton'
import { useAppStore } from '../../lib/store/appStore'
import { buildDecisionCopilotPrompt } from './decisionCopilotPrompt'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select'
import type { StatusTone } from '../../components/ui/statusTone'
import { useI18n } from '../../lib/i18n'

/** Base UI's Select cannot hold an empty-string value, so 'all' and the unphased bucket
 *  get explicit sentinels rather than being smuggled through ''. */
const ALL = '__all__'
const NO_PHASE = '__nophase__'

/**
 * What the closed filter shows.
 *
 * `Select.Value` renders the raw *value* unless it is handed a function - it does not go
 * looking for the matching item's label. Without this the four filters displayed
 * `__all__` to the user, which is the sentinel leaking through the exact seam it was
 * introduced to hide.
 */
function filterLabel(value: string, fallback: string, labels: Record<string, string>): string {
  if (!value || value === ALL) return fallback
  if (value === NO_PHASE) return labels[NO_PHASE] ?? fallback
  return labels[value] ?? value
}

/** Three readings of one record, not three records. `tree` answers "why did the project
 *  end up here", `timeline` answers "what happened recently", and `open` answers "what
 *  are we standing on" - the last of which NEXT_PLAN currently re-writes by hand. */
const VIEWS = ['tree', 'timeline', 'open'] as const
type View = (typeof VIEWS)[number]

interface ProjectTimelineProps {
  projectId: string
  /** Whether the project has a design prompt. The bootstrap needs one to draft from. */
  hasPrompt?: boolean
}

/** Outcome maps onto the shared StatusPill vocabulary rather than raw colours, so the
 *  timeline stays consistent with how status is shown everywhere else in the app (and
 *  so the design-system audit stays green). A refuted result is the most valuable row on
 *  the page - it must not look identical to an open one. */
function outcomeTone(outcome: string): StatusTone {
  switch (outcome) {
    case 'supported':
      return 'green'
    case 'refuted':
      return 'red'
    case 'inconclusive':
      return 'amber'
    default:
      return 'neutral'
  }
}

/** Left rule uses semantic border tokens only. `border-accent` marks the entries a
 *  reader should stop at (settled either way); open items stay quiet. */
function outcomeRule(outcome: string): string {
  return outcome === 'unspecified' ? 'border-l-border-soft' : 'border-l-accent'
}

function EntryCard({
  entry,
  projectId,
  onEdit,
  selected = false,
}: {
  entry: TimelineEntry
  projectId: string
  /** Absent in read-only contexts; the card then renders exactly as it used to. */
  onEdit?: (entry: TimelineEntry) => void
  selected?: boolean
}) {
  const { t, format } = useI18n()
  const [open, setOpen] = useState(selected)
  const card = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (selected) {
      card.current?.scrollIntoView({ block: 'start' })
      card.current?.focus({ preventScroll: true })
    }
  }, [selected])
  const setCopilotDraft = useAppStore((state) => state.setCopilotDraft)
  const setCopilotOpen = useAppStore((state) => state.setCopilotOpen)
  const tl = t.timeline
  const refs = provenanceRefs(entry)
  const typeLabel = tl.type[entry.entry_type as keyof typeof tl.type] ?? entry.entry_type
  const outcomeLabel = tl.outcome[entry.outcome as keyof typeof tl.outcome] ?? entry.outcome

  return (
    <li ref={card} tabIndex={selected ? -1 : undefined} aria-current={selected ? 'true' : undefined} className={`relative min-w-0 [overflow-wrap:anywhere] border-l-4 ${outcomeRule(entry.outcome)} bg-bg-app pl-4 pr-3 py-3 rounded-r-md ${selected ? 'ring-2 ring-primary' : ''}`}>
      <div className="flex flex-wrap items-baseline gap-2">
        <time className="font-mono text-xs text-text-secondary" dateTime={entry.occurred_at}>
          {formatTimelineDate(entry.occurred_at, true)}
        </time>
        {entry.decision_ref ? (
          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
            {entry.decision_ref}
          </span>
        ) : null}
        <span className="rounded-full border border-border-soft px-2 py-0.5 text-[10px] uppercase tracking-wide text-text-secondary">
          {typeLabel}
        </span>
        <StatusPill label={outcomeLabel} tone={outcomeTone(entry.outcome)} />
        {entry.lane !== 'unspecified' ? (
          <span className="rounded border border-border-soft px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-text-secondary">
            {entry.lane === 'both' ? `${tl.laneDry}+${tl.laneWet}` : entry.lane === 'wet' ? tl.laneWet : tl.laneDry}
          </span>
        ) : null}
        {/* Same rule as the tree view: a decision resting on nothing resolvable is
            marked rather than rendered as if it were settled. */}
        {isUnbound(entry) ? (
          <span className="rounded bg-warning-bg px-1.5 py-0.5 text-[10px] text-warning" title={tl.unboundHelp}>
            {tl.unbound}
          </span>
        ) : null}
      </div>

      <h3 className="mt-1 font-semibold text-text-primary">{entry.title}</h3>
      {entry.summary ? <p className="mt-1 text-sm text-text-secondary">{entry.summary}</p> : null}

      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-text-muted">
        {entry.supersedes_id ? <span title={entry.supersedes_id}>↩ {tl.supersedes}</span> : null}
        {entry.caused_by_id ? <span title={entry.caused_by_id}>⤷ {tl.causedBy}</span> : null}
        {entry.tags.map((tag) => (
          <span key={tag} className="rounded bg-surface-2 px-1.5 py-0.5">
            #{tag}
          </span>
        ))}
      </div>

      {entry.body ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 px-0 text-xs"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          {open ? tl.hideDetail : tl.showDetail}
        </Button>
      ) : null}

      {open ? (
        <div className="mt-2 whitespace-pre-wrap rounded-md border border-border-soft bg-surface-2 p-3 text-xs text-text-secondary">
          {entry.body}
        </div>
      ) : null}

      {/* A decision is the row a reader most often wants explained, and this is the
          "let the Bot explain it" entry point. It deliberately does not select the entry
          as a Copilot entity: `copilot/research_context.py` flattens findings, references,
          datasets, structures and literature evidence and knows nothing about timeline
          entries, so passing this row's id would filter to nothing and ground the answer
          in no evidence at all. The decision's own recorded text goes into the question
          instead, which is content that exists. */}
      {entry.entry_type === 'decision' ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 h-auto min-h-11 max-w-full whitespace-normal px-0 text-left text-xs"
          onClick={() => {
            setCopilotDraft(
              buildDecisionCopilotPrompt(entry, {
                intro: format(tl.copilotPromptIntro, { decision: entry.decision_ref || entry.title }),
                evidenceRule: tl.copilotPromptEvidence,
                output: tl.copilotPromptOutput,
                evidenceLabel: tl.evidence,
                outcomeHeading: tl.outcomeHeading,
                outcomeLabel: outcomeLabel,
              }),
            )
            setCopilotOpen(true)
          }}
        >
          {tl.askCopilot}
        </Button>
      ) : null}

      {onEdit ? (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <Button type="button" variant="ghost" size="sm" className="px-0 text-xs" onClick={() => onEdit(entry)}>
            {tl.editorEdit}
          </Button>
          {/* The same control the candidate, protein and job rows carry. A decision that
              cannot be hung on the question it answers is why every entry in this
              project reads as "not attached to any goal". */}
          <AttachToGoalButton projectId={projectId} resourceType="timeline_entry" resourceId={entry.id} />
        </div>
      ) : null}

      {refs.length || entry.code_refs.length ? (
        <div className="mt-2 grid gap-2 text-[11px] md:grid-cols-2">
          {refs.length ? (
            <div>
              <p className="text-text-muted">{tl.evidence}</p>
              <ul className="mt-1 space-y-0.5">
                {refs.map((ref) => (
                  <li key={`${ref.kind}:${ref.value}`} className="font-mono text-text-secondary">
                    <span className="text-text-muted">{ref.kind}</span> {ref.value}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {entry.code_refs.length ? (
            <div>
              <p className="text-text-muted">{tl.code}</p>
              <ul className="mt-1 space-y-0.5">
                {entry.code_refs.map((ref) => (
                  <li key={ref.path} className="text-text-secondary">
                    <span className="font-mono">{ref.path}</span>
                    {ref.role ? <span className="text-text-muted"> — {ref.role}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

export function ProjectTimeline(props: ProjectTimelineProps) {
  const [search] = useSearchParams()
  // A project change or a newly opened record starts a fresh inspection context.
  // Old filters and editor drafts must not hide or write into that context.
  return <ProjectTimelineContent key={`${props.projectId}:${search.get('timeline_entry') ?? ''}`} {...props} />
}

function ProjectTimelineContent({ projectId, hasPrompt = false }: ProjectTimelineProps) {
  const { t, format, language } = useI18n()
  const tl = t.timeline
  const [search, setSearch] = useSearchParams()
  const requestedView = search.get('timeline_view')
  const selectedEntryId = search.get('timeline_entry')
  const view: View = selectedEntryId ? 'timeline' : VIEWS.includes(requestedView as View) ? requestedView as View : 'tree'
  const setView = (value: View) => {
    const next = new URLSearchParams(search)
    next.set('timeline_view', value)
    next.delete('timeline_entry')
    setSearch(next)
  }
  const [phase, setPhase] = useState('')
  const [entryType, setEntryType] = useState('')
  const [outcome, setOutcome] = useState('')
  const [lane, setLane] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersId = useId()
  const activeFilterCount = [phase, entryType, outcome, lane].filter(Boolean).length
  // `null` means the editor is closed; `{}` opens it for a new entry, and an entry
  // opens it for that row. One editor at a time, so two half-written records cannot
  // both claim the same decision number.
  const [editing, setEditing] = useState<{ entry?: TimelineEntry } | null>(null)

  const query = useQuery({
    queryKey: ['project-timeline', projectId],
    queryFn: () => listAllTimeline(projectId),
    staleTime: 60_000,
  })

  // The goal tree is the vertical structure the decisions hang off. Fetched only for
  // the tree view; the other two read the timeline alone.
  const goalsQuery = useQuery({
    queryKey: ['research-goals', projectId],
    queryFn: () => listResearchGoals(projectId),
    staleTime: 60_000,
    enabled: view === 'tree',
  })

  const entries = useMemo(() => query.data?.filter((entry) => entry.project_id === projectId) ?? [], [projectId, query.data])
  const goals = useMemo(() => goalsQuery.data?.filter((goal) => goal.project_id === projectId) ?? [], [projectId, goalsQuery.data])
  const missingLinkedRecord = selectedEntryId && !entries.some((entry) => entry.id === selectedEntryId)
    ? <p role="status" className="mb-3 text-sm text-text-secondary">{language === 'zh' ? '此项目中未找到所链接的记录。你仍可浏览项目记录或新建记录。' : 'The linked record was not found in this project. You can still browse or create project records.'}</p>
    : null
  const phases = useMemo(
    () => Array.from(new Set(entries.map((entry) => entry.phase))),
    [entries],
  )

  // Filtering client-side because the whole timeline is already loaded; going back to
  // the server for each filter change would be slower and no more correct.
  const visible = useMemo(
    () =>
      entries.filter(
        (entry) =>
          (!phase || entry.phase === phase || (phase === NO_PHASE && !entry.phase)) &&
          (!entryType || entry.entry_type === entryType) &&
          (!outcome || entry.outcome === outcome) &&
          // `both` is deliberately included by a dry *or* a wet filter: a decision that
          // spans the two halves is relevant to whoever is looking at either.
          (!lane || entry.lane === lane || (entry.lane === 'both' && lane !== 'unspecified')),
      ),
    [entries, phase, entryType, outcome, lane],
  )

  const grouped = useMemo(() => groupByPhase(visible), [visible])
  const open = useMemo(() => {
    const visibleIds = new Set(visible.map((entry) => entry.id))
    return openQuestions(entries).filter((entry) => visibleIds.has(entry.id))
  }, [entries, visible])

  if (query.isLoading) {
    // Skeletons rather than the word "loading", which is what every other page in the
    // app shows and what the browser matrix asserts on. A bare string here also made the
    // timeline the one page whose loading state could not be told from a short record.
    return (
      <AppFrame panelClassName="p-4">
        <span className="sr-only">{tl.loading}</span>
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      </AppFrame>
    )
  }
  if (query.isError) {
    // A retry control, not just a sentence. Without it this state contained no focusable
    // element at all: a keyboard user landed on a dead page, and the only way out was the
    // browser's own reload. The focus audit in the browser matrix is what surfaced it.
    return (
      <AppFrame panelClassName="p-4">
        <p className="text-sm text-text-secondary">{tl.loadFailed}</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
        >
          {tl.retry}
        </Button>
      </AppFrame>
    )
  }
  if (!entries.length) {
    // The emptiest the record ever is, and therefore the one moment the bootstrap is
    // worth offering. Once there is any history, this stops being a first step and the
    // tree view takes over.
    return (
      <div className="grid gap-3">
        <AppFrame panelClassName="p-4">
          {missingLinkedRecord}
          <p className="text-sm text-text-secondary">{tl.empty}</p>
          {editing ? (
            <TimelineEntryEditor projectId={projectId} onClose={() => setEditing(null)} />
          ) : (
            <Button type="button" size="sm" className="mt-3" onClick={() => setEditing({})}>
              {tl.editorNew}
            </Button>
          )}
        </AppFrame>
        <DecisionTreeBootstrap projectId={projectId} hasPrompt={hasPrompt} />
      </div>
    )
  }

  return (
    <AppFrame panelClassName="p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">{tl.title}</h2>
          <p className="text-sm text-text-secondary">{tl.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-muted">
            {format(tl.entryCount, { count: String(visible.length) })}
          </span>
          <Button type="button" size="sm" onClick={() => setEditing({})}>
            {tl.editorNew}
          </Button>
        </div>
      </div>

      {editing ? (
        <TimelineEntryEditor
          key={editing.entry?.id ?? 'new'}
          projectId={projectId}
          entry={editing.entry}
          entries={entries}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {missingLinkedRecord}

      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div className="flex flex-wrap gap-1" role="tablist" aria-label={tl.title}>
        {VIEWS.map((value) => (
          <Button
            key={value}
            type="button"
            role="tab"
            aria-selected={view === value}
            variant={view === value ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setView(value)}
          >
            {value === 'tree' ? tl.viewTree : value === 'timeline' ? tl.viewTimeline : tl.viewOpen}
          </Button>
        ))}
      </div>
      {view === 'tree' ? (
        <Button type="button" variant={activeFilterCount ? 'secondary' : 'ghost'} size="sm"
          aria-expanded={filtersOpen} aria-controls={filtersId} onClick={() => setFiltersOpen((value) => !value)}>
          {activeFilterCount ? format(tl.treeFiltersActive, { count: activeFilterCount }) : tl.treeFilters}
        </Button>
      ) : null}
      </div>

      <div id={filtersId} hidden={view === 'tree' && !filtersOpen}>
      <div className="mb-4 flex flex-wrap gap-2">
        <Select value={lane || ALL} onValueChange={(value) => setLane(value === ALL ? '' : (value ?? ''))}>
          <SelectTrigger aria-label={tl.allLanes} className="min-w-36">
            <SelectValue placeholder={tl.allLanes}>
              {(value) => filterLabel(String(value ?? ''), tl.allLanes, tl.lane)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{tl.allLanes}</SelectItem>
            {TIMELINE_LANES.map((value) => (
              <SelectItem key={value} value={value}>
                {tl.lane[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={phase || ALL} onValueChange={(value) => setPhase(value === ALL ? '' : (value ?? ''))}>
          <SelectTrigger aria-label={tl.allPhases} className="min-w-36">
            <SelectValue placeholder={tl.allPhases}>
              {(value) => filterLabel(String(value ?? ''), tl.allPhases, { [NO_PHASE]: tl.noPhase })}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{tl.allPhases}</SelectItem>
            {phases.map((value) => (
              <SelectItem key={value || '_'} value={value || NO_PHASE}>
                {value || tl.noPhase}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={entryType || ALL} onValueChange={(value) => setEntryType(value === ALL ? '' : (value ?? ''))}>
          <SelectTrigger aria-label={tl.allTypes} className="min-w-36">
            <SelectValue placeholder={tl.allTypes}>
              {(value) => filterLabel(String(value ?? ''), tl.allTypes, tl.type)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{tl.allTypes}</SelectItem>
            {TIMELINE_ENTRY_TYPES.map((value) => (
              <SelectItem key={value} value={value}>
                {tl.type[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={outcome || ALL} onValueChange={(value) => setOutcome(value === ALL ? '' : (value ?? ''))}>
          <SelectTrigger aria-label={tl.allOutcomes} className="min-w-36">
            <SelectValue placeholder={tl.allOutcomes}>
              {(value) => filterLabel(String(value ?? ''), tl.allOutcomes, tl.outcome)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{tl.allOutcomes}</SelectItem>
            {TIMELINE_OUTCOMES.map((value) => (
              <SelectItem key={value} value={value}>
                {tl.outcome[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      </div>

      {!visible.length ? (
        <div className="space-y-2">
          <p role="status" className="text-sm text-text-secondary">{language === 'zh' ? '没有符合当前筛选条件的记录。' : 'No records match the current filters.'}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => {
            setPhase('')
            setEntryType('')
            setOutcome('')
            setLane('')
          }}>{language === 'zh' ? '清除筛选' : 'Clear filters'}</Button>
        </div>
      ) : view === 'tree' ? (
        goalsQuery.isLoading ? (
          <p className="text-sm text-text-secondary">{tl.loading}</p>
        ) : (
          // A failed goal fetch degrades to an empty goal list rather than blanking the
          // page: every decision then shows under "not attached to any goal", which is
          // the truth about what is known right now.
          <DecisionTreeView
            goals={goals}
            entries={visible}
            allEntries={entries}
            actions={{ projectId, onEdit: (value) => setEditing({ entry: value }) }}
          />
        )
      ) : view === 'open' ? (
        <div className="space-y-3">
          <p className="text-sm text-text-secondary">{tl.openQuestionsHelp}</p>
          {open.length ? (
            <ol className="space-y-2">
              {open.map((entry) => (
                <EntryCard
                  key={`${entry.id}:${entry.id === selectedEntryId}`}
                  entry={entry}
                  projectId={projectId}
                  selected={entry.id === selectedEntryId}
                  onEdit={(value) => setEditing({ entry: value })}
                />
              ))}
            </ol>
          ) : (
            <p className="text-sm text-text-secondary">{tl.openQuestionsEmpty}</p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <section key={group.phase || '_'}>
              <h3 className="mb-2 text-xs uppercase tracking-wide text-accent">
                {group.phase || tl.noPhase}
              </h3>
              <ol className="space-y-2">
                {group.entries.map((entry) => (
                  <EntryCard
                    key={`${entry.id}:${entry.id === selectedEntryId}`}
                    entry={entry}
                    projectId={projectId}
                    selected={entry.id === selectedEntryId}
                    onEdit={(value) => setEditing({ entry: value })}
                  />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </AppFrame>
  )
}
