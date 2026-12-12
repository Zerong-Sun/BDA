import type { ResearchGoal } from '../../lib/api/researchGoals'
import type { TimelineEntry } from '../../lib/schemas/timeline'

/**
 * Joining the goal tree to the decisions hung off it.
 *
 * The vertical structure is the goal tree (`research_goals.parent_id`); the decisions
 * attach to it many-to-many through `research_goal_links` with `resource_type` of
 * `timeline_entry`. That split is deliberate and load-bearing: a judgement routinely
 * constrains more than one goal - the sweet-protein D109 used dry re-analysis to revoke
 * a *wet* expression authorisation, so it belongs under both "produce an expressible
 * candidate" and "safety" - and a single parent pointer would force one of those
 * relationships into prose, which is where the project already loses things.
 *
 * `supersedes_id` and `caused_by_id` stay horizontal for the same reason. They are edges
 * between decisions, not a second hierarchy competing with the goals.
 *
 * Pure functions, no React: the joins are the part worth testing, and the component
 * should not be where "which decisions are unattached" is decided.
 */

export interface DecisionNode {
  entry: TimelineEntry
  cause?: TimelineEntry
  /** Entries this one replaced. Shown collapsed - overturned reasoning is evidence. */
  superseded: TimelineEntry[]
}

export interface GoalNode {
  goal: ResearchGoal
  children: GoalNode[]
  decisions: DecisionNode[]
  depth: number
}

export interface DecisionTree {
  roots: GoalNode[]
  priority: DecisionNode[]
  /** Decisions attached to no goal. Not hidden: an unattached decision still binds the
   *  project, and burying it is how the tree drifts away from the record. */
  unattached: DecisionNode[]
}

const REVIEW_TAGS = new Set(['pending_review', '待审核'])

function needsReview(entry: TimelineEntry): boolean {
  return (entry.entry_type === 'decision' || entry.entry_type === 'plan')
    && entry.outcome === 'unspecified'
    && entry.tags.some((tag) => REVIEW_TAGS.has(tag.trim().toLowerCase()))
}

function decisionNode(entry: TimelineEntry, byId: Map<string, TimelineEntry>): DecisionNode {
  const related = (id: string | null) => {
    const candidate = id ? byId.get(id) : undefined
    return candidate?.project_id === entry.project_id && candidate.id !== entry.id ? candidate : undefined
  }
  const superseded: TimelineEntry[] = []
  const seen = new Set<string>()
  for (let older = related(entry.supersedes_id); older && !seen.has(older.id); older = related(older.supersedes_id)) {
    superseded.push(older)
    seen.add(older.id)
  }
  return { entry, cause: related(entry.caused_by_id), superseded }
}

function replacedEntries(entries: TimelineEntry[], byId: Map<string, TimelineEntry>) {
  const replaced = new Set<string>()
  for (const entry of entries) {
    const older = entry.supersedes_id ? byId.get(entry.supersedes_id) : undefined
    if (older && older.project_id === entry.project_id && older.id !== entry.id) replaced.add(older.id)
  }
  return replaced
}

/**
 * Build the tree. `goals` is the flat, parent-first list the API returns, each carrying
 * its own links. Filters narrow the branches, while direct relations and review status
 * still use the full project timeline.
 */
export function buildDecisionTree(goals: ResearchGoal[], entries: TimelineEntry[], allEntries = entries): DecisionTree {
  const visibleById = new Map(entries.map((entry) => [entry.id, entry]))
  const byId = new Map(allEntries.map((entry) => [entry.id, entry]))
  // An entry that some later entry replaced is shown folded into its replacement rather
  // than as a peer, so the tree reads as the current state with its history attached.
  const replaced = replacedEntries(allEntries, byId)
  const priority = [...visibleById.values()]
    .filter((entry) => needsReview(entry) && !replaced.has(entry.id))
    .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at) || a.id.localeCompare(b.id))
    .map((entry) => decisionNode(entry, byId))

  const nodes = new Map<string, GoalNode>()
  for (const goal of goals) nodes.set(goal.id, { goal, children: [], decisions: [], depth: 0 })

  const attached = new Set<string>()
  for (const goal of goals) {
    const node = nodes.get(goal.id)
    if (!node) continue
    const linked: TimelineEntry[] = []
    for (const link of goal.links ?? []) {
      if (link.resource_type !== 'timeline_entry') continue
      const entry = visibleById.get(link.resource_id)
      // A link whose target is gone reads as a dangling reference rather than an error;
      // that is the trade the link table was designed around.
      if (!entry || entry.project_id !== goal.project_id) continue
      attached.add(entry.id)
      if (replaced.has(entry.id)) continue
      linked.push(entry)
    }
    linked.sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
    node.decisions = linked.map((entry) => decisionNode(entry, byId))
  }

  const roots: GoalNode[] = []
  for (const goal of goals) {
    const node = nodes.get(goal.id)
    if (!node) continue
    const parent = goal.parent_id ? nodes.get(goal.parent_id) : undefined
    if (parent?.goal.project_id === goal.project_id) {
      node.depth = parent.depth + 1
      parent.children.push(node)
    } else {
      // Also catches a child whose parent is missing from the response: showing it at
      // the root beats dropping it, since a goal nobody can see cannot be corrected.
      roots.push(node)
    }
  }

  const loose = entries.filter(
    (entry) => entry.entry_type === 'decision' && !attached.has(entry.id) && !replaced.has(entry.id),
  )
  loose.sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))

  return { roots, priority, unattached: loose.map((entry) => decisionNode(entry, byId)) }
}

/** Depth-first in reading order, so a flat renderer produces the same shape. */
export function flattenGoalNodes(nodes: GoalNode[]): GoalNode[] {
  return nodes.flatMap((node) => [node, ...flattenGoalNodes(node.children)])
}

/** Count the linked records once even when a branch and its parent cite the same one. */
export function subtreeDecisionCount(node: GoalNode): number {
  const ids = new Set<string>()
  for (const branch of flattenGoalNodes([node])) {
    for (const record of branch.decisions) ids.add(record.entry.id)
  }
  return ids.size
}
