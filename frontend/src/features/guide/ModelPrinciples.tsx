import { ArrowRight, ArrowSquareOut } from '@phosphor-icons/react'
import { AppFrame } from '@/components/ui/AppFrame'
import { useI18n } from '../../lib/i18n'

export function ModelPrinciples() {
  const { t, language } = useI18n()
  const models = [
    {
      id: 'rfdiffusion',
      name: 'RFdiffusion',
      role: t.guide.models.rfdiffusion.role,
      summary: t.guide.models.rfdiffusion.summary,
      input: t.guide.models.rfdiffusion.input,
      mechanism: t.guide.models.rfdiffusion.mechanism,
      output: t.guide.models.rfdiffusion.output,
      source: 'https://doi.org/10.1038/s41586-023-06415-8',
      reference: 'Watson et al., Nature (2023)',
      alt: t.guide.models.rfdiffusion.alt,
    },
    {
      id: 'proteinmpnn',
      name: 'ProteinMPNN',
      role: t.guide.models.proteinmpnn.role,
      summary: t.guide.models.proteinmpnn.summary,
      input: t.guide.models.proteinmpnn.input,
      mechanism: t.guide.models.proteinmpnn.mechanism,
      output: t.guide.models.proteinmpnn.output,
      source: 'https://doi.org/10.1126/science.add2187',
      reference: 'Dauparas et al., Science (2022)',
      alt: t.guide.models.proteinmpnn.alt,
    },
    {
      id: 'alphafold3',
      name: 'AlphaFold 3',
      role: t.guide.models.alphafold3.role,
      summary: t.guide.models.alphafold3.summary,
      input: t.guide.models.alphafold3.input,
      mechanism: t.guide.models.alphafold3.mechanism,
      output: t.guide.models.alphafold3.output,
      source: 'https://doi.org/10.1038/s41586-024-07487-w',
      reference: 'Abramson et al., Nature (2024)',
      alt: t.guide.models.alphafold3.alt,
    },
  ]

  return (
    <section className="guide-model-principles guide-chapter" aria-labelledby="guide-model-principles-heading">
      <header className="guide-chapter-header">
        <p className="guide-kicker">{t.guide.models.eyebrow}</p>
        <h2 id="guide-model-principles-heading">
          {t.guide.models.title}
        </h2>
        <p>{t.guide.models.subtitle}</p>
      </header>

      <div className="space-y-8">
        {models.map((model) => (
          <AppFrame
            key={model.id}
            className="guide-model-card overflow-hidden"
            panelClassName="p-0"
            aria-labelledby={`guide-model-${model.id}`}
          >
            <div className="grid gap-4 border-b border-border-soft bg-surface-2 px-5 py-5 sm:grid-cols-[1fr_2fr] sm:items-start sm:px-7">
              <div>
                <h3 id={`guide-model-${model.id}`} className="text-xl font-semibold text-text-primary">
                  {model.name}
                </h3>
                <p className="guide-kicker mt-1">{model.role}</p>
              </div>
              <p className="max-w-xl text-sm leading-relaxed text-text-secondary">{model.summary}</p>
            </div>

            <div className="grid gap-4 px-5 py-5 sm:grid-cols-[1fr_auto_1.35fr_auto_1fr] sm:items-start sm:px-7">
              <PrincipleStep label={t.guide.models.inputLabel} text={model.input} />
              <ArrowRight className="mt-6 hidden h-4 w-4 text-border-strong sm:block" aria-hidden="true" />
              <PrincipleStep label={t.guide.models.mechanismLabel} text={model.mechanism} emphasized />
              <ArrowRight className="mt-6 hidden h-4 w-4 text-border-strong sm:block" aria-hidden="true" />
              <PrincipleStep label={t.guide.models.outputLabel} text={model.output} />
            </div>
            <p className="border-t border-border-soft px-5 py-3 text-xs text-text-secondary sm:px-7">
              {language === 'zh' ? '方法依据：' : 'Method reference: '}
              <a href={model.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4">
                {model.reference}<ArrowSquareOut aria-hidden="true" />
              </a>
            </p>
          </AppFrame>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2 text-sm text-text-secondary" aria-label={t.guide.models.chainLabel}>
        <span className="border border-border-soft bg-surface-1 px-3 py-1.5">RFdiffusion</span>
        <ArrowRight className="h-4 w-4 text-accent" aria-hidden="true" />
        <span className="border border-border-soft bg-surface-1 px-3 py-1.5">ProteinMPNN</span>
        <ArrowRight className="h-4 w-4 text-accent" aria-hidden="true" />
        <span className="border border-border-soft bg-surface-1 px-3 py-1.5">AlphaFold 3</span>
        <span className="ml-1 text-text-muted">— {t.guide.models.chainCaption}</span>
      </div>
    </section>
  )
}

function PrincipleStep({
  label,
  text,
  emphasized = false,
}: {
  label: string
  text: string
  emphasized?: boolean
}) {
  return (
    <div className={emphasized ? 'bg-surface-2 p-3 sm:-m-3' : undefined}>
      <p className="font-mono text-fine font-semibold uppercase tracking-wider text-accent">{label}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{text}</p>
    </div>
  )
}
