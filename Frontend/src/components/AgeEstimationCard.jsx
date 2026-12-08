import { useState, useRef } from 'react'
import { Upload, X, Hourglass, Loader2, AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { useLanguage } from '../i18n'

const API_URL = `${import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'}/api/age-estimation`
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

export default function AgeEstimationCard() {
  const { t } = useLanguage()
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const fileInputRef = useRef(null)

  const handleFile = (file) => {
    if (!file) return
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(t('err.invalidType'))
      return
    }
    setImage(file)
    setPreview(URL.createObjectURL(file))
    setResult(null)
    setError('')
  }

  const clearImage = () => {
    setImage(null)
    setPreview(null)
    setResult(null)
    setError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const analyzeAge = async () => {
    if (!image) return
    setIsAnalyzing(true)
    setResult(null)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', image)
      const response = await fetch(API_URL, { method: 'POST', body: formData })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || `Server responded with ${response.status}`)
      setResult(data)
    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? t('err.backendDown')
          : t('err.ageFailed', { msg: err.message }),
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  return (
    <div
      id="age-estimation"
      className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm min-w-0"
      style={{ border: '1px solid #ded8c8' }}
    >
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: '#6f5727' }}>
          <Hourglass className="w-4 h-4" />
        </div>
        <h3 className="font-semibold text-lg" style={{ color: '#4b4336' }}>{t('age.title')}</h3>
      </div>
      <p className="text-sm text-gray-500 mb-3">
        {t('age.body')}
      </p>

      {!preview ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFile(e.dataTransfer.files[0]) }}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          className="rounded-xl cursor-pointer transition-all duration-200 flex flex-col items-center justify-center py-8 px-4 text-center"
          style={{
            border: `2px dashed ${isDragging ? '#8c7135' : '#d8cdb5'}`,
            backgroundColor: isDragging ? '#f3efe4' : '#fafafa',
          }}
        >
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center mb-3" style={{ backgroundColor: '#eee7d7' }}>
            <Upload className="w-6 h-6" style={{ color: '#166634' }} />
          </div>
          <p className="font-semibold text-base" style={{ color: '#6f5727' }}>
            {isDragging ? t('upload.drop') : t('age.click')}
          </p>
          <p className="text-sm text-gray-400 mt-2">{t('upload.formats')}</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => handleFile(e.target.files[0])}
          />
        </div>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #ded8c8' }}>
          <div className="relative">
            <img
              src={result?.annotated_image || preview}
              alt={t('age.alt')}
              className="w-full max-h-56 object-contain bg-gray-50"
            />
            <button
              onClick={clearImage}
              className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center shadow-md"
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

      <div className="flex items-center gap-3 mt-4">
        {preview && (
          <button
            onClick={clearImage}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium"
            style={{ backgroundColor: '#eee9dd', color: '#374151', border: '1px solid #ded8c8' }}
          >
            <X className="w-4 h-4" />
            {t('common.clear')}
          </button>
        )}
        <button
          onClick={analyzeAge}
          // One Roboflow call per photo: re-enabled only when a new image is chosen (saves API quota).
          disabled={!image || isAnalyzing || !!result}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: image && !isAnalyzing && !result ? '#6f5727' : '#9ca3af', color: '#ffffff' }}
        >
          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Hourglass className="w-4 h-4" />}
          {isAnalyzing ? t('age.estimating') : t('age.estimate')}
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-lg text-sm"
          style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {isAnalyzing && (
        <div className="mt-5 rounded-xl p-5 flex items-center gap-4" style={{ backgroundColor: '#f3efe4', border: '1px solid #d8cdb5' }}>
          <Loader2 className="w-6 h-6 animate-spin flex-shrink-0" style={{ color: '#8c7135' }} />
          <p className="font-medium text-base" style={{ color: '#6f5727' }}>{t('age.sending')}</p>
        </div>
      )}

      {result && !isAnalyzing && !result.success && (
        <div className="mt-5 rounded-xl p-6 text-center" style={{ border: '1px solid #d8cdb5', backgroundColor: '#f3efe4' }}>
          <AlertCircle className="w-10 h-10 mx-auto mb-3" style={{ color: '#6f5727' }} />
          <h3 className="font-bold text-xl mb-2" style={{ color: '#4b4336' }}>
            {result.status === 'no_workflow_output' ? t('age.notReadyTitle') : t('age.noTeethTitle')}
          </h3>
          <p className="text-base" style={{ color: '#6f5727' }}>
            {result.status === 'no_workflow_output' ? t('age.notReadyBody') : t('age.noTeethBody')}
          </p>
        </div>
      )}

      {result && !isAnalyzing && result.success && (
        <div className="mt-5 rounded-xl overflow-hidden shadow-sm" style={{ border: '1px solid #d8cdb5' }}>
          <div className="px-5 py-4 flex items-center gap-3 flex-wrap" style={{ backgroundColor: '#4b4336' }}>
            <div className="flex-1 min-w-0">
              <p className="text-sm" style={{ color: '#a18b5b' }}>{t('age.categoryLabel')}</p>
              <p className="text-white font-bold text-xl leading-tight">{t('age.class', { name: result.predicted_class })}</p>
            </div>
            <div
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-base font-bold"
              style={{ backgroundColor: 'rgba(74,222,128,0.2)', color: '#c49b36' }}
            >
              <CheckCircle2 className="w-4 h-4" />
              {t('det.confidence', { value: result.confidence_percent })}
            </div>
          </div>
          <div className="bg-white p-4">
            <p className="text-sm font-semibold mb-2" style={{ color: '#374151' }}>
              {t('age.detections', { n: result.detections.length })}
            </p>
            <ul className="space-y-1 mb-4">
              {result.detections.slice(0, 5).map((d, i) => (
                <li key={i} className="flex justify-between text-sm text-gray-700">
                  <span>{t('age.class', { name: d.class })}</span>
                  <span className="font-medium">{d.confidence_percent}%</span>
                </li>
              ))}
            </ul>
            <p className="flex items-start gap-2 text-sm text-gray-500 pt-4" style={{ borderTop: '1px solid #eee9dd' }}>
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              {t('age.disclaimer', { source: result.model })}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
