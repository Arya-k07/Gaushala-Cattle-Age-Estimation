import { ArrowDownRight, ArrowUpRight, Languages, Menu, Milk } from 'lucide-react'
import pastureHero from '../assets/pasture-hero.png'
import { LANGUAGES, useLanguage } from '../i18n'

const links = [
  ['home', 'nav.home'],
  ['detection', 'nav.detection'],
  ['age-estimation', 'nav.age'],
  ['analysis', 'nav.analysis'],
  ['about', 'nav.about'],
]

export default function Header({ onToggleSidebar }) {
  const { t, language, setLanguage } = useLanguage()
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

  return (
    <header id="home" className="site-header">
      <nav className="top-nav" aria-label="Main navigation">
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); scrollTo('home') }}>
          <span className="brand-mark"><Milk size={21} strokeWidth={2.2} /></span>
          <span><strong>Pashu<span>Pehchan</span></strong><small>{t('header.tagline')}</small></span>
        </a>
        <div className="nav-links">
          {links.map(([id, key]) => <button key={id} onClick={() => scrollTo(id)}>{t(key)}</button>)}
        </div>
        <label className="lang-select" title={t('lang.label')}>
          <Languages size={15} aria-hidden="true" />
          <span className="sr-only">{t('lang.label')}</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label={t('lang.label')}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </label>
        <button className="nav-cta" onClick={() => scrollTo('detection')}>{t('header.cta')} <ArrowUpRight size={16} /></button>
        <button className="mobile-menu" onClick={onToggleSidebar} aria-label={t('header.openMenu')}><Menu size={21} /></button>
      </nav>

      <div className="hero-panel" style={{ '--hero-img': `url(${pastureHero})` }}>
        <div className="hero-photo" aria-hidden="true" />
        <div className="hero-copy">
          <span className="eyebrow hero-eyebrow"><i /> {t('hero.eyebrow')}</span>
          <h1>{t('hero.title1')}<br /><em>{t('hero.title2')}</em></h1>
          <p>{t('hero.body')}</p>
          <div className="hero-actions">
            <button className="button-dark" onClick={() => scrollTo('detection')}>{t('hero.findBreed')} <ArrowUpRight size={17} /></button>
            <button className="button-text" onClick={() => scrollTo('about')}>{t('hero.explore')} <ArrowDownRight size={17} /></button>
          </div>
        </div>
        <div className="hero-caption"><span>01 / 58</span><i /> {t('hero.caption')}</div>
        <div className="hero-stamp"><span>{t('hero.stampTop')}</span><strong>{t('hero.stampMain')}</strong><small>{t('hero.stampSub')}</small></div>
      </div>

      <div className="welcome-strip">
        <div className="welcome-kicker"><span>{t('welcome.kicker1')}</span><span>{t('welcome.kicker2')}</span></div>
        <div className="welcome-content">
          <div><p className="eyebrow">{t('welcome.eyebrow')}</p><h2>{t('welcome.title1')}<br />{t('welcome.title2')}</h2></div>
          <p>{t('welcome.body')}</p>
          <button className="round-link" onClick={() => scrollTo('about')} aria-label={t('welcome.exploreAria')}><ArrowDownRight size={22} /></button>
        </div>
        <div className="welcome-decoration">58 <span>{t('welcome.decoration')}</span></div>
      </div>
    </header>
  )
}
