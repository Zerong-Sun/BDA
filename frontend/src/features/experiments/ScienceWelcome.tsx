import { useI18n } from '../../lib/i18n'

export function ScienceWelcome() {
  const { language } = useI18n()
  const zh = language === 'zh'
  return (
    <header className="projects-masthead">
      <div className="projects-masthead-copy">
        <h1>{zh ? '项目' : 'Projects'}</h1>
        <p>{zh ? '打开项目，查看计算记录、候选和实验结果。' : 'Open a project to view runs, candidates, and lab results.'}</p>
      </div>
      <figure className="projects-specimen">
        <img
          src="/brand/molecular-specimen-800.webp"
          srcSet="/brand/molecular-specimen-800.webp 800w, /brand/molecular-specimen-1440.webp 1440w"
          sizes="(min-width: 1280px) 440px, 36vw"
          width="800"
          height="534"
          loading="lazy"
          decoding="async"
          alt={zh ? '石板蓝折叠形态中露出一处红色标记' : 'A slate-blue folded form with a red accent among the folds'}
        />
        <figcaption>{zh ? '分子样件 · 品牌概念图' : 'Molecular specimen · Brand illustration'}</figcaption>
      </figure>
    </header>
  )
}
