import { ArrowDown } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { useI18n } from '../../lib/i18n'

export function GuideHero({ onExplore }: { onExplore: () => void }) {
  const { t, language } = useI18n()

  return (
    <header className="guide-wrap guide-hero">
      <div className="guide-hero-copy">
        <p className="guide-kicker">{t.guide.hero.pill}</p>
        <h1>{t.guide.hero.title}</h1>
        <p className="guide-intro">{t.guide.hero.subtitle}</p>
        <p className="guide-note">{t.guide.hero.disclaimer}</p>
        <Button type="button" className="guide-hero-action" onClick={onExplore}>
          {t.guide.hero.scrollPrompt}
          <ArrowDown aria-hidden="true" />
        </Button>
      </div>
      <figure className="guide-specimen">
        <img
          src="/brand/molecular-specimen-800.webp"
          srcSet="/brand/molecular-specimen-800.webp 800w, /brand/molecular-specimen-1440.webp 1440w"
          sizes="(max-width: 680px) calc(100vw - 40px), (max-width: 1280px) 54vw, 704px"
          width={1440}
          height={960}
          alt=""
          fetchPriority="high"
        />
        <figcaption className="guide-note">
          {language === 'zh' ? '分子折叠概念图' : 'Concept illustration of molecular folding'}
        </figcaption>
      </figure>
    </header>
  )
}
