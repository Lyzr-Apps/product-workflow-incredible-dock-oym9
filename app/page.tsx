'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import {
  FiUploadCloud,
  FiFileText,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiEdit3,
  FiSave,
  FiRefreshCw,
  FiGrid,
  FiList,
  FiSettings,
  FiChevronDown,
  FiChevronUp,
  FiChevronRight,
  FiX,
  FiPackage,
  FiTrendingUp,
  FiAlertCircle,
  FiSearch,
  FiActivity,
} from 'react-icons/fi'

// ─── Agent IDs ──────────────────────────────────────────────
const MANAGER_AGENT_ID = '6997eddcfe0e09a18f842337'
const STORE_UPLOADER_AGENT_ID = '6997eddc4f9c11788fc3be1e'

// ─── Types ──────────────────────────────────────────────────
interface Product {
  id: string
  sku: string
  product_name: string
  original_description: string
  enhanced_description: string
  tone: string
  length: string
  selected: boolean
  editing: boolean
  upload_status: 'idle' | 'pending' | 'success' | 'failed'
  amazon_status: string
  flipkart_status: string
  upload_message: string
}

interface JobRecord {
  id: string
  date: string
  fileName: string
  skuCount: number
  tone: string
  length: string
  summary: string
  products: Product[]
  uploadCompleted: boolean
  totalSuccess: number
  totalFailed: number
}

type ScreenType = 'dashboard' | 'review' | 'history' | 'settings'
type ToneType = 'professional' | 'casual' | 'persuasive' | 'luxury' | 'technical'
type LengthType = 'short' | 'medium' | 'long'

// ─── Agent Info ─────────────────────────────────────────────
const AGENTS = [
  { id: MANAGER_AGENT_ID, name: 'Product Enhancement Manager', purpose: 'Coordinates SKU extraction and description enhancement', direct: true },
  { id: '6997edc1198ee3dea8b19ae6', name: 'SKU Extractor Agent', purpose: 'Parses CSV/Excel to extract SKU-description pairs', direct: false },
  { id: '6997edc1849501fb4267fafa', name: 'Description Enhancer Agent', purpose: 'Rewrites descriptions with tone and length settings', direct: false },
  { id: STORE_UPLOADER_AGENT_ID, name: 'Store Uploader Agent', purpose: 'Uploads enhanced descriptions to Amazon & Flipkart', direct: true },
]

// ─── Sample Data ────────────────────────────────────────────
const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'sp-1', sku: 'SKU-001', product_name: 'ProSound Wireless Headphones',
    original_description: 'Wireless Bluetooth headphones with noise cancellation and 30-hour battery life',
    enhanced_description: 'Experience premium audio freedom with our ProSound Wireless Headphones. Featuring advanced active noise cancellation technology and an impressive 30-hour battery life, these Bluetooth headphones deliver crystal-clear sound whether you are commuting, working, or relaxing.',
    tone: 'professional', length: 'medium', selected: false, editing: false,
    upload_status: 'success', amazon_status: 'success', flipkart_status: 'success', upload_message: 'Successfully uploaded to both platforms.'
  },
  {
    id: 'sp-2', sku: 'SKU-002', product_name: 'EcoFlex Yoga Mat',
    original_description: 'Non-slip yoga mat made from natural rubber. 6mm thick with alignment lines.',
    enhanced_description: 'Transform your practice with the EcoFlex Yoga Mat, crafted from sustainably sourced natural rubber for unmatched grip and durability. The 6mm cushioned thickness protects joints while precision-etched alignment lines perfect your form every session.',
    tone: 'professional', length: 'medium', selected: false, editing: false,
    upload_status: 'success', amazon_status: 'success', flipkart_status: 'failed', upload_message: 'Amazon succeeded, Flipkart API timeout.'
  },
  {
    id: 'sp-3', sku: 'SKU-003', product_name: 'SmartBrew Coffee Maker',
    original_description: 'Programmable 12-cup coffee maker with thermal carafe and WiFi connectivity.',
    enhanced_description: 'Wake up to perfection with the SmartBrew Coffee Maker. This intelligent 12-cup brewer features a double-wall thermal carafe that keeps coffee hot for hours and WiFi connectivity that lets you start brewing from bed. Programmable schedules ensure your first cup is always ready.',
    tone: 'professional', length: 'medium', selected: false, editing: false,
    upload_status: 'failed', amazon_status: 'failed', flipkart_status: 'failed', upload_message: 'Authentication expired. Please retry.'
  },
  {
    id: 'sp-4', sku: 'SKU-004', product_name: 'ArcticShield Insulated Bottle',
    original_description: 'Double-wall vacuum insulated water bottle. 750ml. Keeps drinks cold 24hrs, hot 12hrs.',
    enhanced_description: 'The ArcticShield Insulated Bottle is engineered for peak performance with double-wall vacuum insulation. At a generous 750ml capacity, it keeps beverages ice-cold for a full 24 hours or piping hot for 12, making it the ultimate companion for any adventure.',
    tone: 'professional', length: 'medium', selected: false, editing: false,
    upload_status: 'idle', amazon_status: '', flipkart_status: '', upload_message: ''
  },
  {
    id: 'sp-5', sku: 'SKU-005', product_name: 'LumiGlow LED Desk Lamp',
    original_description: 'Adjustable LED desk lamp with USB charging port. 5 color temperatures.',
    enhanced_description: 'Illuminate your workspace with the LumiGlow LED Desk Lamp. Five adjustable color temperatures let you customize lighting for any task, while a built-in USB charging port keeps your devices powered. The sleek, adjustable arm provides precise light positioning.',
    tone: 'professional', length: 'medium', selected: false, editing: false,
    upload_status: 'pending', amazon_status: 'pending', flipkart_status: 'pending', upload_message: 'Upload in progress...'
  },
]

const SAMPLE_JOBS: JobRecord[] = [
  {
    id: 'job-1', date: '2026-02-19', fileName: 'electronics_catalog.csv', skuCount: 42,
    tone: 'professional', length: 'medium',
    summary: 'Processed 42 products with professional tone and medium length settings.',
    products: SAMPLE_PRODUCTS, uploadCompleted: true, totalSuccess: 38, totalFailed: 4,
  },
  {
    id: 'job-2', date: '2026-02-17', fileName: 'home_garden.xlsx', skuCount: 28,
    tone: 'luxury', length: 'long',
    summary: 'Processed 28 products with luxury tone and long length settings.',
    products: [], uploadCompleted: false, totalSuccess: 0, totalFailed: 0,
  },
  {
    id: 'job-3', date: '2026-02-15', fileName: 'sports_gear_q1.csv', skuCount: 15,
    tone: 'persuasive', length: 'short',
    summary: 'Processed 15 products with persuasive tone and short length settings.',
    products: [], uploadCompleted: true, totalSuccess: 15, totalFailed: 0,
  },
]

// ─── Safe response parsers ─────────────────────────────────
function parseManagerResponse(result: any): { products: Product[]; summary: string } {
  try {
    const data = result?.response?.result
    if (!data) return { products: [], summary: '' }
    const rawProducts = data?.products
    const summary = data?.summary ?? ''
    if (!Array.isArray(rawProducts)) return { products: [], summary }
    const products: Product[] = rawProducts.map((p: any, idx: number) => ({
      id: `p-${idx}-${(p?.sku ?? '').replace(/\s/g, '')}`,
      sku: p?.sku ?? '',
      product_name: p?.product_name ?? '',
      original_description: p?.original_description ?? '',
      enhanced_description: p?.enhanced_description ?? '',
      tone: p?.tone ?? '',
      length: p?.length ?? '',
      selected: false,
      editing: false,
      upload_status: 'idle' as const,
      amazon_status: '',
      flipkart_status: '',
      upload_message: '',
    }))
    return { products, summary }
  } catch {
    return { products: [], summary: '' }
  }
}

function parseUploaderResponse(result: any): {
  uploadResults: Array<{ sku: string; product_name: string; amazon_status: string; flipkart_status: string; message: string }>
  totalSuccess: string
  totalFailed: string
} {
  try {
    const data = result?.response?.result
    if (!data) return { uploadResults: [], totalSuccess: '0', totalFailed: '0' }
    const rawResults = data?.upload_results
    const totalSuccess = data?.total_success ?? '0'
    const totalFailed = data?.total_failed ?? '0'
    if (!Array.isArray(rawResults)) return { uploadResults: [], totalSuccess, totalFailed }
    const uploadResults = rawResults.map((r: any) => ({
      sku: r?.sku ?? '',
      product_name: r?.product_name ?? '',
      amazon_status: r?.amazon_status ?? '',
      flipkart_status: r?.flipkart_status ?? '',
      message: r?.message ?? '',
    }))
    return { uploadResults, totalSuccess, totalFailed }
  } catch {
    return { uploadResults: [], totalSuccess: '0', totalFailed: '0' }
  }
}

// ─── Markdown Renderer ──────────────────────────────────────
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── ErrorBoundary ──────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Status Badge ────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  if (!status || status === 'idle') return null
  const variants: Record<string, string> = {
    success: 'bg-green-100 text-green-800 border-green-300',
    failed: 'bg-red-100 text-red-800 border-red-300',
    pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    error: 'bg-red-100 text-red-800 border-red-300',
  }
  const icons: Record<string, React.ReactNode> = {
    success: <FiCheckCircle className="w-3 h-3" />,
    failed: <FiXCircle className="w-3 h-3" />,
    pending: <FiClock className="w-3 h-3" />,
    error: <FiAlertCircle className="w-3 h-3" />,
  }
  const cls = variants[status] ?? 'bg-muted text-muted-foreground border-border'
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {icons[status] ?? null}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )
}

// ─── Sidebar Navigation ─────────────────────────────────────
function SidebarNav({
  activeScreen,
  onNavigate,
}: {
  activeScreen: ScreenType
  onNavigate: (screen: ScreenType) => void
}) {
  const navItems: { key: ScreenType; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <FiGrid className="w-4 h-4" /> },
    { key: 'review', label: 'Review & Upload', icon: <FiList className="w-4 h-4" /> },
    { key: 'history', label: 'Job History', icon: <FiClock className="w-4 h-4" /> },
    { key: 'settings', label: 'Settings', icon: <FiSettings className="w-4 h-4" /> },
  ]
  return (
    <div className="w-64 min-h-screen bg-card border-r border-border/40 flex flex-col flex-shrink-0">
      <div className="p-6 border-b border-border/30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
            <FiPackage className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground font-serif">ProductSync</h1>
            <p className="text-[11px] text-muted-foreground tracking-wide uppercase">Enhancement Suite</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.key}
            onClick={() => onNavigate(item.key)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeScreen === item.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border/30">
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/50 text-xs text-muted-foreground">
          <FiTrendingUp className="w-3.5 h-3.5" />
          <span>4 agents connected</span>
        </div>
      </div>
    </div>
  )
}

// ─── File Dropzone ──────────────────────────────────────────
function FileDropzone({
  file,
  onFileDrop,
  onRemoveFile,
}: {
  file: File | null
  onFileDrop: (file: File) => void
  onRemoveFile: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const droppedFile = e.dataTransfer.files?.[0]
    if (droppedFile) onFileDrop(droppedFile)
  }, [onFileDrop])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setDragOver(false)
  }, [])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) onFileDrop(selected)
  }, [onFileDrop])

  if (file) {
    return (
      <div className="border-2 border-dashed border-primary/30 rounded-lg p-6 bg-primary/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <FiFileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{file.name}</p>
              <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onRemoveFile}>
            <FiX className="w-4 h-4" />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={() => inputRef.current?.click()}
      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all duration-200 ${dragOver ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border/50 hover:border-primary/40 hover:bg-secondary/30'}`}
    >
      <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleChange} className="hidden" />
      <FiUploadCloud className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground mb-1">Drop your CSV or Excel file here</p>
      <p className="text-xs text-muted-foreground">or click to browse. Supported: .csv, .xlsx, .xls</p>
    </div>
  )
}

// ─── Dashboard Screen ───────────────────────────────────────
function DashboardScreen({
  file,
  onFileDrop,
  onRemoveFile,
  tone,
  onToneChange,
  lengthSetting,
  onLengthChange,
  onExtractEnhance,
  isProcessing,
  progressValue,
  statusMessage,
  errorMessage,
  jobs,
  onNavigateToReview,
  sampleDataOn,
}: {
  file: File | null
  onFileDrop: (file: File) => void
  onRemoveFile: () => void
  tone: ToneType
  onToneChange: (t: ToneType) => void
  lengthSetting: LengthType
  onLengthChange: (l: LengthType) => void
  onExtractEnhance: () => void
  isProcessing: boolean
  progressValue: number
  statusMessage: string
  errorMessage: string
  jobs: JobRecord[]
  onNavigateToReview: () => void
  sampleDataOn: boolean
}) {
  const tones: ToneType[] = ['professional', 'casual', 'persuasive', 'luxury', 'technical']
  const lengths: LengthType[] = ['short', 'medium', 'long']

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold font-serif tracking-tight text-foreground">Dashboard</h2>
        <p className="text-sm text-muted-foreground mt-1">Upload your product catalog and enhance descriptions with AI</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-sm border-border/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <FiUploadCloud className="w-4 h-4 text-primary" />
                File Upload
              </CardTitle>
              <CardDescription className="text-xs">Upload your product catalog CSV or Excel file</CardDescription>
            </CardHeader>
            <CardContent>
              <FileDropzone file={file} onFileDrop={onFileDrop} onRemoveFile={onRemoveFile} />
            </CardContent>
          </Card>

          <Card className="shadow-sm border-border/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <FiSettings className="w-4 h-4 text-primary" />
                Enhancement Settings
              </CardTitle>
              <CardDescription className="text-xs">Configure how descriptions should be enhanced</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Tone</Label>
                <div className="flex flex-wrap gap-2">
                  {tones.map((t) => (
                    <button
                      key={t}
                      onClick={() => onToneChange(t)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 border ${tone === t ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'bg-secondary/50 text-secondary-foreground border-border/40 hover:bg-secondary'}`}
                    >
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <Separator className="bg-border/30" />
              <div>
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Length</Label>
                <div className="flex gap-2">
                  {lengths.map((l) => (
                    <button
                      key={l}
                      onClick={() => onLengthChange(l)}
                      className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 border ${lengthSetting === l ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'bg-secondary/50 text-secondary-foreground border-border/40 hover:bg-secondary'}`}
                    >
                      {l.charAt(0).toUpperCase() + l.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {errorMessage && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              {errorMessage}
            </div>
          )}

          {statusMessage && !isProcessing && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/5 border border-primary/20 text-foreground text-sm">
              <FiCheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
              {statusMessage}
            </div>
          )}

          {isProcessing && (
            <Card className="shadow-sm border-border/40">
              <CardContent className="py-5">
                <div className="flex items-center gap-3 mb-3">
                  <FiRefreshCw className="w-4 h-4 text-primary animate-spin" />
                  <span className="text-sm font-medium text-foreground">Processing your catalog...</span>
                </div>
                <Progress value={progressValue} className="h-2" />
                <p className="text-xs text-muted-foreground mt-2">
                  {statusMessage || 'Extracting SKUs and enhancing descriptions'}
                </p>
              </CardContent>
            </Card>
          )}

          <Button
            onClick={onExtractEnhance}
            disabled={!file || isProcessing}
            className="w-full h-12 text-sm font-semibold shadow-sm"
            size="lg"
          >
            {isProcessing ? (
              <span className="flex items-center gap-2">
                <FiRefreshCw className="w-4 h-4 animate-spin" />
                Processing...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <FiTrendingUp className="w-4 h-4" />
                Extract & Enhance
              </span>
            )}
          </Button>
        </div>

        <div className="space-y-6">
          <Card className="shadow-sm border-border/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <FiClock className="w-4 h-4 text-primary" />
                Recent Jobs
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {jobs.length === 0 && !sampleDataOn ? (
                <p className="text-xs text-muted-foreground text-center py-4">No jobs yet. Upload a file to get started.</p>
              ) : (
                (sampleDataOn ? SAMPLE_JOBS : jobs).slice(0, 5).map((job) => (
                  <div key={job.id} className="p-3 rounded-lg bg-secondary/30 border border-border/20 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-foreground truncate max-w-[140px]">{job.fileName}</p>
                      <Badge variant="secondary" className="text-[10px]">{job.skuCount} SKUs</Badge>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span>{job.date}</span>
                      <span className="text-border">|</span>
                      <span className="capitalize">{job.tone}</span>
                    </div>
                    {job.uploadCompleted && (
                      <div className="flex gap-2">
                        {job.totalSuccess > 0 && <StatusBadge status="success" />}
                        {job.totalFailed > 0 && <StatusBadge status="failed" />}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {(sampleDataOn || jobs.length > 0) && (
            <Button variant="outline" className="w-full text-xs" onClick={onNavigateToReview}>
              <FiChevronRight className="w-3 h-3 mr-1" />
              View Latest Results
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Review & Upload Screen ─────────────────────────────────
function ReviewScreen({
  products,
  onUpdateProduct,
  onToggleSelect,
  onToggleSelectAll,
  onToggleEdit,
  onUploadToStores,
  isUploading,
  uploadProgress,
  uploadStatusMessage,
  uploadErrorMessage,
  selectedStores,
  onToggleStore,
  searchQuery,
  onSearchChange,
  sampleDataOn,
}: {
  products: Product[]
  onUpdateProduct: (id: string, field: string, value: string) => void
  onToggleSelect: (id: string) => void
  onToggleSelectAll: () => void
  onToggleEdit: (id: string) => void
  onUploadToStores: () => void
  isUploading: boolean
  uploadProgress: number
  uploadStatusMessage: string
  uploadErrorMessage: string
  selectedStores: string[]
  onToggleStore: (store: string) => void
  searchQuery: string
  onSearchChange: (q: string) => void
  sampleDataOn: boolean
}) {
  const displayProducts = sampleDataOn && products.length === 0 ? SAMPLE_PRODUCTS : products
  const filteredProducts = displayProducts.filter((p) => {
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return (p.sku?.toLowerCase() ?? '').includes(q) || (p.product_name?.toLowerCase() ?? '').includes(q)
  })
  const allSelected = filteredProducts.length > 0 && filteredProducts.every((p) => p.selected)
  const selectedCount = filteredProducts.filter((p) => p.selected).length

  if (displayProducts.length === 0) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold font-serif tracking-tight text-foreground">Review & Upload</h2>
        <Card className="shadow-sm border-border/40">
          <CardContent className="py-16 text-center">
            <FiFileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No Products to Review</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">Upload a product catalog on the Dashboard and run Extract & Enhance to see results here.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold font-serif tracking-tight text-foreground">Review & Upload</h2>
          <p className="text-sm text-muted-foreground mt-1">{displayProducts.length} enhanced descriptions ready for review</p>
        </div>
        <Badge variant="outline" className="text-xs">{selectedCount} selected</Badge>
      </div>

      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <FiSearch className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by SKU or product name..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 text-sm bg-card"
          />
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Stores:</Label>
            {['Amazon', 'Flipkart'].map((store) => (
              <button
                key={store}
                onClick={() => onToggleStore(store)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${selectedStores.includes(store) ? 'bg-primary text-primary-foreground border-primary' : 'bg-secondary/50 text-secondary-foreground border-border/40 hover:bg-secondary'}`}
              >
                {store}
              </button>
            ))}
          </div>
          <Button
            onClick={onUploadToStores}
            disabled={selectedCount === 0 || selectedStores.length === 0 || isUploading}
            size="sm"
            className="text-xs font-semibold"
          >
            {isUploading ? (
              <span className="flex items-center gap-1.5">
                <FiRefreshCw className="w-3 h-3 animate-spin" />
                Uploading...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <FiUploadCloud className="w-3 h-3" />
                Upload to Stores
              </span>
            )}
          </Button>
        </div>
      </div>

      {isUploading && (
        <Card className="shadow-sm border-border/40">
          <CardContent className="py-4">
            <div className="flex items-center gap-3 mb-2">
              <FiRefreshCw className="w-4 h-4 text-primary animate-spin" />
              <span className="text-sm font-medium">Uploading to {selectedStores.join(' & ')}...</span>
            </div>
            <Progress value={uploadProgress} className="h-2" />
          </CardContent>
        </Card>
      )}

      {uploadErrorMessage && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
          {uploadErrorMessage}
        </div>
      )}

      {uploadStatusMessage && !isUploading && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">
          <FiCheckCircle className="w-4 h-4 flex-shrink-0" />
          {uploadStatusMessage}
        </div>
      )}

      <Card className="shadow-sm border-border/40 overflow-hidden">
        <ScrollArea className="w-full">
          <div className="min-w-[940px]">
            <div className="grid grid-cols-[40px_90px_140px_1fr_1fr_120px_70px] gap-3 border-b border-border/40 bg-secondary/30 px-4 py-3 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              <div className="flex items-center">
                <Checkbox checked={allSelected} onCheckedChange={onToggleSelectAll} />
              </div>
              <div>SKU</div>
              <div>Product</div>
              <div>Original Description</div>
              <div>Enhanced Description</div>
              <div>Upload Status</div>
              <div>Actions</div>
            </div>
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                className="grid grid-cols-[40px_90px_140px_1fr_1fr_120px_70px] gap-3 border-b border-border/20 px-4 py-3 items-start hover:bg-secondary/10 transition-colors"
              >
                <div className="flex items-center pt-0.5">
                  <Checkbox checked={product.selected} onCheckedChange={() => onToggleSelect(product.id)} />
                </div>
                <div className="text-xs font-mono font-medium text-foreground pt-0.5">{product.sku}</div>
                <div className="text-xs text-foreground pr-1 pt-0.5 font-medium">{product.product_name}</div>
                <div className="text-xs text-muted-foreground pr-2 leading-relaxed pt-0.5">{product.original_description}</div>
                <div className="pr-2">
                  {product.editing ? (
                    <Textarea
                      value={product.enhanced_description}
                      onChange={(e) => onUpdateProduct(product.id, 'enhanced_description', e.target.value)}
                      rows={4}
                      className="text-xs bg-card resize-none"
                    />
                  ) : (
                    <p className="text-xs text-foreground leading-relaxed pt-0.5">{product.enhanced_description}</p>
                  )}
                </div>
                <div className="pt-0.5 space-y-1">
                  {product.upload_status !== 'idle' ? (
                    <>
                      {product.amazon_status && (
                        <div className="flex items-center gap-1">
                          <span className="text-[9px] text-muted-foreground w-7">AMZ</span>
                          <StatusBadge status={product.amazon_status} />
                        </div>
                      )}
                      {product.flipkart_status && (
                        <div className="flex items-center gap-1">
                          <span className="text-[9px] text-muted-foreground w-7">FK</span>
                          <StatusBadge status={product.flipkart_status} />
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] text-muted-foreground">Not uploaded</span>
                  )}
                </div>
                <div className="flex items-center gap-1 pt-0.5">
                  <Button variant="ghost" size="sm" onClick={() => onToggleEdit(product.id)} className="h-7 w-7 p-0">
                    {product.editing ? <FiSave className="w-3.5 h-3.5 text-primary" /> : <FiEdit3 className="w-3.5 h-3.5" />}
                  </Button>
                  {product.upload_status === 'failed' && (
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Retry upload">
                      <FiRefreshCw className="w-3.5 h-3.5 text-destructive" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </Card>
    </div>
  )
}

// ─── Job History Screen ──────────────────────────────────────
function HistoryScreen({
  jobs,
  sampleDataOn,
}: {
  jobs: JobRecord[]
  sampleDataOn: boolean
}) {
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null)
  const displayJobs = sampleDataOn ? SAMPLE_JOBS : jobs

  if (displayJobs.length === 0) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold font-serif tracking-tight text-foreground">Job History</h2>
        <Card className="shadow-sm border-border/40">
          <CardContent className="py-16 text-center">
            <FiClock className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No Job History</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">Completed enhancement and upload jobs will appear here. Start by uploading a product catalog.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold font-serif tracking-tight text-foreground">Job History</h2>
        <p className="text-sm text-muted-foreground mt-1">{displayJobs.length} completed jobs</p>
      </div>
      <div className="space-y-4">
        {displayJobs.map((job) => (
          <Card key={job.id} className="shadow-sm border-border/40 overflow-hidden">
            <div
              className="flex items-center justify-between p-5 cursor-pointer hover:bg-secondary/10 transition-colors"
              onClick={() => setExpandedJobId(expandedJobId === job.id ? null : job.id)}
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <FiFileText className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{job.fileName}</p>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className="text-xs text-muted-foreground">{job.date}</span>
                    <Badge variant="secondary" className="text-[10px]">{job.skuCount} SKUs</Badge>
                    <Badge variant="outline" className="text-[10px] capitalize">{job.tone}</Badge>
                    <Badge variant="outline" className="text-[10px] capitalize">{job.length}</Badge>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {job.uploadCompleted && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="flex items-center gap-1 text-green-700">
                      <FiCheckCircle className="w-3 h-3" /> {job.totalSuccess} succeeded
                    </span>
                    {job.totalFailed > 0 && (
                      <span className="flex items-center gap-1 text-red-600">
                        <FiXCircle className="w-3 h-3" /> {job.totalFailed} failed
                      </span>
                    )}
                  </div>
                )}
                {!job.uploadCompleted && (
                  <Badge variant="secondary" className="text-[10px]">Enhancement Only</Badge>
                )}
                {expandedJobId === job.id ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
              </div>
            </div>
            {expandedJobId === job.id && (
              <div className="border-t border-border/30">
                <div className="p-5 bg-secondary/10">
                  <div className="mb-4">{renderMarkdown(job.summary)}</div>
                  {Array.isArray(job.products) && job.products.length > 0 ? (
                    <ScrollArea className="w-full">
                      <div className="min-w-[700px]">
                        <div className="grid grid-cols-[90px_140px_1fr_1fr_120px] gap-3 border-b border-border/30 pb-2 mb-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          <div>SKU</div>
                          <div>Product</div>
                          <div>Original</div>
                          <div>Enhanced</div>
                          <div>Upload Status</div>
                        </div>
                        {job.products.map((p) => (
                          <div key={p.id} className="grid grid-cols-[90px_140px_1fr_1fr_120px] gap-3 border-b border-border/10 py-2.5 items-start">
                            <div className="text-xs font-mono text-foreground">{p.sku}</div>
                            <div className="text-xs text-foreground font-medium">{p.product_name}</div>
                            <div className="text-xs text-muted-foreground pr-2 leading-relaxed">{p.original_description}</div>
                            <div className="text-xs text-foreground pr-2 leading-relaxed">{p.enhanced_description}</div>
                            <div className="space-y-1">
                              {p.upload_status !== 'idle' ? (
                                <>
                                  {p.amazon_status && (
                                    <div className="flex items-center gap-1">
                                      <span className="text-[9px] text-muted-foreground w-7">AMZ</span>
                                      <StatusBadge status={p.amazon_status} />
                                    </div>
                                  )}
                                  {p.flipkart_status && (
                                    <div className="flex items-center gap-1">
                                      <span className="text-[9px] text-muted-foreground w-7">FK</span>
                                      <StatusBadge status={p.flipkart_status} />
                                    </div>
                                  )}
                                </>
                              ) : (
                                <span className="text-[10px] text-muted-foreground">--</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center py-4">Product details not available for this job.</p>
                  )}
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  )
}

// ─── Settings Screen ─────────────────────────────────────────
function SettingsScreen({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold font-serif tracking-tight text-foreground">Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Agent configuration and system status</p>
      </div>

      <Card className="shadow-sm border-border/40">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <FiActivity className="w-4 h-4 text-primary" />
            Connected Agents
          </CardTitle>
          <CardDescription className="text-xs">Agents powering this application</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {AGENTS.map((agent) => (
            <div key={agent.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/20 border border-border/20">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
                <div>
                  <p className="text-sm font-medium text-foreground">{agent.name}</p>
                  <p className="text-xs text-muted-foreground">{agent.purpose}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {agent.direct ? (
                  <Badge variant="secondary" className="text-[10px]">Direct Call</Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">Sub-agent</Badge>
                )}
                {activeAgentId === agent.id && (
                  <Badge className="text-[10px] bg-yellow-100 text-yellow-800 border-yellow-300">Active</Badge>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-sm border-border/40">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Default Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-muted-foreground">Default Tone</Label>
              <p className="text-sm font-medium text-foreground mt-0.5">Professional</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Default Length</Label>
              <p className="text-sm font-medium text-foreground mt-0.5">Medium</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Supported File Formats</Label>
              <p className="text-sm font-medium text-foreground mt-0.5">CSV, XLSX, XLS</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Supported Stores</Label>
              <p className="text-sm font-medium text-foreground mt-0.5">Amazon, Flipkart</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────────
export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<ScreenType>('dashboard')

  // Sample data toggle
  const [sampleDataOn, setSampleDataOn] = useState(false)

  // File upload state
  const [file, setFile] = useState<File | null>(null)

  // Enhancement settings
  const [tone, setTone] = useState<ToneType>('professional')
  const [lengthSetting, setLengthSetting] = useState<LengthType>('medium')

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false)
  const [progressValue, setProgressValue] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Products state
  const [products, setProducts] = useState<Product[]>([])
  const [enhancementSummary, setEnhancementSummary] = useState('')

  // Upload state
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStatusMessage, setUploadStatusMessage] = useState('')
  const [uploadErrorMessage, setUploadErrorMessage] = useState('')
  const [selectedStores, setSelectedStores] = useState<string[]>(['Amazon', 'Flipkart'])
  const [searchQuery, setSearchQuery] = useState('')

  // Job history
  const [jobs, setJobs] = useState<JobRecord[]>([])

  // Progress timer ref
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Clear progress interval
  const clearProgressInterval = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current)
      progressIntervalRef.current = null
    }
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => clearProgressInterval()
  }, [clearProgressInterval])

  // ─── Extract & Enhance Handler ───────────────────────────
  const handleExtractEnhance = useCallback(async () => {
    if (!file) return

    setIsProcessing(true)
    setProgressValue(0)
    setStatusMessage('')
    setErrorMessage('')
    setActiveAgentId(MANAGER_AGENT_ID)

    // Progress simulation
    clearProgressInterval()
    progressIntervalRef.current = setInterval(() => {
      setProgressValue((prev) => {
        if (prev >= 90) return prev
        return prev + Math.random() * 8
      })
    }, 600)

    try {
      // Step 1: Upload file
      setStatusMessage('Uploading file...')
      const uploadResult = await uploadFiles(file)
      if (!uploadResult?.success || !Array.isArray(uploadResult?.asset_ids) || uploadResult.asset_ids.length === 0) {
        throw new Error(uploadResult?.error ?? 'File upload failed. Please try again.')
      }

      const assetIds = uploadResult.asset_ids

      // Step 2: Call Manager Agent
      setStatusMessage('Extracting SKUs and enhancing descriptions...')
      setProgressValue(40)
      const message = `Please extract SKUs and enhance descriptions from the uploaded file. Use tone: ${tone} and length: ${lengthSetting}.`
      const result = await callAIAgent(message, MANAGER_AGENT_ID, { assets: assetIds })

      clearProgressInterval()
      setProgressValue(100)

      if (result?.success) {
        const parsed = parseManagerResponse(result)
        if (parsed.products.length > 0) {
          setProducts(parsed.products)
          setEnhancementSummary(parsed.summary)
          setStatusMessage(`Successfully enhanced ${parsed.products.length} products!`)

          // Save to job history
          const newJob: JobRecord = {
            id: `job-${Date.now()}`,
            date: new Date().toISOString().split('T')[0],
            fileName: file.name,
            skuCount: parsed.products.length,
            tone,
            length: lengthSetting,
            summary: parsed.summary,
            products: parsed.products,
            uploadCompleted: false,
            totalSuccess: 0,
            totalFailed: 0,
          }
          setJobs((prev) => [newJob, ...prev])

          // Navigate to review after a brief delay
          setTimeout(() => setActiveScreen('review'), 1200)
        } else {
          setErrorMessage('No products found in the response. Check your file format.')
        }
      } else {
        setErrorMessage(result?.error ?? 'Enhancement failed. Please try again.')
      }
    } catch (err: any) {
      clearProgressInterval()
      setErrorMessage(err?.message ?? 'An unexpected error occurred.')
    } finally {
      setIsProcessing(false)
      setActiveAgentId(null)
    }
  }, [file, tone, lengthSetting, clearProgressInterval])

  // ─── Upload to Stores Handler ─────────────────────────────
  const handleUploadToStores = useCallback(async () => {
    const selectedProducts = products.filter((p) => p.selected)
    if (selectedProducts.length === 0 || selectedStores.length === 0) return

    setIsUploading(true)
    setUploadProgress(0)
    setUploadStatusMessage('')
    setUploadErrorMessage('')
    setActiveAgentId(STORE_UPLOADER_AGENT_ID)

    // Mark selected as pending
    setProducts((prev) => prev.map((p) => {
      if (p.selected) {
        return {
          ...p,
          upload_status: 'pending' as const,
          amazon_status: selectedStores.includes('Amazon') ? 'pending' : '',
          flipkart_status: selectedStores.includes('Flipkart') ? 'pending' : '',
          upload_message: 'Uploading...',
        }
      }
      return p
    }))

    // Progress simulation
    clearProgressInterval()
    progressIntervalRef.current = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 90) return prev
        return prev + Math.random() * 10
      })
    }, 500)

    try {
      const productData = selectedProducts.map((p) => ({
        sku: p.sku,
        product_name: p.product_name,
        enhanced_description: p.enhanced_description,
      }))

      const message = `Upload the following enhanced product descriptions to ${selectedStores.join(' and ')}:\n${JSON.stringify(productData)}`
      const result = await callAIAgent(message, STORE_UPLOADER_AGENT_ID)

      clearProgressInterval()
      setUploadProgress(100)

      if (result?.success) {
        const parsed = parseUploaderResponse(result)
        const { uploadResults, totalSuccess, totalFailed } = parsed

        // Update product statuses
        setProducts((prev) => prev.map((p) => {
          if (!p.selected) return p
          const uploadMatch = Array.isArray(uploadResults)
            ? uploadResults.find((ur) => ur.sku === p.sku)
            : undefined

          if (uploadMatch) {
            const amazonSt = uploadMatch.amazon_status || ''
            const flipkartSt = uploadMatch.flipkart_status || ''
            const overallStatus = (amazonSt === 'failed' || flipkartSt === 'failed') ? 'failed' as const : 'success' as const
            return {
              ...p,
              upload_status: overallStatus,
              amazon_status: amazonSt,
              flipkart_status: flipkartSt,
              upload_message: uploadMatch.message || '',
            }
          }
          return { ...p, upload_status: 'success' as const, upload_message: 'Uploaded successfully.' }
        }))

        setUploadStatusMessage(`${totalSuccess} succeeded, ${totalFailed} failed`)

        // Update latest job
        setJobs((prev) => {
          if (prev.length === 0) return prev
          const updated = [...prev]
          const currentProducts = products
          updated[0] = {
            ...updated[0],
            uploadCompleted: true,
            totalSuccess: parseInt(totalSuccess, 10) || 0,
            totalFailed: parseInt(totalFailed, 10) || 0,
            products: currentProducts.map((p) => {
              const uploadMatch = Array.isArray(uploadResults)
                ? uploadResults.find((ur) => ur.sku === p.sku)
                : undefined
              if (uploadMatch) {
                return {
                  ...p,
                  upload_status: (uploadMatch.amazon_status === 'failed' || uploadMatch.flipkart_status === 'failed') ? 'failed' as const : 'success' as const,
                  amazon_status: uploadMatch.amazon_status || '',
                  flipkart_status: uploadMatch.flipkart_status || '',
                  upload_message: uploadMatch.message || '',
                }
              }
              return p
            }),
          }
          return updated
        })
      } else {
        setUploadErrorMessage(result?.error ?? 'Upload failed. Please try again.')
        // Mark as failed
        setProducts((prev) => prev.map((p) => {
          if (p.selected) {
            return { ...p, upload_status: 'failed' as const, upload_message: 'Upload failed.' }
          }
          return p
        }))
      }
    } catch (err: any) {
      clearProgressInterval()
      setUploadErrorMessage(err?.message ?? 'An unexpected error occurred during upload.')
      setProducts((prev) => prev.map((p) => {
        if (p.selected) {
          return { ...p, upload_status: 'failed' as const, upload_message: 'Upload failed.' }
        }
        return p
      }))
    } finally {
      setIsUploading(false)
      setActiveAgentId(null)
    }
  }, [products, selectedStores, clearProgressInterval])

  // ─── Product Handlers ─────────────────────────────────────
  const handleUpdateProduct = useCallback((id: string, field: string, value: string) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)))
  }, [])

  const handleToggleSelect = useCallback((id: string) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p)))
  }, [])

  const handleToggleSelectAll = useCallback(() => {
    setProducts((prev) => {
      const allSelected = prev.every((p) => p.selected)
      return prev.map((p) => ({ ...p, selected: !allSelected }))
    })
  }, [])

  const handleToggleEdit = useCallback((id: string) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, editing: !p.editing } : p)))
  }, [])

  const handleToggleStore = useCallback((store: string) => {
    setSelectedStores((prev) =>
      prev.includes(store) ? prev.filter((s) => s !== store) : [...prev, store]
    )
  }, [])

  const handleFileDrop = useCallback((f: File) => {
    setFile(f)
    setErrorMessage('')
    setStatusMessage('')
  }, [])

  const handleRemoveFile = useCallback(() => {
    setFile(null)
    setErrorMessage('')
    setStatusMessage('')
  }, [])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        <SidebarNav activeScreen={activeScreen} onNavigate={setActiveScreen} />

        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Header */}
          <header className="h-14 border-b border-border/30 bg-card/80 flex items-center justify-between px-6 flex-shrink-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-medium text-foreground capitalize">
                {activeScreen === 'review' ? 'Review & Upload' : activeScreen === 'history' ? 'Job History' : activeScreen}
              </h2>
              {activeAgentId && (
                <Badge variant="outline" className="text-[10px] border-yellow-400 text-yellow-700 bg-yellow-50">
                  <FiActivity className="w-2.5 h-2.5 mr-1 animate-pulse" />
                  Agent Active
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch id="sample-toggle" checked={sampleDataOn} onCheckedChange={setSampleDataOn} />
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto p-6 lg:p-8">
            {activeScreen === 'dashboard' && (
              <DashboardScreen
                file={file}
                onFileDrop={handleFileDrop}
                onRemoveFile={handleRemoveFile}
                tone={tone}
                onToneChange={setTone}
                lengthSetting={lengthSetting}
                onLengthChange={setLengthSetting}
                onExtractEnhance={handleExtractEnhance}
                isProcessing={isProcessing}
                progressValue={progressValue}
                statusMessage={statusMessage}
                errorMessage={errorMessage}
                jobs={jobs}
                onNavigateToReview={() => setActiveScreen('review')}
                sampleDataOn={sampleDataOn}
              />
            )}
            {activeScreen === 'review' && (
              <ReviewScreen
                products={products}
                onUpdateProduct={handleUpdateProduct}
                onToggleSelect={handleToggleSelect}
                onToggleSelectAll={handleToggleSelectAll}
                onToggleEdit={handleToggleEdit}
                onUploadToStores={handleUploadToStores}
                isUploading={isUploading}
                uploadProgress={uploadProgress}
                uploadStatusMessage={uploadStatusMessage}
                uploadErrorMessage={uploadErrorMessage}
                selectedStores={selectedStores}
                onToggleStore={handleToggleStore}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                sampleDataOn={sampleDataOn}
              />
            )}
            {activeScreen === 'history' && (
              <HistoryScreen jobs={jobs} sampleDataOn={sampleDataOn} />
            )}
            {activeScreen === 'settings' && (
              <SettingsScreen activeAgentId={activeAgentId} />
            )}
          </main>

          {/* Agent Activity Footer */}
          <footer className="h-10 border-t border-border/30 bg-card/80 px-6 flex items-center justify-between text-[10px] text-muted-foreground flex-shrink-0">
            <div className="flex items-center gap-4">
              {AGENTS.filter((a) => a.direct).map((agent) => (
                <div key={agent.id} className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${activeAgentId === agent.id ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
                  <span>{agent.name}</span>
                </div>
              ))}
            </div>
            <span>ProductSync Enhancement Suite</span>
          </footer>
        </div>
      </div>
    </ErrorBoundary>
  )
}
