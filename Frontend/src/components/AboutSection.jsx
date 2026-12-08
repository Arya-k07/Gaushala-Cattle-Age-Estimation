import { CheckCircle2, Upload, Cpu, FileCheck } from 'lucide-react'
import BreedCarousel from './BreedCarousel'
import { useLanguage } from '../i18n'

const objectives = ['about.objective1', 'about.objective2', 'about.objective3', 'about.objective4']

const steps = [
  { icon: Upload, title: 'about.step1Title', desc: 'about.step1Desc' },
  { icon: Cpu, title: 'about.step2Title', desc: 'about.step2Desc' },
  { icon: FileCheck, title: 'about.step3Title', desc: 'about.step3Desc' },
]

export default function AboutSection() {
  const { t } = useLanguage()

  return (
    <section id="about" className="bg-white">

      {/* About intro */}
      <div className="px-3 sm:px-6 lg:px-8 py-7 border-b border-green-100">
        <div className="max-w-7xl mx-auto">
          <span
            className="inline-block text-xs font-semibold uppercase tracking-widest mb-2 px-3 py-1 rounded-full"
            style={{ backgroundColor: '#eee7d7', color: '#6f5727' }}
          >
            {t('about.badge')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold mb-3" style={{ color: '#4b4336' }}>
            {t('about.title')}
          </h2>
          <p className="text-gray-600 text-sm sm:text-base leading-relaxed mb-5 max-w-4xl">
            {t('about.body')}
          </p>

          {/* Objectives */}
          <h3 className="text-lg font-semibold mb-3" style={{ color: '#4b4336' }}>{t('about.objectivesTitle')}</h3>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {objectives.map((key) => (
              <li key={key} className="flex items-start gap-2 p-3 rounded-xl" style={{ backgroundColor: '#f3efe4', border: '1px solid #d8cdb5' }}>
                <CheckCircle2 className="w-5 h-5 mt-0.5 flex-shrink-0" style={{ color: '#8c7135' }} />
                <span className="text-sm text-gray-700 leading-snug">{t(key)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* How it works */}
      <div className="px-3 sm:px-6 lg:px-8 py-7 border-b border-green-100" style={{ backgroundColor: '#f3efe4' }}>
        <div className="max-w-7xl mx-auto">
          <h3 className="text-xl font-bold mb-4" style={{ color: '#4b4336' }}>{t('about.howTitle')}</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            {steps.map(({ icon: Icon, title, desc }, i) => (
              <div key={title} className="relative flex flex-col items-start p-4 rounded-2xl bg-white shadow-sm" style={{ border: '1px solid #d8cdb5' }}>
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center mb-2"
                  style={{ backgroundColor: '#eee7d7' }}
                >
                  <Icon className="w-6 h-6" style={{ color: '#6f5727' }} />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: '#a18b5b' }}>{t('about.step', { n: i + 1 })}</span>
                <h4 className="font-semibold text-base mb-1" style={{ color: '#4b4336' }}>{t(title)}</h4>
                <p className="text-sm text-gray-500 leading-relaxed">{t(desc)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Breed Showcase */}
      <div className="px-3 sm:px-6 lg:px-8 py-7 mx-auto">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-end justify-between mb-4 flex-wrap gap-3">
            <div>
              <span
                className="inline-block text-xs font-semibold uppercase tracking-widest mb-2 px-3 py-1 rounded-full"
                style={{ backgroundColor: '#eee7d7', color: '#6f5727' }}
              >
                {t('about.breedsBadge')}
              </span>
              <h3 className="text-xl sm:text-2xl font-bold" style={{ color: '#4b4336' }}>
                {t('about.breedsTitle')}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                {t('about.breedsBody')}
              </p>
            </div>
          </div>

          <BreedCarousel />
        </div>
      </div>
    </section>
  )
}
