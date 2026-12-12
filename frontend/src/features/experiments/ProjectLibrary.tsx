import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowUpRight, Books, Cube, Quotes, Plus, CircleNotch, MagnifyingGlass, Trash, DotsThree, Gear } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription } from '@/components/reui/alert'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'
import { ApiState } from '../../components/ui/ApiState'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { localizeStatusLabel } from '../../components/ui/statusLabel'
import { StatusPills } from '../../components/ui/StatusPill'
import { useI18n } from '../../lib/i18n'
import { projectText } from '../../lib/i18n/projectText'
import type { Project } from '../../lib/api/projects'
import { listProjectLibrary } from '../../lib/api/projects'
import { getBundledProteinResearchPackage, syncBundledProteinResearchPackage } from '../../lib/api/researchPackages'
import { useProjectContext } from '../../lib/hooks/useProjectContext'
import type { useDeleteProjectLifecycle } from '../../lib/hooks/useDeleteProjectLifecycle'
import { isPublicVisitor } from '../../lib/auth/publicWorkspace'
import { currentRole } from '../../lib/auth/currentRole'
import { projectBrief } from '../projects/projectBrief'

type SortKey = 'status' | 'name' | 'recent'

interface ProjectLibraryProps {
  onCreate: () => void
  onToggleIntro: () => void
  introOpen: boolean
  onManage: (project: Project) => void
  projectDelete: ReturnType<typeof useDeleteProjectLifecycle>
}

function statusPriority(project: Project) {
  if (project.status === 'running') return 0
  if (project.status === 'active') return 1
  return 2
}

function formatProjectType(projectType: string) {
  return projectType.replace(/_/g, ' ')
}

function ProjectLibrarySkeleton() {
  const { t } = useI18n()
  return (
    <div className="project-list" role="status" aria-label={t.projectLibrary.loading}>
      {[0, 1, 2].map((index) => (
        <div key={index} className="project-row" aria-hidden="true">
          <div className="grid gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-3/4 max-w-sm" />
            <Skeleton className="h-4 w-full max-w-lg" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-11 w-24" />
        </div>
      ))}
    </div>
  )
}

export function ProjectLibrary({ onCreate, onToggleIntro, introOpen, onManage, projectDelete }: ProjectLibraryProps) {
  const { t, language, format } = useI18n()
  const client = useQueryClient()
  const {
    visibleProjects,
    projectId,
    projectsLoading,
    projectsError,
    projectsQueryError,
    refetchProjects,
  } = useProjectContext()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortKey, setSortKey] = useState<SortKey>('recent')
  const role = currentRole()
  const librarySummary = useQuery({
    queryKey: ['project-library'],
    queryFn: listProjectLibrary,
    refetchInterval: (queryState) => queryState.state.data?.some(
      (item) => item.source_project_key && item.structure_count > 0 && !item.primary_structure_ready,
    ) ? 10_000 : false,
  })
  const bundleVersion = useQuery({
    queryKey: ['bundled-research-package-version'],
    queryFn: getBundledProteinResearchPackage,
    staleTime: Infinity,
    select: (bundle) => ({ packageId: bundle.package_id, version: bundle.version }),
  })
  const summaryByProject = useMemo(
    () => new Map((librarySummary.data ?? []).map((item) => [item.id, item])),
    [librarySummary.data],
  )
  const packageSync = useMutation({
    mutationFn: syncBundledProteinResearchPackage,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['projects'] })
      client.invalidateQueries({ queryKey: ['project-library'] })
      client.invalidateQueries({ queryKey: ['research-workspace'] })
    },
  })

  const viewerPackageOutdated = role === 'viewer' && Boolean(bundleVersion.data) && visibleProjects.some((project) => {
    if (project.source_package_id !== bundleVersion.data?.packageId) return false
    const packageInfo = project.localized_content?.package
    return Boolean(packageInfo && typeof packageInfo === 'object'
      && (packageInfo as Record<string, unknown>).version !== bundleVersion.data?.version)
  })

  const localizedProjectText = useCallback(
    (project: Project, key: 'name' | 'summary') => projectText(project, key, language),
    [language],
  )

  const filteredProjects = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    let items = visibleProjects.filter((project) => {
      if (statusFilter !== 'all' && project.status !== statusFilter) return false
      if (!normalized) return true
      return (
        localizedProjectText(project, 'name').toLowerCase().includes(normalized) ||
        project.id.toLowerCase().includes(normalized) ||
        localizedProjectText(project, 'summary').toLowerCase().includes(normalized) ||
        projectBrief(project, language).objective.toLowerCase().includes(normalized)
      )
    })

    items = [...items].sort((a, b) => {
      if (sortKey === 'name') return localizedProjectText(a, 'name').localeCompare(localizedProjectText(b, 'name'), language)
      if (sortKey === 'recent') {
        const aTime = a.updated_at ?? a.created_at ?? ''
        const bTime = b.updated_at ?? b.created_at ?? ''
        if (aTime && bTime) return bTime.localeCompare(aTime)
        return b.id.localeCompare(a.id)
      }
      return statusPriority(a) - statusPriority(b) || localizedProjectText(a, 'name').localeCompare(localizedProjectText(b, 'name'), language)
    })

    return items
  }, [language, localizedProjectText, query, sortKey, statusFilter, visibleProjects])

  const statusOptions = useMemo(() => {
    const statuses = new Set(visibleProjects.map((project) => project.status))
    return ['all', ...Array.from(statuses).sort()]
  }, [visibleProjects])

  return (
    <section className="project-library mb-6" aria-labelledby="project-library-title">
      <div className="project-library-heading">
        <div className="project-library-title">
          <h2 id="project-library-title">{t.projectLibrary.title}</h2>
          {!projectsLoading && !projectsError ? <span className="project-library-count">{visibleProjects.length}</span> : null}
        </div>
        <div className="project-library-actions">
          <Button type="button" variant="ghost" onClick={onToggleIntro} aria-expanded={introOpen}>{t.experimentsExt.gettingStarted}</Button>
          {['admin', 'researcher'].includes(role) ? <Button type="button" variant="outline" disabled={packageSync.isPending} onClick={() => packageSync.mutate()}>{language === 'zh' ? '导入 / 更新示例研究' : 'Import / update example research'}</Button> : null}
          <Button type="button" className="science-primary" disabled={role === 'viewer' && !isPublicVisitor()} render={isPublicVisitor() ? <Link to="/account" /> : undefined} onClick={isPublicVisitor() ? undefined : onCreate}>
            <Plus aria-hidden="true" />{isPublicVisitor() ? (language === 'zh' ? '在 Private 新建项目' : 'Create in Private') : t.common.newExperiment}
          </Button>
        </div>
      </div>

      <div className="project-library-filters">
        <div className="project-library-search">
          <MagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            aria-label={t.projectLibrary.searchPlaceholder}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.projectLibrary.searchPlaceholder}
            className="w-full pl-9"
          />
        </div>
        <Select items={statusOptions.map((status) => ({ value: status, label: status === 'all' ? t.projectLibrary.filterAll : localizeStatusLabel(status, t.shared.status) }))} value={statusFilter} onValueChange={(value) => setStatusFilter(value ?? 'all')}>
          <SelectTrigger aria-label={t.projectLibrary.filterStatus}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((status) => (
              <SelectItem key={status} value={status}>
                {status === 'all' ? t.projectLibrary.filterAll : localizeStatusLabel(status, t.shared.status)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select items={[{ value: 'recent', label: t.projectLibrary.sortRecent }, { value: 'status', label: t.projectLibrary.sortStatus }, { value: 'name', label: t.projectLibrary.sortName }]} value={sortKey} onValueChange={(value) => setSortKey((value ?? 'recent') as SortKey)}>
          <SelectTrigger aria-label={t.projectLibrary.sortBy}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">{t.projectLibrary.sortRecent}</SelectItem>
            <SelectItem value="status">{t.projectLibrary.sortStatus}</SelectItem>
            <SelectItem value="name">{t.projectLibrary.sortName}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ApiState
        isLoading={projectsLoading}
        isError={projectsError}
        error={projectsQueryError}
        onRetry={() => void refetchProjects()}
        loadingSkeleton={<ProjectLibrarySkeleton />}
      >
        {packageSync.isPending ? (
          <Alert className="mb-4" variant="info">
            <AlertDescription>{t.projectLibrary.builtinSyncing}</AlertDescription>
          </Alert>
        ) : null}
        {packageSync.isSuccess ? <p role="status" className="mb-4 text-sm">{language === 'zh' ? '示例研究已更新，已有项目内容按研究包规则保留。' : 'Example research updated using the package merge rules.'}</p> : null}
        {packageSync.isError ? (
          <Alert className="mb-4" variant="destructive">
            <AlertDescription>{t.projectLibrary.syncFailed}</AlertDescription>
            <AlertAction>
              <Button type="button" size="sm" variant="outline" onClick={() => packageSync.mutate()}>{t.shared.apiState.retry}</Button>
            </AlertAction>
          </Alert>
        ) : null}
        {viewerPackageOutdated ? (
          <Alert className="mb-4" variant="warning">
            <AlertDescription>{t.projectLibrary.packageUpdateAvailable}</AlertDescription>
          </Alert>
        ) : null}
        {visibleProjects.length === 0 ? (
          <div className="project-library-empty">
            <h3>{t.projectLibrary.empty}</h3>
            <p>{t.projectLibrary.emptyBody}</p>
            <Button type="button" className="science-primary" disabled={role === 'viewer' && !isPublicVisitor()} render={isPublicVisitor() ? <Link to="/account" /> : undefined} onClick={isPublicVisitor() ? undefined : onCreate}>
              {t.projectLibrary.createFirst}
            </Button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="project-library-empty">
            <p>{t.projectLibrary.noResults}</p>
            <Button type="button" variant="outline" onClick={() => { setQuery(''); setStatusFilter('all') }}>
              {t.projectLibrary.clearSearch}
            </Button>
          </div>
        ) : (
          <div className="project-list">
            {filteredProjects.map((project) => {
              const isActive = project.id === projectId
              const isDeleting = projectDelete.deletingProjectId === project.id
              const summary = summaryByProject.get(project.id)
              const brief = projectBrief(project, language)
              const query = `?project=${encodeURIComponent(project.id)}`
              const updatedAt = project.updated_at || project.created_at
              return <article key={project.id} className="project-row" data-active={isActive || undefined}>
                <div className="project-row-body">
                  <div className="project-row-meta">
                    <span className="science-eyebrow">{formatProjectType(project.project_type)}</span>
                    <StatusPills status={project.status} />
                    {brief.source === 'public-package' ? <span className="project-source">{language === 'zh' ? '公开演示' : 'Public demo'}</span> : null}
                    {isActive ? <span className="project-current">{t.projectLibrary.current}</span> : null}
                  </div>
                  <h3><Link to={`/research${query}&tab=goals&brief=1`}>{localizedProjectText(project, 'name')}</Link></h3>
                  <p className="project-row-objective">{brief.objective || (language === 'zh' ? '尚未定义目标，打开项目补充。' : 'Define the objective in the project brief.')}</p>
                  <div className="project-facts">
                    {summary ? <>
                      <Link to={`/research${query}&tab=references`}><Books aria-hidden="true" />{format(t.projectLibrary.referencesCount, { count: summary.reference_count })}</Link>
                      <Link to={`/research${query}&tab=structures`}><Cube aria-hidden="true" />{format(t.projectLibrary.pdbCount, { count: summary.structure_count })}</Link>
                      <Link to={`/research${query}&tab=evidence`}><Quotes aria-hidden="true" />{format(t.projectLibrary.claimsCount, { count: summary.finding_count })}</Link>
                    </> : <span>{language === 'zh' ? '资料统计待加载' : 'Material counts unavailable'}</span>}
                    <span className="project-updated">{language === 'zh' ? '更新于 ' : 'Updated '}<time dateTime={updatedAt}>{new Date(updatedAt).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US')}</time></span>
                  </div>
                </div>
                <div className="project-row-actions">
                  <Button type="button" variant="outline" render={<Link to={`/research${query}&tab=goals&brief=1`} />}>{t.projectLibrary.open}<ArrowUpRight aria-hidden="true" /></Button>
                  <Button type="button" variant="ghost" render={<Link to={`/bots${query}`} />}>{language === 'zh' ? '研究团队' : 'Research team'}</Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger className="project-row-menu-trigger" render={<Button type="button" variant="ghost" size="icon" />} aria-label={`${language === 'zh' ? '更多操作' : 'More actions'} · ${localizedProjectText(project, 'name')}`}><DotsThree aria-hidden="true" /></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onManage(project)}><Gear aria-hidden="true" />{t.projectLibrary.manage}</DropdownMenuItem>
                    {role !== 'viewer' ? <DropdownMenuItem disabled={isDeleting || projectDelete.isPending} onClick={() => projectDelete.confirmAndDeleteProject(project)}>
                      {isDeleting ? <CircleNotch className="h-4 w-4 animate-spin" /> : <Trash className="h-4 w-4" />}{t.projectLibrary.moveToTrash}
                    </DropdownMenuItem> : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </article>
            })}
          </div>
        )}
      </ApiState>
    </section>
  )
}
