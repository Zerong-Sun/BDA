import { FAQAccordion, FAQAccordionShell } from '../../components/ui/FAQAccordion'
import { useI18n } from '../../lib/i18n'
import { getGuideFaqSections } from './guideFAQData'

export function WorkflowFAQ() {
  const { t, language } = useI18n()

  return (
    <section className="guide-faq guide-chapter" aria-labelledby="guide-faq-heading">
      <header className="guide-chapter-header">
        <p className="guide-kicker">{t.guide.faq.eyebrow}</p>
        <h2 id="guide-faq-heading">
          {t.guide.faq.title}
        </h2>
        <p>{t.guide.faq.subtitle}</p>
      </header>

      <FAQAccordionShell>
        <FAQAccordion sections={getGuideFaqSections(language)} emptyMessage={t.guide.faq.empty} />
      </FAQAccordionShell>
    </section>
  )
}
