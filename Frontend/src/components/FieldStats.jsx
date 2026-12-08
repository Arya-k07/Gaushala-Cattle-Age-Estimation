import { ArrowUpRight, Beef, Droplets, MapPinned, ShieldCheck } from 'lucide-react'
import { useLanguage } from '../i18n'

const stats = [
  { value: '42', label: 'stats.nativeBreeds', icon: Beef },
  { value: '7', label: 'stats.milkIndicators', icon: Droplets },
  { value: '28', label: 'stats.statesCovered', icon: MapPinned },
  { value: '94%', label: 'stats.targetConfidence', icon: ShieldCheck },
]

export default function FieldStats() {
  const { t } = useLanguage()

  return (
    <section className="field-stats" aria-label={t('stats.aria')}>
      <div className="field-stats-intro">
        <span className="eyebrow">{t('stats.eyebrow')}</span>
        <h2>{t('stats.title')}</h2>
        <p>{t('stats.body')}</p>
        <a href="#detection" className="field-stats-link">
          {t('stats.link')} <ArrowUpRight size={15} />
        </a>
      </div>
      <div className="field-stats-grid">
        {stats.map(({ value, label, icon: Icon }) => (
          <div className="field-stat" key={label}>
            <Icon size={18} strokeWidth={1.8} />
            <strong>{value}</strong>
            <span>{t(label)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
