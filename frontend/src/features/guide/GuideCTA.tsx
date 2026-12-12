import { Link } from 'react-router'
import { ArrowRight } from '@phosphor-icons/react'
import { AppFrame } from '@/components/ui/AppFrame'
import { Button } from '@/components/ui/Button'
import { useI18n } from '../../lib/i18n'

export function GuideCTA({ to, access }: { to: string; access: 'project' | 'public' | 'sign-in' }) {
  const { t } = useI18n()
  const copy = t.guide.cta

  return (
    <AppFrame
      className="guide-cta relative overflow-hidden"
      panelClassName="guide-end-panel"
      aria-labelledby="guide-cta-heading"
    >
      <div className="max-w-2xl">
        <h2 id="guide-cta-heading">
          {access === 'public' ? copy.publicTitle : copy.title}
        </h2>
        <p className="guide-intro mt-3">{access === 'public' ? copy.publicBody : copy.body}</p>
      </div>

      <Button
        nativeButton={false}
        render={<Link to={to} />}
        className="guide-end-action"
      >
        {access === 'sign-in' ? copy.signIn : copy.startProject}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </AppFrame>
  )
}
