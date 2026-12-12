import { forwardRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IconTile } from '@/components/reui/icon-tile'
import { AppFrame } from '@/components/ui/AppFrame'
import { Button } from '@/components/ui/Button'
import { Disclosure } from '@/components/ui/Disclosure'
import type { WorkflowStationData } from './guideWorkflowData'
import { StepFlow } from './StepFlow'
import { StepDetailPanel } from './StepDetailPanel'
import { useI18n } from '../../lib/i18n'

interface WorkflowStationProps {
  station: WorkflowStationData
  isActive: boolean
}

export const WorkflowStation = forwardRef<HTMLElement, WorkflowStationProps>(function WorkflowStation(
  { station, isActive },
  ref,
) {
  const { language } = useI18n()
  const [searchParams] = useSearchParams()
  const project = searchParams.get('project')
  const destinations: Record<string, [string, string, string]> = {
    research: ['/research?tab=evidence', 'Open evidence', '打开文献与证据'],
    'target-confirmation': ['/workflow', 'Open target preparation', '打开靶标准备'],
    'pdb-download': ['/research?tab=structures', 'Open structures', '打开结构'],
    'structure-cleaning': ['/workflow', 'Open target preparation', '打开靶标准备'],
    'design-goal': ['/research?tab=goals', 'Open project goals', '打开目标与问题'],
    'agent-planning': ['/bots/planner', 'Open Planner', '打开方案设计 Bot'],
    'model-execution': ['/workflow', 'Open workflow', '打开工作流'],
    'candidate-generation': ['/candidates', 'Open candidates', '打开候选物'],
    'scoring-ranking': ['/candidates', 'Compare candidates', '比较候选物'],
    visualization: ['/candidates', 'Inspect candidate structures', '查看候选物结构'],
    export: ['/results', 'Open results and delivery', '打开结果与交付'],
  }
  const destination = destinations[station.id]
  const destinationPath = destination
    ? `${destination[0]}${project ? `${destination[0].includes('?') ? '&' : '?'}project=${encodeURIComponent(project)}` : ''}`
    : ''
  const Icon = station.icon

  return (
    <article
      ref={ref}
      id={`guide-station-${station.id}`}
      data-step={station.stepNumber}
      data-active={isActive}
      className="guide-station"
      aria-current={isActive ? 'step' : undefined}
    >
      <AppFrame panelClassName="guide-station-panel">
        <header className="mb-5 flex flex-wrap items-start gap-4">
          <IconTile variant="frame" size="lg" className="guide-station-icon">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </IconTile>

          <div className="min-w-0 flex-1">
            <p className="guide-kicker guide-step-number">
              {language === 'zh' ? `第 ${station.stepNumber} 步` : `Step ${station.stepNumber}`}
            </p>
            <h3 tabIndex={-1}>{station.title}</h3>
          </div>
        </header>

        <p className="mb-6 text-sm leading-relaxed text-text-secondary sm:text-base">{station.beginnerExplanation}</p>

        <div className="mb-6">
          <StepFlow station={station} active={isActive} />
        </div>

        <Disclosure className="guide-station-disclosure border border-border-soft px-4"
          title={language === 'zh' ? '输入、输出和检查项' : 'Inputs, outputs and checks'}>
          <StepDetailPanel station={station} isActive={isActive} />
        </Disclosure>
        {destination && sessionStorage.getItem('bda_token') ? <Button nativeButton={false}
          render={<Link to={destinationPath} />} variant="outline" className="mt-4 h-auto min-h-11 whitespace-normal">
          {destination[language === 'zh' ? 2 : 1]}
        </Button> : null}
      </AppFrame>
    </article>
  )
})
