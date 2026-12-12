import { Disclosure } from '../../components/ui/Disclosure'
import { createContext, useContext, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { StatusPill } from '../../components/ui/StatusPill'
import { AttachToGoalButton } from '../research/AttachToGoalButton'
import { Button } from '../../components/ui/Button'
import { useAppStore } from '../../lib/store/appStore'
import { buildDecisionCopilotPrompt } from './decisionCopilotPrompt'
import type { StatusTone } from '../../components/ui/statusTone'
import { useI18n } from '../../lib/i18n'
import type { ResearchGoal } from '../../lib/api/researchGoals'
import {
  evidenceLanes,
  formatTimelineDate,
  isUnbound,
  provenanceRefs,
  type TimelineEntry,
} from '../../lib/schemas/timeline'
import {
  buildDecisionTree,
  flattenGoalNodes,
  subtreeDecisionCount,
  type DecisionNode,
  type GoalNode,
} from './decisionTree'

/** What a card may do besides being read.
 *
 *  Passed through context rather than down every `GoalBranch`: the tree is recursive, so
 *  prop-drilling two values would touch every level for the benefit of the leaves. Absent
 *  means read-only, which is how the browser harness and the research panel render it. */
interface TreeActions {
  projectId: string
  onEdit: (entry: TimelineEntry) => void
}

const TreeActionsContext = createContext<TreeActions | null>(null)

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

function LaneMarks({ entry }: { entry: TimelineEntry }) {
  const { t } = useI18n()
  const tl = t.timeline
  const claimed = entry.lane
  const actual = evidenceLanes(entry)
  if (claimed === 'unspecified') return null

  const marks = claimed === 'both' ? (['dry', 'wet'] as const) : ([claimed] as const)
  return (
    <span className="inline-flex items-center gap-1">
      {marks.map((mark) => (
        <span
          key={mark}
          className="rounded border border-border-soft px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-text-secondary"
        >
          {mark === 'dry' ? tl.laneDry : tl.laneWet}
        </span>
      ))}
      {/* The lane is a claim; the provenance is what is actually there. Saying so beats
          quietly rendering a wet decision whose only evidence is a scheduler id. */}
      {(claimed === 'wet' || claimed === 'both') && !actual.wet ? (
        <span className="text-[10px] text-warning" title={tl.laneEvidenceMismatchHelp}>
          {tl.laneEvidenceMismatch}
        </span>
      ) : null}
    </span>
  )
}

/** Whose call this was, shown only when the record actually says.
 *
 *  `unspecified` renders nothing. A badge reading "not stated" on the majority of a
 *  seeded project's rows would be noise on every card, and worse, it would make the rows
 *  that *do* carry an attribution harder to pick out - which is the only reason to show
 *  this at all. The value that matters visually is `agent`: a judgement nothing human
 *  reviewed is the one a reader should be able to find without filtering. */
function DecidedByMark({ entry }: { entry: TimelineEntry }) {
  const { t } = useI18n()
  const copy = t.timeline.decidedBy
  if (entry.decided_by === 'unspecified') return null
  const label = copy[entry.decided_by as keyof typeof copy] ?? entry.decided_by
  const tone =
    entry.decided_by === 'agent'
      ? 'bg-warning-bg text-warning'
      : entry.decided_by === 'agent_proposed_human_confirmed'
        ? 'bg-surface-2 text-text-secondary'
        : 'bg-surface-2 text-text-muted'
  return (
    <span className={`rounded px-1.5 py-0.5 text-[11px] ${tone}`} title={copy.help}>
      {label}
    </span>
  )
}

function RecordLink({ entry, label }: { entry: TimelineEntry; label?: string }) {
  const actions = useContext(TreeActionsContext)
  if (actions?.projectId !== entry.project_id) return <span>{label ?? entry.title}</span>
  const query = new URLSearchParams({
    project: actions.projectId, tab: 'timeline', timeline_view: 'timeline', timeline_entry: entry.id,
  })
  return <Link to={`/research?${query}`} className="font-medium text-accent underline underline-offset-2">{label ?? entry.title}</Link>
}

function DecisionCard({ node, priority = false, nextDecision }: {
  node: DecisionNode
  priority?: boolean
  nextDecision?: string
}) {
  const setCopilotDraft = useAppStore((state) => state.setCopilotDraft)
  const setCopilotOpen = useAppStore((state) => state.setCopilotOpen)
  const actions = useContext(TreeActionsContext)
  const { t, format, language } = useI18n()
  const tl = t.timeline
  const [open, setOpen] = useState(false)
  const entry = node.entry
  const refs = provenanceRefs(entry)
  const unbound = isUnbound(entry)
  const platformRefs = new Set(refs
    .filter((ref) => ref.kind !== 'external_refs')
    .map((ref) => `${ref.kind}:${ref.value}`)).size
  const linkedEvidence = priority ? platformRefs : refs.length
  const cardActions = (<>
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-auto px-0 py-0 text-[11px]"
      onClick={() => {
        setCopilotDraft(
          buildDecisionCopilotPrompt(entry, {
            intro: format(tl.copilotPromptIntro, { decision: entry.decision_ref || entry.title }),
            evidenceRule: tl.copilotPromptEvidence,
            output: tl.copilotPromptOutput,
            evidenceLabel: tl.evidence,
            outcomeHeading: tl.outcomeHeading,
            outcomeLabel: tl.outcome[entry.outcome as keyof typeof tl.outcome] ?? entry.outcome,
          }),
        )
        setCopilotOpen(true)
      }}
    >
      {tl.askCopilot}
    </Button>
    {actions ? (
      <>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-auto px-0 py-0 text-[11px]"
          onClick={() => actions.onEdit(entry)}
        >
          {tl.editorEdit}
        </Button>
        <AttachToGoalButton
          projectId={actions.projectId}
          resourceType="timeline_entry"
          resourceId={entry.id}
        />
      </>
    ) : null}
  </>)

  return (
    <li
      className={priority
        ? 'min-w-0 rounded-md border border-border-soft border-l-4 border-l-warning bg-bg-app p-4'
        : `min-w-0 rounded-md border-l-4 bg-bg-app py-2 pl-3 pr-2 ${entry.outcome === 'refuted' ? 'border-l-danger' : 'border-l-border-soft'}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className={`min-w-0 break-words font-semibold text-text-primary [overflow-wrap:anywhere] ${priority ? 'text-base' : 'text-sm'}`}>
          {entry.title}
        </p>
        {priority ? <StatusPill label={tl.treePending} tone="amber" /> : (
          <StatusPill
            label={entry.entry_type === 'decision' ? tl.outcome[entry.outcome] : tl.type[entry.entry_type]}
            tone={outcomeTone(entry.outcome)}
          />
        )}
      </div>
      {entry.summary ? <p className={`mt-1 break-words text-text-secondary [overflow-wrap:anywhere] ${priority ? 'text-sm' : 'text-xs'}`}>{entry.summary}</p> : null}
      {priority && (nextDecision || node.cause) ? (
        <dl className="mt-3 grid gap-2 border-t border-border-soft pt-3 text-xs sm:grid-cols-2">
          {nextDecision ? <div className="min-w-0"><dt className="text-text-secondary">{tl.treeNextDecision}</dt><dd className="mt-1 break-words text-text-primary [overflow-wrap:anywhere]">{nextDecision}</dd></div> : null}
          {node.cause ? <div className="min-w-0"><dt className="text-text-secondary">{tl.treeTrigger}</dt><dd className="mt-1 break-words [overflow-wrap:anywhere]"><RecordLink entry={node.cause} /></dd></div> : null}
        </dl>
      ) : null}

      {!priority ? <div className="mt-2 flex flex-wrap items-baseline gap-2">
        {entry.decision_ref ? (
          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-text-primary">
            {entry.decision_ref}
          </span>
        ) : null}
        <LaneMarks entry={entry} />
        <DecidedByMark entry={entry} />
        <time className="font-mono text-[11px] text-text-muted" dateTime={entry.occurred_at}>
          {formatTimelineDate(entry.occurred_at)}
        </time>
      </div> : null}

      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
        {priority && !linkedEvidence ? (
          <span className="rounded bg-warning-bg px-1.5 py-0.5 text-warning">
            {refs.length ? tl.treeExternalOnly : tl.unbound}
          </span>
        ) : unbound ? (
          <span className="rounded bg-warning-bg px-1.5 py-0.5 text-warning" title={tl.unboundHelp}>
            {tl.unbound}
          </span>
        ) : linkedEvidence > 0 ? (
          <span className="text-text-muted">{format(priority ? tl.treeLinkedSources : tl.evidenceCount, { count: String(linkedEvidence) })}</span>
        ) : null}
        {priority && (entry.lane === 'wet' || entry.lane === 'both') && !evidenceLanes(entry).wet ? (
          <span className="rounded bg-warning-bg px-1.5 py-0.5 text-warning" title={tl.laneEvidenceMismatchHelp}>{tl.laneEvidenceMismatch}</span>
        ) : null}
        {!priority && node.superseded.length ? (
          <span className="text-text-muted">
            {format(tl.supersedesCount, { count: String(node.superseded.length) })}
          </span>
        ) : null}
        {priority || node.cause || entry.alternatives.length || node.superseded.length || entry.body || refs.length ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto px-0 py-0 text-[11px]"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
          >
            {open ? tl.hideDetail : tl.showDetail}
          </Button>
        ) : null}
        {!priority ? cardActions : null}
      </div>

      {open ? (
        <div className="mt-2 space-y-2">
          {priority ? <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
            {entry.decision_ref ? <span className="font-mono">{entry.decision_ref}</span> : null}
            <time dateTime={entry.occurred_at}>{formatTimelineDate(entry.occurred_at)}</time>
            <DecidedByMark entry={entry} />
            {actions ? <RecordLink entry={entry} label={tl.treeOpenRecord} /> : null}
          </div> : null}
          {!priority && node.cause ? <p className="text-xs text-text-secondary">{tl.treeTrigger} · <RecordLink entry={node.cause} /></p> : null}
          {entry.alternatives.length ? (
            <div className="rounded-md border border-border-soft bg-surface-2 p-2">
              <p className="text-[11px] uppercase tracking-wide text-text-muted">{tl.alternatives}</p>
              <ul className="mt-1 space-y-1">
                {entry.alternatives.map((alternative) => (
                  <li key={alternative.option} className="text-xs">
                    <span className="text-text-primary line-through decoration-text-muted">
                      {alternative.option}
                    </span>
                    <span className="text-text-secondary"> — {alternative.rejected_because}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {node.superseded.length ? (
            <ul className="space-y-1">
              {node.superseded.map((older) => (
                <li key={older.id} className="text-xs text-text-muted">
                  <RecordLink entry={older} label={older.decision_ref ? `${older.decision_ref} · ${older.title}` : older.title} />
                </li>
              ))}
            </ul>
          ) : null}
          {entry.body ? (
            <div className="whitespace-pre-wrap rounded-md border border-border-soft bg-surface-2 p-2 text-xs text-text-secondary">
              {entry.body}
            </div>
          ) : null}
          {refs.length ? <Disclosure className="rounded-md border border-border-soft px-2" title={language === 'zh' ? '证据与来源' : 'Evidence and sources'}>
            <ul className="space-y-1 break-all text-xs">{refs.map((ref, index) => {
              const name = tl.provenanceKey[ref.kind as keyof typeof tl.provenanceKey] ?? ref.kind
              return <li key={index}><span className="font-medium">{name}</span> · {ref.value}</li>
            })}</ul>
          </Disclosure> : null}
          {priority ? <div className="flex flex-wrap items-center gap-2 text-xs">{cardActions}</div> : null}
        </div>
      ) : null}
    </li>
  )
}

function branchNeedsReview(node: GoalNode, priorities: ReadonlySet<string>): boolean {
  return flattenGoalNodes([node]).some((branch) => branch.decisions.some(({ entry }) => priorities.has(entry.id)))
}

function GoalBranch({ node, priorities, compact, openByDefault = false }: {
  node: GoalNode
  priorities: ReadonlySet<string>
  compact: boolean
  openByDefault?: boolean
}) {
  const { t, format } = useI18n()
  const tl = t.timeline
  const count = subtreeDecisionCount(node)
  const hasPriority = branchNeedsReview(node, priorities)
  const records = node.decisions.filter(({ entry }) => !priorities.has(entry.id))
  const decisions = records.filter(({ entry }) => entry.entry_type === 'decision')
  const supporting = records.filter(({ entry }) => entry.entry_type !== 'decision')
  const supportingList = supporting.length ? (
    <ul className="space-y-1.5">
      {supporting.map((record) => <DecisionCard key={record.entry.id} node={record} />)}
    </ul>
  ) : null
  return (
    <li className="min-w-0 border-s border-border-soft ps-2 sm:ps-3">
      <Disclosure defaultOpen={!compact || hasPriority || openByDefault} className="rounded-md bg-surface-2 px-3 text-text-primary" title={
      <span className="inline-flex min-w-0 flex-wrap items-baseline gap-2">
        <span className="min-w-0 pe-1 text-sm font-semibold [overflow-wrap:anywhere]">{node.goal.title}</span>
        {hasPriority ? <StatusPill tone="amber">{tl.treePending}</StatusPill> : null}
        {node.goal.status !== 'open' ? <StatusPill tone={node.goal.status === 'answered' ? 'green' : 'neutral'}>
          {t.research.goals.status[node.goal.status as 'answered' | 'abandoned'] ?? node.goal.status}
        </StatusPill>
        : null}
        {count ? <span className="text-[11px] text-text-muted">
          {format(tl.entryCount, { count: String(count) })}
        </span> : null}
      </span>
      }>
      {node.goal.detail ? <p className="my-2 break-words text-xs text-text-secondary [overflow-wrap:anywhere]">{node.goal.detail}</p> : null}
      {decisions.length ? (
        <ul className="mt-1.5 space-y-1.5">
          {decisions.map((decision) => (
            <DecisionCard key={decision.entry.id} node={decision} />
          ))}
        </ul>
      ) : null}
      {compact && supporting.length > 3
        ? <Disclosure className="mt-2 rounded border border-border-soft px-2" title={format(tl.treeSupportingRecords, { count: String(supporting.length) })}>{supportingList}</Disclosure>
        : supportingList}
      {node.children.length ? (
        <ul className="mt-2 space-y-3">
          {node.children.map((child) => (
            <GoalBranch key={child.goal.id} node={child} priorities={priorities} compact={compact} />
          ))}
        </ul>
      ) : null}
      </Disclosure>
    </li>
  )
}

interface DecisionTreeViewProps {
  goals: ResearchGoal[]
  entries: TimelineEntry[]
  allEntries?: TimelineEntry[]
  /** Omit to render the tree read-only. */
  actions?: TreeActions
}

export function DecisionTreeView({ goals, entries, allEntries = entries, actions }: DecisionTreeViewProps) {
  const { t, format } = useI18n()
  const tl = t.timeline
  const tree = useMemo(() => buildDecisionTree(goals, entries, allEntries), [goals, entries, allEntries])

  if (!tree.roots.length && !tree.unattached.length && !tree.priority.length) {
    return <p className="text-sm text-text-secondary">{tl.treeEmpty}</p>
  }

  const priorities = new Set(tree.priority.map(({ entry }) => entry.id))
  const compact = priorities.size > 0 || tree.roots.length > 3 || entries.length > 8
  const roots = tree.roots
    .map((node) => ({ node, hasReview: branchNeedsReview(node, priorities) }))
    .sort((a, b) => Number(b.hasReview) - Number(a.hasReview))
  const loose = tree.unattached.filter(({ entry }) => !priorities.has(entry.id))
  const nextDecisions = new Map<string, Set<string>>()
  for (const { goal, decisions } of flattenGoalNodes(tree.roots)) {
    const next = goal.status === 'open' ? goal.decision_contract?.next_decision?.trim() : ''
    if (!next) continue
    for (const { entry } of decisions) {
      if (!priorities.has(entry.id)) continue
      const options = nextDecisions.get(entry.id) ?? new Set<string>()
      options.add(next)
      nextDecisions.set(entry.id, options)
    }
  }
  const priorityCard = (node: DecisionNode) => {
    const options = nextDecisions.get(node.entry.id)
    return <DecisionCard key={node.entry.id} node={node} priority nextDecision={options?.size === 1 ? [...options][0] : undefined} />
  }
  const looseList = <ul className="space-y-1.5">{loose.map((node) => <DecisionCard key={node.entry.id} node={node} />)}</ul>

  return (
    <TreeActionsContext.Provider value={actions ?? null}>
    <div className="space-y-5">
      {tree.priority.length ? (
        <section aria-label={tl.treePriority} className="space-y-2">
          <h3 className="text-sm font-semibold text-text-primary">{tl.treePriority}</h3>
          <ul className="space-y-2">{tree.priority.slice(0, 3).map(priorityCard)}</ul>
          {tree.priority.length > 3 ? (
            <Disclosure className="rounded border border-border-soft px-3" title={format(tl.treeMorePending, { count: String(tree.priority.length - 3) })}>
              <ul className="space-y-2">{tree.priority.slice(3).map(priorityCard)}</ul>
            </Disclosure>
          ) : null}
        </section>
      ) : null}
      {roots.length ? (
        <section aria-label={tl.treeBranches} className="space-y-2">
        <h3 className="text-sm font-semibold text-text-primary">{tl.treeBranches}</h3>
        <ul className="space-y-2">
          {roots.map(({ node }, index) => (
            <GoalBranch key={node.goal.id} node={node} priorities={priorities} compact={compact} openByDefault={!priorities.size && index === 0} />
          ))}
        </ul>
        </section>
      ) : null}

      {loose.length ? (
        <section>
          {compact && loose.length > 3
            ? <Disclosure className="rounded border border-border-soft px-3" title={`${tl.unattached} · ${format(tl.entryCount, { count: String(loose.length) })}`}>{looseList}</Disclosure>
            : <><h3 className="mb-1 text-xs text-text-muted">{tl.unattached}</h3><p className="mb-2 text-xs text-text-secondary">{tl.unattachedHelp}</p>{looseList}</>}
        </section>
      ) : null}
    </div>
    </TreeActionsContext.Provider>
  )
}
