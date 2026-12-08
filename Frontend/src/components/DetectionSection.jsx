import { useState, useRef, useCallback } from 'react'
import {
  Upload, X, ScanLine, CheckCircle2, AlertCircle, Download,
  Droplets, BarChart3, Loader2, MapPin, Layers, ChevronRight,
  Calculator, ChevronDown, Flame
} from 'lucide-react'
import { cattleBreeds, buffaloBreeds } from '../data/breedData'
import { downloadBreedSummary, downloadMilkSummary } from '../utils/downloadUtils'
import AgeEstimationCard from './AgeEstimationCard'
import { useLanguage } from '../i18n'

const allBreedsByType = {
  Cattle: cattleBreeds,
  Buffalo: buffaloBreeds,
}

// Backend class names use underscores (e.g. "Red_Sindhi"); show and match them with spaces.
const displayName = (name) => name.replace(/_/g, ' ')
const normalize = (name) => displayName(name).toLowerCase().replace(/[-\s]+/g, ' ').trim()

// ─── Milk Output Card ─────────────────────────────────────────────────────────
function MilkOutputCard({ milkYield, breed, source, onClear }) {
  const { t } = useLanguage()

  return (
    <div
      className="mt-4 rounded-2xl overflow-hidden shadow-sm"
      style={{ border: '1px solid #d8cdb5' }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center justify-between flex-wrap gap-3"
        style={{ backgroundColor: '#4b4336' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: 'rgba(74,222,128,0.2)' }}>
            <Droplets className="w-5 h-5" style={{ color: '#c49b36' }} />
          </div>
          <div>
            <h3 className="text-white font-bold text-xl">{t('milk.outTitle')}</h3>
            <p className="text-sm mt-1" style={{ color: '#a18b5b' }}>
              {breed.name} {t(`type.${breed.type}`)} · {t('milk.source', { source: t(source) })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => downloadMilkSummary(breed, milkYield, t(source))}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
            style={{ backgroundColor: 'rgba(74,222,128,0.15)', color: '#c49b36', border: '1px solid rgba(74,222,128,0.3)' }}
          >
            <Download className="w-3.5 h-3.5" />
            {t('milk.download')}
          </button>
          <button
            onClick={onClear}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors"
            style={{ color: '#a18b5b' }}
            title={t('milk.clearOut')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4 bg-white">
        <div className="p-4 rounded-xl text-center" style={{ backgroundColor: '#f3efe4', border: '1px solid #d8cdb5' }}>
          <p className="text-3xl font-bold" style={{ color: '#6f5727' }}>{milkYield.toFixed(2)} {t('milk.unit')}</p>
          <p className="text-sm text-gray-500 mt-2">{t('milk.outTitle')}</p>
          <p className="text-sm text-gray-500 mt-4">{t('milk.outNote')}</p>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function DetectionSection() {
  const { t } = useLanguage()

  // Input 1 — Image detection
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [breedResult, setBreedResult] = useState(null)
  const [imageError, setImageError] = useState('')
  const fileInputRef = useRef(null)

  // Input 2 — Manual form
  const [form, setForm] = useState({
    animalType: 'Cattle',
    breed: '',
    Age_Months: '',
    Weight_kg: '',
    Lactation_Stage: 'Mid',
    Days_in_Milk: '',
    Feed_Type: 'Green_Fodder',
    Feed_Quantity_kg: '',
    Water_Intake_L: '',
    Grazing_Duration_hrs: 4,
    Rumination_Time_hrs: 8,
    Resting_Hours: 10,
    Season: 'Summer',
    Housing_Score: 8,
    Previous_Week_Avg_Yield: 10,
    Body_Condition_Score: '',
    Milking_Interval_hrs: 12,
  })
  const [formError, setFormError] = useState('')

  // Shared milk output
  const [milkOutput, setMilkOutput] = useState(null)
  const milkOutputRef = useRef(null)

  // ── Image upload handlers ──
  const handleFile = (file) => {
    if (!file) {
      setImageError('err.noImage')
      return
    }
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (!allowed.includes(file.type)) {
      setImageError('err.invalidType')
      return
    }
    setImage(file)
    setPreview(URL.createObjectURL(file))
    setBreedResult(null)
    setMilkOutput(null)
    setImageError('')
  }

  const onFileChange = (e) => handleFile(e.target.files[0])
  const onDrop = useCallback((e) => {
    e.preventDefault()
    setIsDragging(false)
    handleFile(e.dataTransfer.files[0])
  }, [])
  const onDragOver = (e) => { e.preventDefault(); setIsDragging(true) }
  const onDragLeave = () => setIsDragging(false)

  const clearImage = () => {
    setImage(null)
    setPreview(null)
    setBreedResult(null)
    setMilkOutput(null)
    setImageError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const analyzeBreed = async () => {
    if (!image) {
      setImageError('err.noImageAnalysis')
      return
    }
    setIsAnalyzing(true)
    setBreedResult(null)
    setMilkOutput(null)
    setImageError('')

    try {
      const formData = new FormData()
      formData.append('file', image)

      const response = await fetch(`${import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'}/predict`, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`Server responded with ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      if (!data.success) {
        if (data.is_cattle === false) {
          setBreedResult({ isCattle: false })
          return
        }
        throw new Error(data.message || data.detail || 'Prediction failed unexpectedly')
      }

      // Map backend response breed name to frontend breed data
      const matchedBreed = [...cattleBreeds, ...buffaloBreeds].find(
        (b) => normalize(b.name) === normalize(data.breed)
      )
      const name = displayName(data.breed)

      setBreedResult({
        breed: matchedBreed || {
          name,
          type: name.toLowerCase().includes('buffalo') ? 'Buffalo' : 'Cattle',
          emoji: name.toLowerCase().includes('buffalo') ? '🐃' : '🐄',
          origin: null,
          description: null,
        },
        confidence: data.confidence_percent,
        isConfident: data.status === 'Confident Prediction',
        top5: data.top5 || [],
        gradcam: data.gradcam || null,
      })
    } catch (error) {
      console.error('Error analyzing breed:', error)
      setImageError(
        error.message === 'Failed to fetch'
          ? t('err.backendDown')
          : t('err.analysisFailed', { msg: error.message })
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  const fetchMilkFromBreed = () => {
    if (!breedResult) return
    setForm((prev) => ({
      ...prev,
      breed: breedResult.breed.name,
      animalType: breedResult.breed.type,
    }))
    document.getElementById('analysis')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // ── Manual form handlers ──
  const formBreeds = allBreedsByType[form.animalType] || []

  const handleFormChange = (field, value) => {
    setForm((prev) => {
      const updated = { ...prev, [field]: value }
      if (field === 'animalType') updated.breed = ''
      return updated
    })
    setFormError('')
  }

  const submitForm = () => {
    if (!form.breed) { setFormError('err.selectBreed'); return }
    const breed = [...cattleBreeds, ...buffaloBreeds].find((b) => b.name === form.breed)
    if (!breed) { setFormError('err.breedNotFound'); return }

    const requiredFields = [
      'Age_Months', 'Weight_kg', 'Days_in_Milk',
      'Feed_Quantity_kg', 'Water_Intake_L', 'Body_Condition_Score',
    ]
    if (requiredFields.some((field) => form[field] === '' || !Number.isFinite(Number(form[field])))) {
      setFormError('err.milkFields')
      return
    }

    setFormError('')
    setMilkOutput(null)
    // No trained milk model is available yet, so this is a frontend estimate.
    const milkYield = 10 + Math.random() * 5
    setMilkOutput({ milkYield, breed, source: 'milk.sourceFrontend' })
    setTimeout(() => milkOutputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
  }

  const clearMilkOutput = () => setMilkOutput(null)

  // Errors are stored as keys (or already-translated text) so they follow the language switch.
  const errorText = (value) => (value.startsWith('err.') ? t(value) : value)

  const breedOrigin = (breed) => (breed.id ? t(`breed.${breed.id}.origin`) : t('det.unknownOrigin'))
  const breedDescription = (breed) => (breed.id ? t(`breed.${breed.id}.description`) : t('det.noDetails'))

  return (
    <section id="detection" className="px-3 sm:px-6 lg:px-8 py-5 sm:py-7" style={{ backgroundColor: '#f8f5ec', borderTop: '1px solid #ded8c8' }}>
      <div className="max-w-7xl mx-auto">

        {/* Section header */}
        <div className="mb-4">
          <span
            className="inline-block text-xs font-semibold uppercase tracking-widest mb-2 px-3 py-1 rounded-full"
            style={{ backgroundColor: '#eee7d7', color: '#6f5727' }}
          >
            {t('det.badge')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: '#4b4336' }}>{t('det.title')}</h2>
          <p className="text-gray-500 mt-1 text-sm sm:text-base max-w-3xl">
            {t('det.body')}
          </p>
        </div>

        {/* ── Dashboard row: breed detection + dental age ───────────────── */}
        <div className="grid gap-4 lg:grid-cols-2 items-start">
        {/* ── INPUT 1: Image upload ─────────────────────────────────────── */}
        <div
          id="detection-input1"
          className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm min-w-0"
          style={{ border: '1px solid #ded8c8' }}
        >
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: '#6f5727' }}>1</div>
            <h3 className="font-semibold text-lg" style={{ color: '#4b4336' }}>{t('det.step1Title')}</h3>
          </div>

          {/* Drop zone */}
          {!preview ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              className="relative rounded-xl cursor-pointer transition-all duration-200 flex flex-col items-center justify-center py-8 px-4 text-center"
              style={{
                border: `2px dashed ${isDragging ? '#8c7135' : '#d8cdb5'}`,
                backgroundColor: isDragging ? '#f3efe4' : '#fafafa',
              }}
            >
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center mb-3" style={{ backgroundColor: '#eee7d7' }}>
                <Upload className="w-6 h-6" style={{ color: '#166634' }} />
              </div>
              <p className="font-semibold text-base" style={{ color: '#6f5727' }}>
                {isDragging ? t('upload.drop') : t('upload.click')}
              </p>
              <p className="text-sm text-gray-400 mt-2">{t('upload.formats')}</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={onFileChange}
              />
            </div>
          ) : (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #ded8c8' }}>
              <div className="relative">
                <img
                  src={preview}
                  alt={t('upload.alt')}
                  className="w-full max-h-56 object-contain bg-gray-50"
                />
                <button
                  onClick={clearImage}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center shadow-md transition-colors"
                  style={{ backgroundColor: 'rgba(0,0,0,0.55)', color: '#fff' }}
                  title={t('upload.remove')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-4 py-3 flex items-center gap-2" style={{ backgroundColor: '#f3efe4' }}>
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: '#8c7135' }} />
                <span className="text-xs text-gray-600 truncate">{image?.name}</span>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-3 mt-4">
            {preview && (
              <button
                onClick={clearImage}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
                style={{ backgroundColor: '#eee9dd', color: '#374151', border: '1px solid #ded8c8' }}
              >
                <X className="w-4 h-4" />
                {t('common.clear')}
              </button>
            )}
            <button
              onClick={analyzeBreed}
              disabled={!image || isAnalyzing}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: image && !isAnalyzing ? '#6f5727' : '#9ca3af', color: '#ffffff' }}
            >
              {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
              {isAnalyzing ? t('det.analyzing') : t('det.analyze')}
            </button>
          </div>

          {/* Error Message */}
          {imageError && (
            <div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-lg text-sm"
              style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {errorText(imageError)}
            </div>
          )}

          {/* ── Result card ── */}
          {isAnalyzing && (
            <div className="mt-5 rounded-xl p-5 flex items-center gap-4" style={{ backgroundColor: '#f3efe4', border: '1px solid #d8cdb5' }}>
              <Loader2 className="w-6 h-6 animate-spin flex-shrink-0" style={{ color: '#8c7135' }} />
              <div>
                <p className="font-medium text-base" style={{ color: '#6f5727' }}>{t('det.processing')}</p>
                <p className="text-sm text-gray-500 mt-1">{t('det.processingSub')}</p>
              </div>
            </div>
          )}

          {breedResult && !isAnalyzing && breedResult.isCattle === false && (
            <div className="mt-5 rounded-xl p-6 text-center" style={{ border: '1px solid #d8cdb5', backgroundColor: '#f3efe4' }}>
               <AlertCircle className="w-10 h-10 mx-auto mb-3" style={{ color: '#6f5727' }} />
               <h3 className="font-bold text-xl mb-2" style={{ color: '#4b4336' }}>{t('det.noCattleTitle')}</h3>
               <p className="text-base" style={{ color: '#6f5727' }}>{t('det.noCattleBody')}</p>
            </div>
          )}

          {breedResult && !isAnalyzing && breedResult.isCattle !== false && (
            <div className="mt-5 rounded-xl overflow-hidden shadow-sm" style={{ border: '1px solid #d8cdb5' }}>
              <div className="px-5 py-4 flex items-center gap-3 flex-wrap" style={{ backgroundColor: '#4b4336' }}>
                <span className="text-3xl">{breedResult.breed.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-xl leading-tight">{breedResult.breed.name}</p>
                  <p className="text-base" style={{ color: '#a18b5b' }}>{t(`type.${breedResult.breed.type}`)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className="flex items-center gap-1.5 px-4 py-2 rounded-full text-base font-bold"
                    style={{ backgroundColor: 'rgba(74,222,128,0.2)', color: '#c49b36' }}
                  >
                    {breedResult.isConfident ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    {t('det.confidence', { value: breedResult.confidence })}
                  </div>
                </div>
              </div>
              <div className="bg-white p-4">
                {!breedResult.isConfident && (
                  <p className="mb-4 flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm"
                    style={{ backgroundColor: '#fffbeb', color: '#92400e', border: '1px solid #fde68a' }}>
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {t('det.statusLow')}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Layers className="w-4 h-4 flex-shrink-0" style={{ color: '#8c7135' }} />
                    <span className="text-gray-500 text-sm">{t('det.animal')}</span>
                    <span className="font-medium text-gray-800 text-sm">{t(`type.${breedResult.breed.type}`)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="w-4 h-4 flex-shrink-0" style={{ color: '#8c7135' }} />
                    <span className="text-gray-500 text-sm">{t('det.origin')}</span>
                    <span className="font-medium text-gray-800 text-sm">{breedOrigin(breedResult.breed)}</span>
                  </div>
                </div>
                <p className="text-sm text-gray-600 mb-4 leading-relaxed">{breedDescription(breedResult.breed)}</p>

                {/* Top-5 predictions and Grad-CAM */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 mb-4">
                  {breedResult.top5.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold mb-3" style={{ color: '#374151' }}>{t('det.top5Title')}</p>
                      <ol className="space-y-2.5">
                        {breedResult.top5.map((item) => (
                          <li key={item.rank}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-gray-700">{item.rank}. {displayName(item.breed)}</span>
                              <span className="font-semibold" style={{ color: '#6f5727' }}>{item.confidence_percent}%</span>
                            </div>
                            <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: '#eee9dd' }}>
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.max(item.confidence_percent, 1)}%`, backgroundColor: item.rank === 1 ? '#6f5727' : '#c4b48f' }}
                              />
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {breedResult.gradcam && (
                    <div>
                      <p className="text-sm font-semibold mb-3 flex items-center gap-1.5" style={{ color: '#374151' }}>
                        <Flame className="w-4 h-4" style={{ color: '#c2410c' }} />
                        {t('det.gradcamTitle')}
                      </p>
                      <img
                        src={breedResult.gradcam}
                        alt={t('det.gradcamAlt')}
                        className="w-full max-h-56 object-contain rounded-lg bg-gray-50"
                        style={{ border: '1px solid #ded8c8' }}
                      />
                      <p className="text-xs text-gray-500 mt-2">{t('det.gradcamHint')}</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 pt-4" style={{ borderTop: '1px solid #eee9dd' }}>
                  <button
                    onClick={fetchMilkFromBreed}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                    style={{ backgroundColor: '#6f5727', color: '#ffffff' }}
                  >
                    <Droplets className="w-4 h-4" />
                    {t('det.checkMilk')}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => downloadBreedSummary({
                      name: breedResult.breed.name,
                      type: t(`type.${breedResult.breed.type}`),
                      origin: breedOrigin(breedResult.breed),
                      description: breedDescription(breedResult.breed),
                      confidence: breedResult.confidence,
                      top5: breedResult.top5,
                      gradcam: breedResult.gradcam,
                    })}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
                    style={{ backgroundColor: '#f3efe4', color: '#6f5727', border: '1px solid #d8cdb5' }}
                  >
                    <Download className="w-4 h-4" />
                    {t('det.downloadBreed')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Dental age estimation (Roboflow) ───────────────────────────── */}
        <AgeEstimationCard />
        </div>

        {/* ── INPUT 2: Manual form ────────────────────────────────────────── */}
        <div
          id="analysis"
          className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm mt-4"
          style={{ border: '1px solid #ded8c8' }}
        >
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: '#6f5727' }}>2</div>
            <h3 className="font-semibold text-lg" style={{ color: '#4b4336' }}>{t('milk.step2Title')}</h3>
          </div>
          <p className="text-sm text-gray-500 mb-4">
            {t('milk.body')}
          </p>

          <div className="grid grid-cols-2 gap-x-3 gap-y-3 lg:grid-cols-3 xl:grid-cols-4">
            {/* Animal type */}
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t('milk.animalType')}</label>
              <div className="flex gap-3">
                {['Cattle', 'Buffalo'].map((type) => (
                  <button
                    key={type}
                    onClick={() => handleFormChange('animalType', type)}
                    className="flex-1 py-2 rounded-lg text-sm font-medium transition-all border"
                    style={{
                      backgroundColor: form.animalType === type ? '#6f5727' : '#ffffff',
                      color: form.animalType === type ? '#ffffff' : '#374151',
                      borderColor: form.animalType === type ? '#6f5727' : '#ded8c8',
                    }}
                  >
                    {type === 'Cattle' ? '🐄' : '🐃'} {t(`type.${type}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Breed */}
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t('milk.breed')}</label>
              <div className="relative">
                <select
                  value={form.breed}
                  onChange={(e) => handleFormChange('breed', e.target.value)}
                  className="w-full appearance-none border rounded-lg px-3 py-2 text-sm pr-10 focus:outline-none focus:ring-2 bg-white"
                  style={{ borderColor: '#ded8c8', color: form.breed ? '#111827' : '#9ca3af' }}
                >
                  <option value="">{t('milk.selectBreed')}</option>
                  {formBreeds.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {/* Age */}
            <div>
              <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t('milk.age')}</label>
              <input
                type="number"
                min={0}
                value={form.Age_Months}
                onChange={(e) => handleFormChange('Age_Months', e.target.value)}
                placeholder={t('ph.eg', { value: 48 })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#ded8c8' }}
              />
            </div>

            {/* Body weight */}
            <div>
              <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t('milk.weight')}</label>
              <input
                type="number"
                min={100} max={900}
                value={form.Weight_kg}
                onChange={(e) => handleFormChange('Weight_kg', e.target.value)}
                placeholder={t('ph.eg', { value: 450 })}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: '#ded8c8' }}
              />
            </div>

            {/* Lactation stage */}
            <div>
              <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t('milk.lactation')}</label>
              <div className="relative">
                <select
                  value={form.Lactation_Stage}
                  onChange={(e) => handleFormChange('Lactation_Stage', e.target.value)}
                  className="w-full appearance-none border rounded-lg px-3 py-2 text-sm pr-10 focus:outline-none focus:ring-2 bg-white"
                  style={{ borderColor: '#ded8c8', color: form.Lactation_Stage ? '#111827' : '#9ca3af' }}
                >
                  {['Early', 'Mid', 'Late'].map((stage) => (
                    <option key={stage} value={stage}>{t(`milk.lact.${stage}`)}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {[
              ['Days_in_Milk', 'milk.daysInMilk', t('ph.eg', { value: 120 })],
              ['Feed_Quantity_kg', 'milk.feedQty', t('ph.eg', { value: 15 })],
              ['Water_Intake_L', 'milk.water', t('ph.eg', { value: 50 })],
              ['Grazing_Duration_hrs', 'milk.grazing', t('ph.default', { value: 4 })],
              ['Rumination_Time_hrs', 'milk.rumination', t('ph.default', { value: 8 })],
              ['Resting_Hours', 'milk.resting', t('ph.default', { value: 10 })],
              ['Housing_Score', 'milk.housing', t('ph.default', { value: 8 })],
              ['Previous_Week_Avg_Yield', 'milk.prevYield', t('ph.default', { value: 10 })],
              ['Body_Condition_Score', 'milk.bcs', t('ph.eg', { value: 3 })],
              ['Milking_Interval_hrs', 'milk.milkingInterval', t('ph.default', { value: 12 })],
            ].map(([field, labelKey, placeholder]) => (
              <div key={field}>
                <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t(labelKey)}</label>
                <input
                  type="number"
                  value={form[field]}
                  onChange={(e) => handleFormChange(field, e.target.value)}
                  placeholder={placeholder}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
                  style={{ borderColor: '#ded8c8' }}
                />
              </div>
            ))}

            <div>
              <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t('milk.feedType')}</label>
              <select
                value={form.Feed_Type}
                onChange={(e) => handleFormChange('Feed_Type', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
                style={{ borderColor: '#ded8c8' }}
              >
                {['Concentrates', 'Crop_Residues', 'Dry_Fodder', 'Green_Fodder', 'Hay', 'Mixed_Feed', 'Pasture_Grass', 'Silage'].map((value) => (
                  <option key={value} value={value}>{t(`feed.${value}`)}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold mb-1" style={{ color: '#374151' }}>{t('milk.season')}</label>
              <select
                value={form.Season}
                onChange={(e) => handleFormChange('Season', e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
                style={{ borderColor: '#ded8c8' }}
              >
                {['Autumn', 'Monsoon', 'Spring', 'Summer', 'Winter'].map((value) => (
                  <option key={value} value={value}>{t(`season.${value}`)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Error */}
          {formError && (
            <div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-lg text-sm"
              style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {errorText(formError)}
            </div>
          )}

          <button
            onClick={submitForm}
            className="mt-4 w-full sm:w-auto justify-center flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
            style={{ backgroundColor: '#6f5727', color: '#ffffff' }}
          >
            <Calculator className="w-4 h-4" />
            {t('milk.predict')}
            <BarChart3 className="w-4 h-4" />
          </button>
        </div>

        {/* ── Milk Output ─────────────────────────────────────────────────── */}
        <div ref={milkOutputRef}>
          {milkOutput && (
            <MilkOutputCard
              milkYield={milkOutput.milkYield}
              breed={milkOutput.breed}
              source={milkOutput.source}
              onClear={clearMilkOutput}
            />
          )}
        </div>

      </div>
    </section>
  )
}
