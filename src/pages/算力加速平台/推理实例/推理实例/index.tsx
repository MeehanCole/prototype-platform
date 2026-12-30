/**
 * 算力加速平台-推理实例 - 推理实例 (按素材 1:1 还原)
 * 单入口: 统一外壳 (顶栏 + 左侧三级导航) + 推理实例列表 (内部/外部推理实例 Tab + 卡片网格 + 分页)
 * 外壳复用 src/lib/platform-shell，导航层级与设计素材一致：模型服务 → 推理服务 → 推理实例
 */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Building2, Check, CirclePlay, CirclePlus, CircleStop, Copy, Cpu, Link2, RefreshCw, Search, SquarePen, Trash2, TriangleAlert, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { AppShell, DeferredLabel, MetricModeLabel, StatusBadge } from './_shared'
import { DocPanel, DocProvider, FEATURES, NewTag } from './feature-tags'
import { CreateInferenceService, NATIVE_CMD_TEMPLATES, type KtOffloadConfig } from './CreateInferenceService'
import { TemplatePreviewModal } from './ConfigImportModal'
import { OFFICIAL_TEMPLATES, type DeployTemplate } from './config-import'
import { CreateExternalService } from './CreateExternalService'
import type { ExternalServicePayload } from './CreateExternalService'
import { ServiceDetail } from './ServiceDetail'
import { ExternalServiceDetail } from './ExternalServiceDetail'
import type { DetailService } from './ServiceDetail'
import { cn } from '@/lib/utils'
import { listInferenceCandidates, type SelectedImage } from '@/pages/算力加速平台/基础资源/镜像管理/catalog'

type Status = 'off' | 'running'
type TabKey = 'internal' | 'external' | 'template'

/** 列表卡片统一外壳：通体纯白 + 轻投影，底部操作区用内缩分割线 */
const CARD_SHELL =
  'flex flex-col rounded-[6px] border border-[#e5e7eb] bg-white px-4 pb-3 pt-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-[1px] hover:border-[#c9d8ff] hover:shadow-[0_6px_18px_rgba(15,23,42,0.10)]'

/** 弹性配置（详情页展示用） */
export interface ElasticDetail {
  mode: '常规模式' | 'Serverless 模式' | '指标模式'
  /** 指标模式: 指标来源 */
  source?: '内置指标' | '自定义 PromQL'
  /** 指标模式(内置): 条件列表 + 连接关系 */
  conditions?: { text: string }[]
  join?: 'and' | 'or'
  agg?: string
  /** 指标模式(自定义): 表达式 */
  expr?: string
  /** 常规模式: 固定副本数 */
  replicas?: string
  /** 自动扩缩模式: 副本下限/上限 */
  minReplicas?: string
  maxReplicas?: string
  /** Serverless 参数 */
  targetRequests?: string
  maxRequests?: string
  /** 窗口 */
  shrinkWindow?: string
}

interface InferenceService {
  id: string
  name: string
  status: Status
  servingId: string
  replicas: string
  /** 部署场景：中心场景 / 边缘场景 */
  scene?: '中心场景' | '边缘场景'
  /** 部署模式：分布式部署（Ray）/ 简易部署（K8s Deployment） */
  runtimeMode?: '分布式部署' | '简易部署'
  /** 简易部署：写入 Deployment 容器的启动脚本 */
  startupCommand?: string
  /** 分布式部署：配置文件（YAML 键值） */
  configYaml?: string
  /** 分布式部署：Head / Worker 环境变量 */
  headEnvs?: { key: string; value: string }[]
  workerEnvs?: { key: string; value: string }[]
  /** 分布式部署：KTransformer 显存卸载配置 */
  ktOffload?: KtOffloadConfig
  /** KTransformer：量化类型 */
  ktQuantType?: string
  /** KTransformer：GPU / CPU 模型文件 */
  gpuModel?: string
  cpuModel?: string
  /** 创建时套用的部署模板名（仅作回显） */
  templateName?: string
  model: string
  modelBranch: string
  framework: string
  /** 实例使用的推理镜像 */
  image?: SelectedImage
  /** 所选规格的系统架构 */
  specArch?: 'amd64' | 'arm64'
  pool: string
  deployMode: string
  tensorParallel: string
  elasticMode: string
  modelReplicas: string
  spec: string
  network: string
  priority: string
  creator: string
}

/**
 * 历史实例的默认推理镜像：按框架取官方镜像中「英伟达 + amd64」的最新版本，
 * 保证存量卡片进入详情页时也能演示镜像信息分区。
 */
function defaultImageOf(framework: string): SelectedImage | undefined {
  const candidate = listInferenceCandidates('official', { framework, vendor: '英伟达', arch: 'amd64' })[0]
  if (!candidate) return undefined
  return {
    source: 'official',
    mirrorId: candidate.mirrorId,
    name: candidate.name,
    tag: candidate.tag,
    address: candidate.address,
    arch: candidate.arch,
    vendor: candidate.vendor,
    framework: candidate.framework,
  }
}

const SERVICES: InferenceService[] = [
  {
    id: 'svc-1',
    name: 'test',
    status: 'off',
    servingId: 'serving-vlwth97k',
    replicas: '0/0',
    model: '官方 Qwen3.5-35B-A3B',
    modelBranch: '-',
    framework: 'vLLM',
    image: defaultImageOf('vLLM'),
    pool: 'nv-h100-gpu（nv-zhanghu-ces...',
    deployMode: '默认并行',
    tensorParallel: 'TP 1',
    elasticMode: '常规模式',
    modelReplicas: '1',
    spec: 'Nvidia H100.vGPU（1631M）*1,CPU 4核...',
    network: '无',
    priority: '低',
    creator: 'admin',
  },
  {
    id: 'svc-2',
    name: 'moe模型hang验证',
    status: 'off',
    servingId: 'serving-v67lcvg',
    replicas: '0/0',
    model: '官方 Qwen3.5-35B-A3B',
    modelBranch: '-',
    framework: 'vLLM',
    image: defaultImageOf('vLLM'),
    pool: 'nv-h100-gpu（nv-zhanghu-ces...',
    deployMode: '自定义并行',
    tensorParallel: 'TP 2',
    elasticMode: '常规模式',
    modelReplicas: '1',
    spec: 'Nvidia H100（81559Mi）*2,CPU...',
    network: '无',
    priority: '低',
    creator: 'admin',
  },
  {
    id: 'svc-3',
    name: 'vllm验证',
    status: 'off',
    servingId: 'serving-dchfknwt',
    replicas: '0/0',
    model: '官方 Qwen2.5-0.5B',
    modelBranch: '-',
    framework: 'vLLM',
    image: defaultImageOf('vLLM'),
    pool: 'nv-h100-gpu（nv-zhanghu-ces...',
    deployMode: '默认并行',
    tensorParallel: 'TP 1',
    elasticMode: 'Serverless 模式',
    modelReplicas: '1–5',
    spec: 'Nvidia H100.vGPU（65247M）*1,...',
    network: '无',
    priority: '低',
    creator: 'admin',
  },
  {
    id: 'svc-4',
    name: 'kt服务',
    status: 'running',
    servingId: 'serving-ccfr9r2s',
    replicas: '1/1',
    model: '官方 Qwen3.5-35B-A3B',
    modelBranch: '-',
    framework: 'KTransformer',
    image: defaultImageOf('KTransformer'),
    configYaml: ['max-model-len: 16384', 'method: AMXINT4', 'attention-backend: flashinfer'].join('\n'),
    workerEnvs: [{ key: 'KT_LOG_LEVEL', value: 'INFO' }],
    ktOffload: { cpuThreadsMode: 'auto', threadPoolMode: 'auto', gpuExperts: '5' },
    ktQuantType: 'AMX INT4',
    gpuModel: 'Qwen3.5-35B-A3B',
    cpuModel: 'Qwen3.5-35B-A3B-AMX-INT4',
    templateName: 'KTransformer MoE 混合推理',
    pool: 'nv-h100-gpu（nv-zhanghu-ces...',
    deployMode: '默认并行',
    tensorParallel: 'TP 1',
    elasticMode: '常规模式',
    modelReplicas: '1',
    spec: 'Nvidia H100.vGPU（1631M）*1,...',
    network: '无',
    priority: '低',
    creator: 'admin',
  },
  {
    id: 'svc-5',
    name: 'qwen3-指标弹性',
    status: 'running',
    servingId: 'serving-kx7m2dq',
    replicas: '3/3',
    model: '官方 Qwen3.5-35B-A3B',
    modelBranch: '-',
    framework: 'vLLM',
    image: defaultImageOf('vLLM'),
    pool: 'nv-h100-gpu（nv-zhanghu-ceshi）',
    deployMode: '默认并行',
    tensorParallel: 'TP 1',
    configYaml: [
      'max-model-len: 16384',
      'gpu-memory-utilization: 0.92',
      'enable-prefix-caching: true',
      'enable-chunked-prefill: true',
    ].join('\n'),
    headEnvs: [{ key: 'VLLM_USE_V1', value: '1' }],
    workerEnvs: [
      { key: 'VLLM_ATTENTION_BACKEND', value: 'FLASHINFER' },
      { key: 'NCCL_DEBUG', value: 'WARN' },
    ],
    templateName: 'vLLM 生产在线服务',
    elasticMode: '指标模式',
    modelReplicas: '1–4',
    spec: 'Nvidia H100（81559Mi）*1,CPU 32核...',
    network: '无',
    priority: '低',
    creator: 'admin',
  },
  {
    id: 'svc-6',
    name: 'deepseek-自定义弹性',
    status: 'running',
    servingId: 'serving-mn4pt8zv',
    replicas: '2/2',
    model: '官方 DeepSeek-V2-Lite',
    modelBranch: '-',
    framework: 'vLLM',
    image: defaultImageOf('vLLM'),
    pool: 'nv-h100-gpu（nv-zhanghu-ceshi）',
    deployMode: '自定义并行',
    tensorParallel: 'TP 2',
    elasticMode: '指标模式',
    modelReplicas: '1–6',
    spec: 'Nvidia H100（81559Mi）*2,CPU 64核...',
    network: '无',
    priority: '低',
    creator: 'admin',
  },
  {
    id: 'svc-7',
    name: 'qwen3-vllm简易部署',
    status: 'running',
    servingId: 'serving-nat8v3k2',
    replicas: '1/1',
    scene: '中心场景',
    runtimeMode: '简易部署',
    model: '官方 Qwen3.5-35B-A3B',
    modelBranch: '-',
    framework: 'vLLM',
    image: defaultImageOf('vLLM'),
    pool: 'nv-h100-gpu（nv-zhanghu-ceshi）',
    deployMode: '-',
    tensorParallel: '-',
    elasticMode: '-',
    modelReplicas: '1',
    spec: 'Nvidia H100（81559Mi）*1,CPU 32核...',
    network: '无',
    priority: '低',
    creator: 'admin',
    startupCommand: NATIVE_CMD_TEMPLATES.vLLM,
  },
]

/** 模型值: 官方模型带浅蓝标签 */
function ModelValue({ value }: { value: string }) {
  const isOfficial = value.startsWith('官方')
  const name = isOfficial ? value.replace(/^官方\s*/, '') : value
  return (
    <span className="flex min-w-0 items-center gap-1">
      {isOfficial && (
        <span className="shrink-0 rounded-[3px] bg-[#eef4ff] px-1.5 py-0.5 text-[11px] leading-none text-[#1668ff]">
          官方
        </span>
      )}
      <span className="truncate text-[12px] leading-5 text-[#1f2329]">{name}</span>
    </span>
  )
}

/** 优先级标签 */
function PriorityTag({ value }: { value: string }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-[3px] bg-[#f2f3f5] px-2 py-0.5 text-[11px] leading-4 text-[#4e5969]">
      {value}
    </span>
  )
}

interface Field {
  label: string
  value: ReactNode
  info?: boolean
}

function fieldsOf(s: InferenceService): Field[] {
  return [
    { label: '实例ID', value: s.servingId },
    {
      label: '容器副本',
      value: (
        <>
          {s.replicas}
          <span className="text-[#8f959e]"> 运行中</span>
        </>
      ),
    },
    { label: '模型', value: <ModelValue value={s.model} /> },
    { label: '模型分支', value: s.modelBranch },
    {
      label: '推理框架',
      value:
        s.framework === 'SGLang' ? (
          <DeferredLabel label="SGLang" className="text-[12px] leading-5" />
        ) : (
          s.framework
        ),
    },
    { label: '资源池', value: s.pool },
    { label: '部署模式', value: s.runtimeMode ?? '分布式部署', info: true },
    { label: '模型并行', value: s.tensorParallel },
    {
      label: '弹性模式',
      value:
        s.elasticMode === '指标模式' ? (
          <MetricModeLabel className="text-[12px] leading-5" />
        ) : (
          s.elasticMode
        ),
      info: s.elasticMode !== '-' && s.elasticMode !== '指标模式',
    },
    { label: '模型副本', value: s.modelReplicas },
    { label: '规格', value: s.spec },
    { label: '高速网络', value: s.network },
    { label: '优先级', value: <PriorityTag value={s.priority} /> },
    { label: '创建人', value: s.creator },
  ]
}

/** 各服务的弹性配置（详情页展示） */
const ELASTIC_OF: Record<string, ElasticDetail> = {
  'svc-1': { mode: '常规模式', replicas: '1' },
  'svc-2': { mode: '常规模式', replicas: '1' },
  'svc-3': {
    mode: 'Serverless 模式',
    minReplicas: '1',
    maxReplicas: '5',
    shrinkWindow: '600 秒',
    targetRequests: '10.0',
    maxRequests: '20.0',
  },
  'svc-4': { mode: '常规模式', replicas: '1' },
  'svc-5': {
    mode: '指标模式',
    source: '内置指标',
    conditions: [{ text: 'GPU 利用率 ≥ 80 %' }, { text: '显存使用率 ≥ 85 %' }],
    join: 'and',
    agg: '平均值',
    minReplicas: '1',
    maxReplicas: '4',
    shrinkWindow: '600 秒',
  },
  'svc-7': { mode: '常规模式', replicas: '1' },
  'svc-6': {
    mode: '指标模式',
    source: '自定义 PromQL',
    expr:
      'avg(gpu.memory.used{namespace="$namespace"}) / avg(gpu.memory.total{namespace="$namespace"}) > 0.85',
    minReplicas: '1',
    maxReplicas: '6',
    shrinkWindow: '300 秒',
  },
}

/** 列表数据 -> 详情页数据 */
function toDetail(svc: InferenceService, elasticOverride?: ElasticDetail): DetailService {
  const isVgpu = svc.spec.includes('vGPU')
  const isDual = svc.spec.includes('*2')
  const scene = svc.scene ?? (svc.id === 'svc-5' ? '边缘场景' : '中心场景')
  const runtimeMode = svc.runtimeMode ?? '分布式部署'
  const isNative = runtimeMode === '简易部署'
  return {
    id: svc.id,
    name: svc.name,
    status: svc.status,
    servingId: svc.servingId,
    framework: svc.framework,
    image: svc.image,
    scene,
    runtimeMode,
    startupCommand: svc.startupCommand,
    deployMode: svc.deployMode,
    tensorParallel: svc.deployMode === '自定义并行' || svc.deployMode === '分布式并行' ? '2' : '1',
    parallel: {
      tp: svc.deployMode === '自定义并行' || svc.deployMode === '分布式并行' ? '2' : '1',
      pp: svc.deployMode === '自定义并行' || svc.deployMode === '分布式并行' ? '1' : '-',
      dp: svc.deployMode === '自定义并行' || svc.deployMode === '分布式并行' ? '1' : '-',
      ep: false,
    },
    billing: svc.id === 'svc-2' || svc.id === 'svc-4' ? '包年包月' : '按量付费',
    unitPrice: isVgpu ? 6.2 : isDual ? 33.6 : 16.8,
    sharedMemory: { percent: '25', gi: isDual ? '50.00' : '2.00' },
    configYaml: isNative
      ? undefined
      : (svc.configYaml ??
        'max-model-len: 16384\nserved-model-name: ' + svc.model.replace(/^官方\s*/, '')),
    headEnvs:
      isNative || svc.framework === 'KTransformer'
        ? undefined
        : (svc.headEnvs ?? [{ key: 'VLLM_USE_V1', value: '1' }]),
    workerEnvs: isNative
      ? undefined
      : (svc.workerEnvs ??
        (svc.deployMode === '自定义并行' || svc.deployMode === '分布式并行' ? [{ key: 'NCCL_DEBUG', value: 'INFO' }] : [])),
    ktOffload: isNative ? undefined : svc.ktOffload,
    ktQuantType: svc.ktQuantType,
    gpuModel: svc.gpuModel,
    cpuModel: svc.cpuModel,
    templateName: svc.templateName,
    elasticMode: '常规模式',
    modelReplicas: svc.modelReplicas,
    priority: svc.priority,
    creator: svc.creator,
    createdAt: svc.id === 'svc-1' ? '2026-10-22 17:50:58' : '2026-10-20 10:12:31',
    pool: 'nv-h100-gpu (nv-zhanghu-ceshi)',
    network: svc.network,
    modelName: svc.model.replace(/^官方\s*/, ''),
    modelBranch: svc.modelBranch,
    modelVersion: 'v2',
    elastic: elasticOverride ?? ELASTIC_OF[svc.id] ?? { mode: '常规模式', replicas: svc.modelReplicas },
    spec: {
      model: '英伟达 H100',
      virt: isVgpu ? 'vGPU' : '整卡',
      cards: isDual ? '2 卡' : '1 卡',
      ratio: isVgpu ? '20%' : '100%',
      memory: isVgpu ? '16311Mi' : '81559Mi',
      arch: svc.specArch ?? 'amd64',
      cpu: isDual ? '32 核' : '5 核',
      ram: isDual ? '200 Gi' : '200 Gi',
      disk: '30 Gi',
      oversub: isVgpu ? '开启虚拟显存' : '未开启',
      net: svc.network,
      price: isVgpu ? 6.2 : isDual ? 33.6 : 16.8,
    },
  }
}

interface ExternalInferenceService extends ExternalServicePayload {
  id: string
  status: Status
}

const EXTERNAL_SERVICES: ExternalInferenceService[] = [
  {
    id: 'ext-1',
    name: 'ddsad',
    status: 'running',
    vendor: '-',
    model: 'sda',
    endpoint: 'https://test.com/v1/responses',
  },
  {
    id: 'ext-2',
    name: 'gtai-72b',
    status: 'running',
    vendor: '-',
    model: 'Qwen2.5-72B-Instruct',
    endpoint: 'https://gtai-api.10.102.78.254.nip.io/v1/chat/completions',
  },
  {
    id: 'ext-3',
    name: 'deepseek-test',
    status: 'running',
    vendor: 'DeepSeek',
    model: 'deepseek-v3-pro',
    endpoint: 'https://api.deepseek.com/chat/completions',
  },
]

/** 外部推理实例卡片（单行展示访问地址） */
function ExternalServiceCard({
  svc,
  onOpen,
  onEdit,
  onDelete,
}: {
  svc: ExternalInferenceService
  onOpen: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const [copied, setCopied] = useState(false)

  return (
    <div
      onClick={onOpen}
      className="flex cursor-pointer flex-col rounded-[4px] border border-[#ebeef5] bg-white px-4 pb-3.5 pt-4 shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-shadow hover:border-[#1668ff] hover:shadow-[0_4px_14px_rgba(0,0,0,0.10)]"
    >
      {/* 卡片头：名称 + 运行中绿色胶囊 */}
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[14px] font-medium text-[#1f2329]" title={svc.name}>
          {svc.name}
        </span>
        <span
          className={cn(
            'shrink-0 rounded-[2px] px-2 py-0.5 text-[11px] leading-4 text-white',
            svc.status === 'running' ? 'bg-[#52c41a]' : 'bg-[#8f959e]',
          )}
        >
          {svc.status === 'running' ? '运行中' : '已停止'}
        </span>
      </div>

      {/* 三行字段：模型厂商 / 模型 / 访问地址 */}
      <div className="mt-3 space-y-2 text-[12px] leading-5">
        <div className="flex items-center gap-1.5">
          <span className="flex w-[68px] shrink-0 items-center gap-1.5 text-[#8f959e]">
            <Building2 size={12} className="shrink-0 text-[#8f959e]" />
            模型厂商
          </span>
          <span className="min-w-0 truncate text-[#1f2329]">{svc.vendor || '-'}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="flex w-[68px] shrink-0 items-center gap-1.5 text-[#8f959e]">
            <Cpu size={12} className="shrink-0 text-[#8f959e]" />
            模型
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 rounded-[2px] bg-[#eef4ff] px-1.5 py-0.5 text-[11px] leading-none text-[#1668ff]">
              外部
            </span>
            <span className="truncate text-[#1f2329]" title={svc.model}>
              {svc.model}
            </span>
          </span>
        </div>

        <div className="flex items-start gap-1.5">
          <span className="flex w-[68px] shrink-0 items-center gap-1.5 text-[#8f959e]">
            <Link2 size={12} className="shrink-0 text-[#8f959e]" />
            访问地址
          </span>
          <div className="group flex min-w-0 flex-1 items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-[#1f2329]" title={svc.endpoint}>
              {svc.endpoint || '-'}
            </span>
            <button
              type="button"
              title="复制访问地址"
              onClick={(e) => {
                e.stopPropagation()
                void navigator.clipboard?.writeText(svc.endpoint)
                setCopied(true)
                window.setTimeout(() => setCopied(false), 1500)
              }}
              className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 text-[#8f959e] hover:text-[#1668ff]"
            >
              {copied ? <Check size={12} className="text-[#52c41a]" /> : <Copy size={12} />}
            </button>
          </div>
        </div>
      </div>

      {/* 右下角操作：编辑 / 删除 */}
      <div className="mt-auto flex items-center justify-end gap-4 pt-4 text-[12px] text-[#4e5969]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onEdit()
          }}
          className="inline-flex items-center gap-1 transition-colors hover:text-[#1668ff]"
        >
          <SquarePen size={12} />
          编辑
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="inline-flex items-center gap-1 transition-colors hover:text-[#f53f3f]"
        >
          <Trash2 size={12} />
          删除
        </button>
      </div>
    </div>
  )
}

/** 单张服务卡片 */
function ServiceCard({
  svc,
  onOpen,
  onEdit,
  onToggle,
  onDelete,
}: {
  svc: InferenceService
  onOpen: () => void
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
}) {
  const running = svc.status === 'running'
  return (
    <div onClick={onOpen} className={cn(CARD_SHELL, 'cursor-pointer')}>
      {/* 卡片头：名称 + 状态 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[15px] font-medium text-[#1f2329]" title={svc.name}>
            {svc.name}
          </span>
        </div>
        <StatusBadge status={svc.status} />
      </div>

      {/* 字段区: 2 列 */}
      <div className="mt-3 grid grid-cols-2 gap-x-2.5 gap-y-1.5">
        {fieldsOf(svc).map((f) => (
          <div key={f.label} className="min-w-0 flex items-center gap-1.5">
            <span className="shrink-0 whitespace-nowrap text-[12px] leading-5 text-[#8f959e]">
              {f.label}:
            </span>
            {f.label === '模型' ||
            f.label === '优先级' ||
            (f.label === '弹性模式' && svc.elasticMode === '指标模式') ? (
              f.value
            ) : (
              <span className="truncate text-[12px] leading-5 text-[#1f2329]">{f.value}</span>
            )}
            {f.info && (
              <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#8f959e] text-[9px] font-semibold leading-none text-white">
                i
              </span>
            )}
          </div>
        ))}
      </div>

      {/* 卡片底栏：内缩分割线 */}
      <div className="mt-auto pt-3.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center border-t border-[#ebeef5] pt-3">
          {svc.framework !== 'KTransformer' && svc.runtimeMode !== '简易部署' && (
            <button className="shrink-0 whitespace-nowrap text-[12px] text-[#1668ff] transition-colors hover:underline">
              Ray 控制台
            </button>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[12px] text-[#4e5969]">
            {running ? (
              <button
                onClick={onToggle}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition-colors hover:text-[#1668ff]"
              >
                <CircleStop size={13} />
                停止
              </button>
            ) : (
              <button
                onClick={onToggle}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition-colors hover:text-[#1668ff]"
              >
                <CirclePlay size={13} />
                启动
              </button>
            )}
            <button
              onClick={onEdit}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition-colors hover:text-[#1668ff]"
            >
              <SquarePen size={13} />
              编辑
            </button>
            <button
              onClick={onDelete}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition-colors hover:text-[#f53f3f]"
            >
              <Trash2 size={13} />
              删除
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** 部署模板卡片：整单运行配置的复用入口 */
function TemplateCard({
  tpl,
  onPreview,
  onUse,
  onDelete,
}: {
  tpl: DeployTemplate
  onPreview: () => void
  onUse: () => void
  /** 官方模板不可删除 */
  onDelete?: () => void
}) {
  const tagStyle =
    'inline-flex shrink-0 items-center rounded-[3px] bg-[#f2f3f5] px-2 py-0.5 text-[11px] leading-4 text-[#4e5969]'
  return (
    <div className={CARD_SHELL}>
      {/* 卡片头：名称 + 来源徽标 */}
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[15px] font-medium text-[#1f2329]" title={tpl.name}>
          {tpl.name}
        </span>
        <span
          className={cn(
            'shrink-0 rounded-[4px] px-2 py-0.5 text-[11px] leading-4',
            tpl.source === 'official' ? 'bg-[#eef4ff] text-[#1668ff]' : 'bg-[#f2f3f5] text-[#4e5969]',
          )}
        >
          {tpl.source === 'official' ? '官方' : '自定义'}
        </span>
      </div>

      <div className="mt-3 flex-1">
        <p
          className="line-clamp-3 min-h-[54px] text-[12px] leading-[18px] text-[#646a73]"
          title={tpl.description || undefined}
        >
          {tpl.description || '暂无描述'}
        </p>
        <div className="mt-2.5 flex flex-nowrap items-center gap-1.5 overflow-hidden">
          <span className={tagStyle}>{tpl.runtimeMode}</span>
          <span className={tagStyle}>{tpl.framework}</span>
          {tpl.runtimeMode !== '简易部署' && (
            <span className={tagStyle}>{tpl.deployMode ?? '默认并行'}</span>
          )}
        </div>

        <div
          className="mt-3 truncate text-[11px] leading-4 text-[#8f959e]"
          title={`${tpl.creator} · ${tpl.updatedAt}`}
        >
          {tpl.creator} · {tpl.updatedAt}
        </div>
      </div>

      {/* 卡片底栏：内缩分割线 */}
      <div className="mt-auto pt-3.5">
        <div className="flex items-center justify-between gap-2 border-t border-[#ebeef5] pt-3 text-[12px]">
          <div className="flex min-w-0 items-center gap-3.5 whitespace-nowrap text-[#4e5969]">
            <button
              type="button"
              onClick={onPreview}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#1668ff]"
            >
              查看配置
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap transition-colors hover:text-[#f53f3f]"
              >
                <Trash2 size={13} />
                删除
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onUse}
            className="shrink-0 whitespace-nowrap font-medium text-[#1668ff] transition-colors hover:text-[#3c7eff]"
          >
            以此创建
          </button>
        </div>
      </div>
    </div>
  )
}

/** 删除确认弹窗 */
function DeleteDialog({
  label,
  titleText,
  onCancel,
  onConfirm,
}: {
  label: string
  titleText: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(0,0,0,0.45)]">
      <div className="w-[600px] rounded-[4px] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
        <div className="flex h-12 items-center justify-between px-6">
          <h3 className="text-[16px] font-medium text-[#1f2329]">删除</h3>
          <button onClick={onCancel} className="text-[#8f959e] hover:text-[#1f2329]">
            <X size={16} />
          </button>
        </div>
        <div className="border-t border-[#e5e6eb]" />

        <div className="flex items-start gap-3 px-6 py-7">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#fa8c16] text-[12px] font-bold leading-none text-white">
            !
          </span>
          <p className="text-[14px] leading-6 text-[#1f2329]">
            是否确定删除{titleText} <span className="text-[#1668ff]">{label}</span>？
          </p>
        </div>

        <div className="border-t border-[#e5e6eb]" />
        <div className="flex items-center justify-end gap-3 px-6 py-4">
          <button
            onClick={onCancel}
            className="h-8 rounded-[2px] border border-[#d9dce3] bg-white px-5 text-[12px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
          >
            取 消
          </button>
          <button
            onClick={onConfirm}
            className="h-8 rounded-[2px] bg-[#1668ff] px-5 text-[12px] text-white hover:bg-[#3c7eff]"
          >
            确 定
          </button>
        </div>
      </div>
    </div>
  )
}

/** 分页条 */
function Pagination({ total }: { total: number }) {
  return (
    <div className="flex items-center gap-2 text-[12px] text-[#646a73]">
      <span>共 {total} 条</span>
      <select className="h-7 rounded-[2px] border border-[#d9dce3] bg-white px-1.5 text-[12px] text-[#1f2329] outline-none">
        <option>10条/页</option>
        <option>20条/页</option>
        <option>50条/页</option>
      </select>
      <div className="flex items-center">
        <button className="h-7 w-7 border border-[#d9dce3] rounded-l-[2px] text-[#8f959e] hover:text-[#1668ff]">
          ‹
        </button>
        <button className="h-7 w-7 border-y border-r border-[#1668ff] bg-[#1668ff] text-white">1</button>
        <button className="h-7 w-7 border-y border-r border-[#d9dce3] text-[#8f959e] hover:text-[#1668ff]">
          ›
        </button>
      </div>
      <span>前往</span>
      <input
        defaultValue="1"
        className="h-7 w-9 rounded-[2px] border border-[#d9dce3] text-center text-[12px] text-[#1f2329] outline-none"
      />
      <span>页</span>
    </div>
  )
}

export default function InferenceServicePage({ __showFeat = false }: { __showFeat?: boolean }) {
  const [docCode, setDocCode] = useState<string | null>(null)
  return (
    <DocProvider showFeat={__showFeat} features={FEATURES} onOpenDoc={setDocCode}>
      <PageBody />
      <DocPanel code={docCode} onClose={() => setDocCode(null)} />
    </DocProvider>
  )
}

function PageBody() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialView = searchParams.get('view')
  const [view, setView] = useState<
    'list' | 'create' | 'detail' | 'edit' | 'create-external' | 'edit-external' | 'detail-external'
  >(
    initialView === 'create'
      ? 'create'
      : initialView === 'create-external'
        ? 'create-external'
        : initialView === 'detail-external'
          ? 'detail-external'
          : initialView === 'detail'
            ? 'detail'
            : initialView === 'edit'
              ? 'edit'
              : 'list',
  )
  const [services, setServices] = useState<InferenceService[]>(SERVICES)
  const [externalServices, setExternalServices] = useState<ExternalInferenceService[]>(EXTERNAL_SERVICES)
  const [elastics, setElastics] = useState<Record<string, ElasticDetail>>(ELASTIC_OF)
  const [selectedId, setSelectedId] = useState(searchParams.get('id') ?? SERVICES[0].id)
  const [editingExternalId, setEditingExternalId] = useState<string | null>(null)
  const [externalEditFrom, setExternalEditFrom] = useState<'list' | 'detail-external'>('list')
  const [selectedExternalId, setSelectedExternalId] = useState(
    searchParams.get('id') ?? EXTERNAL_SERVICES[0].id,
  )
  const [tab, setTab] = useState<TabKey>(() => {
    const initialTab = searchParams.get('tab')
    return initialTab === 'external' || initialTab === 'template' ? initialTab : 'internal'
  })
  const [keyword, setKeyword] = useState('')
  // 部署模板：官方内置 + 用户在创建页「存为模板」产生的自定义模板
  const [templates, setTemplates] = useState<DeployTemplate[]>(OFFICIAL_TEMPLATES)
  const [previewTpl, setPreviewTpl] = useState<DeployTemplate | null>(null)
  // 「以此创建」带入创建页的模板（一次性，和 URL 上的 ?template= 二选一）
  const [initialTemplate, setInitialTemplate] = useState<DeployTemplate | undefined>(undefined)
  const [deleteTplTarget, setDeleteTplTarget] = useState<DeployTemplate | null>(null)
  const [editFrom, setEditFrom] = useState<'list' | 'detail'>('list')
  const [deleteTarget, setDeleteTarget] = useState<InferenceService | null>(null)
  const [deleteExternalTarget, setDeleteExternalTarget] = useState<ExternalInferenceService | null>(null)

  // 从镜像管理带入的预填参数是一次性的：离开创建页时清除，避免下次点「创建」被旧参数干扰
  const backToList = () => {
    if (
      searchParams.has('view') ||
      searchParams.has('mirrorId') ||
      searchParams.has('tag') ||
      searchParams.has('scene') ||
      searchParams.has('runtime') ||
      searchParams.has('template')
    ) {
      setSearchParams({}, { replace: true })
    }
    setInitialTemplate(undefined)
    setView('list')
  }

  const list = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return kw ? services.filter((s) => s.name.toLowerCase().includes(kw)) : services
  }, [keyword, services])

  const externalList = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return kw
      ? externalServices.filter(
          (s) =>
            s.name.toLowerCase().includes(kw) ||
            s.model.toLowerCase().includes(kw) ||
            s.endpoint.toLowerCase().includes(kw),
        )
      : externalServices
  }, [keyword, externalServices])

  const templateList = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return templates
    return templates.filter((t) =>
      [t.name, t.description, t.framework, t.runtimeMode, t.runtimeMode === '简易部署' ? '' : (t.deployMode ?? '默认并行')]
        .join(' ')
        .toLowerCase()
        .includes(kw),
    )
  }, [keyword, templates])

  if (view === 'detail') {
    const selected = services.find((s) => s.id === selectedId) ?? services[0]
    if (!selected) return <AppShell>{null}</AppShell>
    return (
      <AppShell>
        <ServiceDetail
          svc={toDetail(selected, elastics[selected.id])}
          onBack={() => setView('list')}
          onEdit={() => {
            setEditFrom('detail')
            setView('edit')
          }}
          initialTab={
            { monitor: '资源监控', containers: '容器组', logs: '日志' }[
              searchParams.get('tab') ?? ''
            ]
          }
        />
      </AppShell>
    )
  }

  if (view === 'detail-external') {
    const selected =
      externalServices.find((s) => s.id === selectedExternalId) ?? externalServices[0]
    if (!selected) return <AppShell>{null}</AppShell>
    return (
      <AppShell>
        <ExternalServiceDetail
          svc={selected}
          onBack={() => {
            setTab('external')
            setView('list')
          }}
          onEdit={() => {
            setEditingExternalId(selected.id)
            setExternalEditFrom('detail-external')
            setView('edit-external')
          }}
          onDelete={() => {
            setTab('external')
            setView('list')
            setDeleteExternalTarget(selected)
          }}
        />
      </AppShell>
    )
  }

  if (view === 'create') {
    return (
      <AppShell>
        <CreateInferenceService
          onBack={backToList}
          templates={templates}
          initialTemplate={initialTemplate}
          onSaveTemplate={(tpl) => setTemplates((prev) => [tpl, ...prev])}
          onSubmit={(p) => {
            const id = `svc-${Date.now()}`
            const tplName = p.templateUrlId
              ? templates.find((t) => t.id === p.templateUrlId)?.name
              : undefined
            const isNative = p.runtimeMode === '简易部署'
            const min = p.elastic.minReplicas ?? p.elastic.replicas ?? '1'
            setServices((prev) => [
              ...prev,
              {
                id,
                name: p.name,
                status: 'running',
                servingId: `serving-${Math.random().toString(36).slice(2, 9)}`,
                replicas: `${min}/${min}`,
                scene: p.scene,
                runtimeMode: p.runtimeMode,
                startupCommand: p.startupCommand,
                configYaml: p.configYaml,
                headEnvs: p.headEnvs,
                workerEnvs: p.workerEnvs,
                ktOffload: p.ktOffload,
                ktQuantType: p.ktQuantType,
                gpuModel: p.gpuModel,
                cpuModel: p.cpuModel,
                templateName: tplName,
                model: p.model,
                modelBranch: '-',
                framework: p.framework,
                image: p.image,
                specArch: p.specArch,
                pool: p.pool,
                deployMode: isNative ? '-' : p.deployMode,
                tensorParallel: isNative ? '-' : p.deployMode === '自定义并行' ? 'TP 2' : 'TP 1',
                elasticMode: isNative ? '-' : p.elasticMode,
                modelReplicas: p.modelReplicas,
                spec: p.spec,
                network: '无',
                priority: p.priority,
                creator: 'admin',
              },
            ])
            setElastics((prev) => ({ ...prev, [id]: p.elastic }))
            backToList()
          }}
        />
      </AppShell>
    )
  }

  if (view === 'create-external') {
    return (
      <AppShell>
        <CreateExternalService
          mode="create"
          onBack={() => {
            setTab('external')
            setView('list')
          }}
          onSubmit={(payload) => {
            setExternalServices((prev) => [
              ...prev,
              { id: `ext-${Date.now()}`, status: 'running', ...payload },
            ])
            setTab('external')
            setView('list')
          }}
        />
      </AppShell>
    )
  }

  if (view === 'edit-external') {
    const target = externalServices.find((s) => s.id === editingExternalId) ?? externalServices[0]
    if (!target) return <AppShell>{null}</AppShell>
    return (
      <AppShell>
        <CreateExternalService
          mode="edit"
          initial={target}
          onBack={() => {
            setTab('external')
            setView(externalEditFrom)
          }}
          onSubmit={(payload) => {
            setExternalServices((prev) =>
              prev.map((it) => (it.id === target.id ? { ...it, ...payload } : it)),
            )
            setTab('external')
            setView(externalEditFrom)
          }}
        />
      </AppShell>
    )
  }

  if (view === 'edit') {
    const target = services.find((s) => s.id === selectedId) ?? services[0]
    if (!target) return <AppShell>{null}</AppShell>
    return (
      <AppShell>
        <CreateInferenceService
          mode="edit"
          initial={{ service: target, elastic: elastics[target.id] }}
          templates={templates}
          onSaveTemplate={(tpl) => setTemplates((prev) => [tpl, ...prev])}
          onBack={() => setView(editFrom)}
          onSubmit={(p) => {
            const isNative = p.runtimeMode === '简易部署'
            const nextMin = p.elastic.minReplicas ?? p.elastic.replicas ?? '1'
            setServices((prev) =>
              prev.map((s) =>
                s.id === target.id
                  ? {
                      ...s,
                      replicas: s.status === 'running' ? `${nextMin}/${nextMin}` : s.replicas,
                      name: p.name,
                      scene: p.scene,
                      runtimeMode: p.runtimeMode,
                      startupCommand: p.startupCommand,
                      configYaml: p.configYaml,
                      headEnvs: p.headEnvs,
                      workerEnvs: p.workerEnvs,
                      ktOffload: p.ktOffload,
                      ktQuantType: p.ktQuantType,
                      gpuModel: p.gpuModel,
                      cpuModel: p.cpuModel,
                      model: p.model,
                      framework: p.framework,
                      image: p.image,
                      specArch: p.specArch,
                      pool: p.pool,
                      deployMode: isNative ? '-' : p.deployMode,
                      tensorParallel: isNative
                        ? '-'
                        : p.deployMode === '自定义并行'
                          ? 'TP 2'
                          : 'TP 1',
                      priority: p.priority,
                      elasticMode: isNative ? '-' : p.elasticMode,
                      modelReplicas: p.modelReplicas,
                      spec: p.spec,
                    }
                  : s,
              ),
            )
            setElastics((prev) => ({ ...prev, [target.id]: p.elastic }))
            setView(editFrom)
          }}
        />
      </AppShell>
    )
  }

  return (
    <AppShell>
      {/* 标题区 */}
      <div className="shrink-0 px-4 pt-3">
        <div className="flex items-center gap-2">
          <h1 className="text-[16px] font-medium text-[#1f2329] leading-6">推理实例</h1>
          <NewTag code="F-TERM" />
        </div>
        <p className="mt-1 text-[12px] text-[#8f959e]">
          支持从模型广场部署官方内置模型和用户上传模型，并支持远程拉取开源社区模型部署。
        </p>
      </div>

      {/* 内容面板 */}
      <div className="flex-1 min-h-0 mx-4 mt-3 mb-4 flex flex-col rounded-[2px] border border-[#e5e6eb] bg-white overflow-hidden">
        {/* Tab 条 */}
        <div className="shrink-0 h-9 flex items-stretch bg-[#f4f4f5] border-b border-[#e5e6eb]">
          {([
            { key: 'internal', label: '内部推理实例' },
            { key: 'external', label: '外部推理实例' },
            { key: 'template', label: '部署模板' },
          ] as const).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'px-4 text-[13px] transition-colors',
                tab === t.key
                  ? 'bg-[#1668ff] text-white'
                  : 'text-[#1f2329] hover:text-[#1668ff]',
              )}
            >
              {t.key === 'template' ? (
                <DeferredLabel
                  label={t.label}
                  inverted={tab === t.key}
                  className="text-[13px]"
                />
              ) : (
                t.label
              )}
            </button>
          ))}
        </div>

        {/* 工具栏 */}
        <div className="shrink-0 px-4 py-3 flex items-center gap-2">
        {tab === 'template' ? (
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex min-w-0 items-center gap-1.5 rounded-[4px] border border-[#ffd591] bg-[#fffbe6] px-3 py-1 text-[12px] text-[#ad6800]">
              <TriangleAlert size={13} className="shrink-0" />
              <span className="min-w-0 truncate">
                「部署模板」本期暂不实现，以下内容仅保留原型设计供参考。
              </span>
            </div>
            <NewTag code="F-TPL" compact />
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setView(tab === 'external' ? 'create-external' : 'create')}
              className="h-8 px-3 rounded-[2px] bg-[#1668ff] text-white text-[12px] flex items-center gap-1.5 hover:bg-[#3c7eff]"
            >
              <CirclePlus size={14} />
              创建
            </button>
            {tab === 'external' && <NewTag code="F-EXTERNAL" compact />}
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center h-8 rounded-[2px] border border-[#d9dce3] bg-white overflow-hidden focus-within:border-[#1668ff]">
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="输入名称搜索"
              className="w-[168px] px-2.5 text-[12px] text-[#1f2329] outline-none placeholder:text-[#8f959e]"
            />
            <button
              type="button"
              aria-label="搜索"
              className="h-full px-2.5 bg-[#f5f7fa] border-l border-[#d9dce3] text-[#646a73] hover:text-[#1668ff]"
            >
              <Search size={14} />
            </button>
          </div>
          <button
            type="button"
            aria-label="刷新"
            title="刷新"
            onClick={() => setKeyword('')}
            className="h-8 w-8 rounded-[2px] border border-[#d9dce3] bg-white flex items-center justify-center text-[#646a73] hover:text-[#1668ff] hover:border-[#1668ff]"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

        {/* 卡片网格 */}
        <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4">
        {tab === 'internal' ? (
          list.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {list.map((svc) => (
                <ServiceCard
                  key={svc.id}
                  svc={svc}
                  onOpen={() => {
                    setSelectedId(svc.id)
                    setView('detail')
                  }}
                  onEdit={() => {
                    setSelectedId(svc.id)
                    setEditFrom('list')
                    setView('edit')
                  }}
                  onToggle={() =>
                    setServices((prev) =>
                      prev.map((it) => {
                        if (it.id !== svc.id) return it
                        if (it.status === 'running') return { ...it, status: 'off', replicas: '0/0' }
                        const min =
                          it.runtimeMode === '简易部署'
                            ? '1'
                            : (elastics[it.id]?.minReplicas ??
                              elastics[it.id]?.replicas ??
                              '1')
                        return { ...it, status: 'running', replicas: `${min}/${min}` }
                      }),
                    )
                  }
                  onDelete={() => setDeleteTarget(svc)}
                />
              ))}
            </div>
          ) : (
            <div className="py-16 text-center text-[12px] text-[#8f959e]">暂无数据</div>
          )
        ) : tab === 'external' ? (
          externalList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
            {externalList.map((svc) => (
              <ExternalServiceCard
                key={svc.id}
                svc={svc}
                onOpen={() => {
                  setSelectedExternalId(svc.id)
                  setView('detail-external')
                }}
                onEdit={() => {
                  setEditingExternalId(svc.id)
                  setExternalEditFrom('list')
                  setView('edit-external')
                }}
                onDelete={() => setDeleteExternalTarget(svc)}
              />
            ))}
          </div>
          ) : (
            <div className="py-16 text-center text-[12px] text-[#8f959e]">暂无数据</div>
          )
        ) : templateList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
            {templateList.map((tpl) => (
              <TemplateCard
                key={tpl.id}
                tpl={tpl}
                onPreview={() => setPreviewTpl(tpl)}
                onUse={() => {
                  setInitialTemplate(tpl)
                  setView('create')
                }}
                onDelete={
                  tpl.source === 'custom' ? () => setDeleteTplTarget(tpl) : undefined
                }
              />
            ))}
          </div>
        ) : (
          <div className="py-16 text-center text-[12px] text-[#8f959e]">暂无匹配的部署模板</div>
        )}
        </div>

        {/* 分页 */}
        <div className="shrink-0 h-12 px-4 border-t border-[#f0f1f3] flex items-center justify-end">
          <Pagination
            total={
              tab === 'internal'
                ? list.length
                : tab === 'external'
                  ? externalList.length
                  : templateList.length
            }
          />
        </div>

        {deleteTarget && (
          <DeleteDialog
            titleText="内部推理实例"
            label={`${deleteTarget.name}(${deleteTarget.servingId})`}
            onCancel={() => setDeleteTarget(null)}
            onConfirm={() => {
              const id = deleteTarget.id
              setServices((prev) => prev.filter((it) => it.id !== id))
              setElastics((prev) => {
                const next = { ...prev }
                delete next[id]
                return next
              })
              setDeleteTarget(null)
            }}
          />
        )}

        {previewTpl && (
          <TemplatePreviewModal
            template={previewTpl}
            onClose={() => setPreviewTpl(null)}
            onUse={() => {
              setInitialTemplate(previewTpl)
              setPreviewTpl(null)
              setView('create')
            }}
          />
        )}

        {deleteTplTarget && (
          <DeleteDialog
            titleText="部署模板"
            label={deleteTplTarget.name}
            onCancel={() => setDeleteTplTarget(null)}
            onConfirm={() => {
              const id = deleteTplTarget.id
              setTemplates((prev) => prev.filter((it) => it.id !== id))
              setDeleteTplTarget(null)
            }}
          />
        )}

        {deleteExternalTarget && (
          <DeleteDialog
            titleText="外部推理实例"
            label={deleteExternalTarget.name}
            onCancel={() => setDeleteExternalTarget(null)}
            onConfirm={() => {
              const id = deleteExternalTarget.id
              setExternalServices((prev) => prev.filter((it) => it.id !== id))
              setDeleteExternalTarget(null)
            }}
          />
        )}
      </div>
    </AppShell>
  )
}
