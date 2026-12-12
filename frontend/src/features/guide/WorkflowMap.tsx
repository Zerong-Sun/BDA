import { useCallback, useEffect, useId, useRef } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getGuideWorkflowStations } from './guideWorkflowData'
import { WorkflowPath } from './WorkflowPath'
import { WorkflowProgress } from './WorkflowProgress'
import { WorkflowStation } from './WorkflowStation'
import { useI18n } from '../../lib/i18n'

interface WorkflowMapProps {
  activeStep: number
  onActiveStepChange: (step: number) => void
}

export function WorkflowMap({ activeStep, onActiveStepChange }: WorkflowMapProps) {
  const { language } = useI18n()
  const stations = getGuideWorkflowStations(language)
  const mobileLabelId = useId()
  const mobileFocusTarget = useRef<HTMLHeadingElement | null>(null)
  const stationRefs = useRef<Map<number, HTMLElement>>(new Map())
  const onActiveStepChangeRef = useRef(onActiveStepChange)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const mobileOptions = stations.map(({ stepNumber, title }) => ({
    value: stepNumber,
    label: language === 'zh' ? `第 ${stepNumber} 步 · ${title}` : `Step ${stepNumber} · ${title}`,
  }))

  useEffect(() => {
    onActiveStepChangeRef.current = onActiveStepChange
  }, [onActiveStepChange])

  useEffect(() => {
    // Reduced motion changes animation, not which section is being read.
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)

        if (visible.length > 0) {
          const step = Number(visible[0].target.getAttribute('data-step'))
          if (step) {
            onActiveStepChangeRef.current(step)
          }
        }
      },
      {
        root: null,
        rootMargin: '-20% 0px -35% 0px',
        threshold: [0.15, 0.35, 0.55, 0.75],
      },
    )

    observerRef.current = observer
    stationRefs.current.forEach((el) => observer.observe(el))

    return () => {
      observer.disconnect()
      observerRef.current = null
    }
  }, [])

  const scrollToStep = useCallback((stepNumber: number) => {
    const el = stationRefs.current.get(stepNumber)
    if (el) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
      onActiveStepChange(stepNumber)
    }
  }, [onActiveStepChange])

  const setStationRef = useCallback((stepNumber: number, el: HTMLElement | null) => {
    const existing = stationRefs.current.get(stepNumber)
    if (existing && observerRef.current) {
      observerRef.current.unobserve(existing)
    }

    if (el) {
      stationRefs.current.set(stepNumber, el)
      observerRef.current?.observe(el)
    } else {
      stationRefs.current.delete(stepNumber)
    }
  }, [])

  return (
    <section className="guide-workflow-map relative" aria-label={language === 'zh' ? '工作流站点' : 'Workflow stations'}>
      <div className="guide-progress-bar hidden md:block">
        <WorkflowProgress
          activeStep={activeStep}
          onStepClick={scrollToStep}
          orientation="horizontal"
          label={language === 'zh' ? '工作流步骤（跳转）' : 'Workflow steps (jump to step)'}
        />
      </div>

      <div className="guide-progress-mobile md:hidden">
        <div className="guide-progress-mobile-label">
          <span id={mobileLabelId}>{language === 'zh' ? '跳转到步骤' : 'Jump to a workflow step'}</span>
          <span>{language === 'zh' ? `第 ${activeStep} 步，共 ${stations.length} 步` : `Step ${activeStep} of ${stations.length}`}</span>
        </div>
        <Select
          items={mobileOptions}
          value={activeStep}
          modal={false}
          onOpenChange={(open) => { if (open) mobileFocusTarget.current = null }}
          onValueChange={(step) => {
            if (step === null) return
            mobileFocusTarget.current = stationRefs.current.get(step)?.querySelector('h3') ?? null
            scrollToStep(step)
          }}
        >
          <SelectTrigger aria-labelledby={mobileLabelId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} finalFocus={() => mobileFocusTarget.current ?? true}>
            {mobileOptions.map(({ value, label }) => (
              <SelectItem key={value} value={value} className="min-h-11 text-sm">{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <WorkflowPath totalSteps={stations.length} activeStep={activeStep} />
      </div>

      <div className="guide-workflow-layout">
        <aside className="guide-progress-outline hidden md:block">
          <WorkflowProgress
            activeStep={activeStep}
            onStepClick={scrollToStep}
            orientation="vertical"
            label={language === 'zh' ? '工作流步骤大纲' : 'Workflow steps outline'}
          />
        </aside>

        <div className="guide-stations">
          {stations.map((station) => (
            <WorkflowStation
              key={station.id}
              ref={(el) => setStationRef(station.stepNumber, el)}
              station={station}
              isActive={activeStep === station.stepNumber}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
