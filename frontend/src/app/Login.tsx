import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowRightIcon, BookOpenIcon, TranslateIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription } from '@/components/reui/alert'
import { Button } from '@/components/ui/Button'
import { BigoBioLogo } from '@/components/ui/BigoBioLogo'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { PasswordField } from '@/components/ui/PasswordField'
import { PrivateAccessLinks } from '@/features/account/PrivateAccessLinks'
import { loginApiV2AuthTokenPost, registerApiV2AuthRegisterPost, passwordResetApiV2AuthPasswordResetPost } from '@/lib/api/generated/sdk.gen'
import '@/lib/api/generatedTransport'
import { useI18n } from '@/lib/i18n'
import { useAppStore } from '@/lib/store/appStore'
import { clearAuthenticatedBrowserState } from '@/lib/auth/browserSession'
import { useAccountText } from '@/lib/auth/accountText'
import { accountError, passwordProblem, portalUrl, safeReturnTo, useAuthConfig } from '@/lib/auth/account'
import './auth-visual.css'

type Mode = 'login' | 'register' | 'reset'

function AuthPage({ mode }: { mode: Mode }) {
  const t = useAccountText()
  const { t: legacy, language } = useI18n()
  const setLanguage = useAppStore(state => state.setLanguage)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const queryClient = useQueryClient()
  const pageRef = useRef<HTMLDivElement>(null)
  const accessHeadingRef = useRef<HTMLHeadingElement>(null)
  const config = useAuthConfig()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [code, setCode] = useState('')
  const [useInvitation, setUseInvitation] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const invitation = config.data?.registration_mode === 'invite' || useInvitation
  const closed = config.data?.registration_mode === 'closed'
  const title = mode === 'login' ? t.signIn : mode === 'reset' ? t.recover : invitation ? t.invitedRegister : t.register
  const returnTo = safeReturnTo(params.get('returnTo'))
  const publicPortal = config.data?.deployment_kind === 'public'
  const publicLink = portalUrl(config.data?.public_portal_url, 'public')
  const accessTitle = config.isPending ? t.workspaceAccess : publicPortal ? t.publicTitle : title
  const canRegister = Boolean(config.data && !closed)
  const showModeLinks = mode === 'register' || (mode === 'login' && canRegister)

  useEffect(() => {
    const page = pageRef.current
    const motion = window.matchMedia?.('(prefers-reduced-motion: no-preference)')
    if (!page || !motion?.matches || document.hidden) return

    const mountedAt = performance.now()
    let disposed = false
    let revert: (() => void) | undefined
    const stopMotion = () => {
      if (!motion.matches || document.hidden) revert?.()
    }

    void import('gsap').then(({ gsap }) => {
      if (disposed || !motion.matches || document.hidden || page.contains(document.activeElement)) return
      if (performance.now() - mountedAt > 200) return

      const context = gsap.context(() => {
        const specimen = page.querySelector<HTMLImageElement>('.auth-specimen-image')
        const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } })
        if (specimen?.naturalWidth && specimen.getBoundingClientRect().top < window.innerHeight - 64) {
          timeline.fromTo(specimen, { scale: 1.035 }, { scale: 1, duration: 0.8, clearProps: 'transform' }, 0)
        }
        timeline.fromTo('.auth-intro-line', { y: 8 }, { y: 0, duration: 0.48, stagger: 0.06, clearProps: 'transform' }, 0.04)
        timeline.fromTo('.auth-intro-copy', { y: 4 }, { y: 0, duration: 0.38, clearProps: 'transform' }, 0.18)
      }, page)
      revert = () => context.revert()
    }).catch(() => { /* The static layout remains available if the motion chunk cannot load. */ })

    motion.addEventListener('change', stopMotion)
    document.addEventListener('visibilitychange', stopMotion)
    return () => {
      disposed = true
      motion.removeEventListener('change', stopMotion)
      document.removeEventListener('visibilitychange', stopMotion)
      revert?.()
    }
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (loading) return
    if (publicPortal) return
    setError(null)
    if (mode !== 'login') {
      const problem = passwordProblem(password, confirmation, t)
      if (problem) { setError(problem); return }
    }
    setLoading(true)
    try {
      if (mode === 'reset') {
        await passwordResetApiV2AuthPasswordResetPost<true>({ body: { token: code.trim(), new_password: password } })
        clearAuthenticatedBrowserState(queryClient)
        navigate('/login?notice=password-updated', { replace: true })
      } else {
        const { data } = mode === 'login'
          ? await loginApiV2AuthTokenPost<true>({ body: { username: username.trim(), password } })
          : await registerApiV2AuthRegisterPost<true>({ body: { username: username.trim(), display_name: displayName.trim(), password, ...(code.trim() ? { invitation_token: code.trim() } : {}) } })
        clearAuthenticatedBrowserState(queryClient)
        sessionStorage.setItem('bda_token', data.access_token)
        sessionStorage.setItem('bda_user', JSON.stringify(data.user))
        navigate(mode === 'register' ? '/projects' : returnTo, { replace: true })
      }
    } catch (err) { setError(accountError(err, t)) }
    finally { setLoading(false) }
  }

  return <div className="auth-page" data-tour-id="auth-page" ref={pageRef}>
    <a href="#auth-title" className="auth-skip" onClick={event => {
      event.preventDefault()
      accessHeadingRef.current?.focus()
    }}>{t.skipToAccess}</a>
    <div className="auth-container">
      <header className="auth-header">
        <BigoBioLogo className="bigobio-logo--login" />
        <div className="auth-header-actions">
          <Link to="/guide" className="auth-header-link" aria-label={legacy.guide.nav.viewGuide}>
            <BookOpenIcon aria-hidden="true" /><span className="auth-guide-full">{legacy.guide.nav.viewGuide}</span><span className="auth-guide-short">{t.guideShort}</span>
          </Link>
          <Button type="button" variant="ghost" className="auth-language" onClick={() => setLanguage(language === 'en' ? 'zh' : 'en')}>
            <TranslateIcon aria-hidden="true" /><span lang={language === 'en' ? 'zh' : 'en'}>{language === 'en' ? '中文' : 'English'}</span>
          </Button>
        </div>
      </header>
      <main className="auth-grid" aria-labelledby="auth-intro-title" lang={language}>
        <div className="auth-intro">
          <p className="auth-eyebrow">{t.eyebrow}</p>
          <h1 id="auth-intro-title" aria-label={t.hero.replace('\n', language === 'zh' ? '' : ' ')}>
            {t.hero.split('\n').map(line => <span className="auth-intro-line" key={line} aria-hidden="true">{line}</span>)}
          </h1>
          <p className="auth-intro-copy">{t.intro}</p>
        </div>
        <section className="auth-access" aria-labelledby="auth-title">
          {config.data?.deployment_kind === 'private' ? <p className="auth-realm">{language === 'zh' ? t.privateTitle : 'Private'}</p> : null}
          <h2 id="auth-title" tabIndex={-1} ref={accessHeadingRef}>{accessTitle}</h2>
          {config.isPending ? <p className="auth-access-description mt-4" role="status">{t.loadingAccess}</p> : publicPortal ? (
            <div className="auth-public-access">
              {config.data?.public_workspace_enabled === true ? <>
                <p className="auth-access-description">{t.publicBody}</p>
                <Button className="auth-submit" render={<Link to="/public" />}>
                  <span>{t.openPublic}</span><ArrowRightIcon aria-hidden="true" />
                </Button>
              </> : <p className="auth-access-description">{t.publicUnavailable}</p>}
              <section className="auth-private-access" aria-labelledby="auth-private-title">
                <h3 id="auth-private-title">{t.privateTitle}</h3>
                <PrivateAccessLinks config={config.data} />
              </section>
            </div>
          ) : <>
          {showModeLinks ? <div className="auth-mode-links">
            <Link to={`/login?returnTo=${encodeURIComponent(returnTo)}`} aria-current={mode === 'login' ? 'page' : undefined}>{t.signIn}</Link>
            {canRegister ? <Link to="/register" aria-current={mode === 'register' ? 'page' : undefined}>{invitation ? t.invitedRegister : t.register}</Link> : null}
          </div> : null}
          {config.isError ? <Alert className="mt-5"><AlertDescription>{t.configError} <Button variant="link" type="button" className="underline" onClick={() => void config.refetch()}>{t.retry}</Button></AlertDescription></Alert> : null}
          {params.get('notice') === 'password-updated' && mode === 'login' ? <p role="status" className="mt-5 text-sm text-primary">{t.resetDone}</p> : null}
          {mode === 'register' && closed ? <p role="status" className="mt-6 text-sm text-muted-foreground">{t.closed}</p> : <form onSubmit={handleSubmit} className="auth-form">
            {error ? <Alert variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert> : null}
            {mode === 'reset' ? <p className="text-sm leading-relaxed text-muted-foreground">{t.recoveryHelp}</p> : <div className="grid gap-2">
              <Label htmlFor="login-username">{t.username}</Label>
              <Input id="login-username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={mode === 'register' ? 64 : 120} />
              {mode === 'register' ? <p className="text-xs text-muted-foreground">{t.usernameHint}</p> : null}
            </div>}
            {mode === 'register' ? <div className="grid gap-2"><Label htmlFor="register-name">{t.displayName}</Label><Input id="register-name" value={displayName} onChange={event => setDisplayName(event.target.value)} autoComplete="nickname" required maxLength={160} /></div> : null}
            {mode === 'register' && config.data?.registration_mode === 'open' ? <Label className="flex items-center gap-2 text-sm"><Checkbox checked={useInvitation} onCheckedChange={checked => { setUseInvitation(checked); setCode('') }} />{language === 'zh' ? '已有邀请码，加入现有团队' : 'I have an invitation to an existing team'}</Label> : null}
            {(mode === 'register' && invitation) || mode === 'reset' ? <div className="grid gap-2">
              <Label htmlFor="account-code">{mode === 'reset' ? t.recoveryCode : t.invitation}</Label>
              <Input id="account-code" value={code} onChange={event => setCode(event.target.value)} autoComplete="off" spellCheck={false} required maxLength={256} />
              {invitation && mode === 'register' ? <p className="text-xs text-muted-foreground">{t.codeHelp}</p> : null}
            </div> : null}
            <PasswordField id="login-password" label={mode === 'reset' ? t.newPassword : t.password} value={password} onChange={setPassword} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            {mode !== 'login' ? <><p className="text-xs text-muted-foreground">{t.passwordHint}</p><PasswordField id="confirm-password" label={t.confirmPassword} value={confirmation} onChange={setConfirmation} /></> : null}
            <Button type="submit" className="auth-submit" disabled={loading || (mode === 'register' && (!config.data || closed))} aria-busy={loading}>
              <span>{loading ? t.working : title}</span><ArrowRightIcon aria-hidden="true" />
            </Button>
            <Link to={mode === 'login' ? '/reset-password' : '/login'} className="auth-recovery-link">{mode === 'login' ? t.forgot : t.back}</Link>
          </form>}
          {publicLink ? <div className="auth-alternate">
            <Link to="/public" className="auth-public-link">{t.browsePublic}<ArrowRightIcon aria-hidden="true" /></Link>
          </div> : null}
          </>}
        </section>
        <figure className="auth-specimen">
          <div className="auth-specimen-media">
            <img
              className="auth-specimen-image"
              src="/brand/molecular-specimen-800.webp"
              srcSet="/brand/molecular-specimen-800.webp 800w, /brand/molecular-specimen-1440.webp 1440w"
              sizes="(max-width: 680px) calc(100vw - 40px), (min-width: 1450px) 752px, 54vw"
              width={800}
              height={534}
              alt={t.specimenAlt}
              decoding="async"
              fetchPriority="high"
            />
          </div>
          <figcaption>{t.specimenCaption}</figcaption>
        </figure>
      </main>
      <footer className="auth-footer">
        <p>{t.isolation}</p>
      </footer>
    </div>
  </div>
}

export function LoginPage() { return <AuthPage key="login" mode="login" /> }
export function RegisterPage() { return <AuthPage key="register" mode="register" /> }
export function ResetPasswordPage() { return <AuthPage key="reset" mode="reset" /> }
