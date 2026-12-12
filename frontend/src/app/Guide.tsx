import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft } from '@phosphor-icons/react'
import { GuideCTA, GuideHero, ModelPrinciples, WorkflowFAQ, WorkflowMap } from '../features/guide'
import { useI18n } from '../lib/i18n'
import { useAppStore } from '../lib/store/appStore'
import { useAuthConfig } from '../lib/auth/account'
import { Button } from '../components/ui/Button'
import '../features/guide/guide-page.css'

export function GuidePage() {
  const { t, language } = useI18n()
  const navigate = useNavigate()
  const [activeStep, setActiveStep] = useState(1)
  const mainRef = useRef<HTMLElement>(null)
  const mapHeading = useRef<HTMLHeadingElement>(null)
  const [searchParams] = useSearchParams()
  const { data: config } = useAuthConfig()
  const isAuthenticated = Boolean(sessionStorage.getItem('bda_token'))
  const isPublic = !isAuthenticated && config?.deployment_kind === 'public' && config.public_workspace_enabled === true
  const canOpenProjects = isAuthenticated || isPublic
  const projectId = searchParams.get('project')
  const projectQuery = projectId ? `?project=${encodeURIComponent(projectId)}` : ''
  const projectPath = `/projects${projectQuery}`
  const loginPath = projectQuery ? `/login?returnTo=${encodeURIComponent(projectPath)}` : '/login'
  const backPath = canOpenProjects ? projectPath : loginPath
  const backLabel = canOpenProjects ? t.guide.nav.backToApp : t.guide.nav.back

  const handleActiveStepChange = useCallback((step: number) => {
    setActiveStep(step)
  }, [])

  return (
    <div className="guide-page min-h-screen overflow-x-clip bg-bg-app text-text-primary">
      <a className="workspace-skip-link" href="#guide-main" onClick={event => {
        event.preventDefault()
        mainRef.current?.focus()
      }}>{language === 'zh' ? '跳到指南正文' : 'Skip to guide content'}</a>
      <header className="guide-page-bar">
        <div className="guide-wrap guide-page-bar-inner">
          <Link
            to={backPath}
            className="guide-back-link"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {backLabel}
          </Link>
          {isAuthenticated ? <Button type="button" variant="outline" className="guide-tour-button" onClick={() => {
            useAppStore.getState().setTourMenuOpen(true)
            navigate(backPath)
          }}>{language === 'zh' ? '跟随界面导览' : 'Take the interface tour'}</Button>
            : <span className="guide-kicker">{t.guide.nav.label}</span>}
        </div>
      </header>

      <main id="guide-main" ref={mainRef} tabIndex={-1}>
        <GuideHero onExplore={() => {
          mapHeading.current?.focus({ preventScroll: true })
          mapHeading.current?.scrollIntoView({ block: 'start' })
        }} />

        <section className="guide-wrap guide-chapter" aria-labelledby="guide-map-heading">
          <header className="guide-chapter-header">
            <h2 id="guide-map-heading" ref={mapHeading} tabIndex={-1}>{t.guide.map.title}</h2>
            <p>{t.guide.map.subtitle}</p>
          </header>
          <WorkflowMap activeStep={activeStep} onActiveStepChange={handleActiveStepChange} />
        </section>

        <div className="guide-wrap">
          <ModelPrinciples />
          <WorkflowFAQ />
          <div className="guide-end">
            <GuideCTA to={backPath} access={isPublic ? 'public' : isAuthenticated ? 'project' : 'sign-in'} />
          </div>
        </div>
      </main>
    </div>
  )
}
