/**
 * 创建内部推理实例 (按图 1:1 还原)
 * 子视图: 由推理实例列表页的「创建」按钮进入，返回箭头/取消回到列表
 */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowUp, Check, ChevronDown, ChevronUp, CircleX, Info, Maximize2, Minimize2, Minus, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { InfoDot } from './_shared'
import { NewTag } from './feature-tags'
import {
  ConfigParamTable,
  EnvEditor,
  ImportScriptModal,
  KtOptionsForm,
  SaveTemplateModal,
} from './ConfigImportModal'
import {
  DEFAULT_KT_OPTIONS,
  blockedEnvKeys,
  blockedParamKeys,
  paramRowsToYaml,
  toEnvItems,
  toEnvRows,
  yamlToParamRows,
  type ConfigParamRow,
  type DeployTemplate,
  type EnvRow as CfgEnvRow,
  type KtOptionsConfig,
} from './config-import'
import {
  getTagArch,
  getTagVendor,
  listInferenceCandidates,
  MIRRORS,
  normalizeArch,
  vendorOfSpecModel,
  type CpuArch,
  type ImageCandidate,
  type SelectedImage,
} from '@/pages/算力加速平台/基础资源/镜像管理/catalog'

const LABEL_W = 'w-[144px]'
const FIELD_W = 'w-[440px]'
const INPUT =
  'h-9 rounded-[4px] border border-[#e2e5ec] bg-white px-3 text-[13px] text-[#1f2329] outline-none placeholder:text-[#b5bcc7] transition-colors hover:border-[#c2c8d5] focus:border-[#1668ff] focus:shadow-[0_0_0_2px_rgba(22,104,255,0.08)]'

/** 部署场景：指算力位置（中心部署 / 边缘部署），与「运行模式」正交 */
export type DeployScene = 'center' | 'edge'

const SCENE_LABEL: Record<DeployScene, '中心部署' | '边缘部署'> = {
  center: '中心部署',
  edge: '边缘部署',
}

/** 把详情/编辑回显的场景文案转回内部枚举 */
function parseDeployScene(label?: string): DeployScene {
  return label === '边缘部署' ? 'edge' : 'center'
}

/** 运行模式：平台托管（Ray 封装的企业级部署）/ 原生部署（K8s Deployment 直跑原生命令） */
export type RuntimeMode = 'managed' | 'native'

const RUNTIME_LABEL: Record<RuntimeMode, '平台托管' | '原生部署'> = {
  managed: '平台托管',
  native: '原生部署',
}

function parseRuntimeMode(label?: string): RuntimeMode {
  return label === '原生部署' ? 'native' : 'managed'
}

/** 原生部署按框架预填的启动命令模板（$MODEL_PATH / $SERVED_MODEL_NAME 由平台注入） */
export const NATIVE_CMD_TEMPLATES: Record<string, string> = {
  vLLM: 'vllm serve $MODEL_PATH \\\n  --served-model-name $SERVED_MODEL_NAME \\\n  --max-model-len 16384 \\\n  --trust-remote-code',
  SGLang:
    'python3 -m sglang.launch_server \\\n  --model-path $MODEL_PATH \\\n  --served-model-name $SERVED_MODEL_NAME \\\n  --context-length 16384 \\\n  --trust-remote-code',
  KTransformer: 'ktransformers \\\n  --model_path $MODEL_PATH \\\n  --model_name $SERVED_MODEL_NAME \\\n  --max_new_tokens 4096',
}

/** 分区标题: 蓝色竖条 + 标题 */
function Section({
  title,
  subtitle,
  children,
  divider = true,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  divider?: boolean
}) {
  return (
    <section className={cn(divider && 'mt-8 pt-6 border-t border-[#f0f2f5]')}>
      <div className="flex items-baseline gap-2.5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold text-[#1f2329]">
          <span className="w-[3px] h-3.5 rounded-full bg-[#1668ff]" />
          {title}
        </h2>
        {subtitle && (
          <>
            <span className="w-px h-3 bg-[#e2e5ec]" />
            <span className="text-[12px] text-[#99a1ad]">{subtitle}</span>
          </>
        )}
      </div>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}

/** 表单行 */
function Field({
  label,
  required,
  hint,
  hintInline,
  tag,
  children,
  alignTop,
}: {
  label: string
  required?: boolean
  hint?: ReactNode
  hintInline?: boolean
  /** 功能点批注（显示新增功能点开关打开时可见） */
  tag?: ReactNode
  children: ReactNode
  alignTop?: boolean
}) {
  return (
    <div className="relative flex items-start gap-5">
      <span
        className={cn(
          'shrink-0 whitespace-nowrap text-right text-[13px] text-[#4e5969]',
          LABEL_W,
          alignTop ? 'pt-2 leading-5' : 'leading-9',
        )}
      >
        {label}
        {required && <span className="text-[#f53f3f]"> *</span>}
      </span>
      {tag && <div className="absolute -top-1 right-0 z-10">{tag}</div>}

      <div className={cn('min-w-0 flex-1', hintInline && 'flex items-center gap-3')}>
        {children}
        {hint &&
          (hintInline ? (
            <div className="min-w-0 text-[12px] leading-5 text-[#99a1ad]">{hint}</div>
          ) : (
            <div className="mt-1.5 text-[12px] leading-5 text-[#99a1ad]">{hint}</div>
          ))}
      </div>
    </div>
  )
}

/** 下拉框（自定义面板，替代原生 select） */
function Dropdown({
  value,
  options,
  onChange,
  width,
  disabled,
  title,
  placeholder = '请选择',
}: {
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  width: string
  disabled?: boolean
  title?: string
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)
  return (
    <div className={cn('relative', width)}>
      <button
        type="button"
        disabled={disabled}
        title={title}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-[4px] border border-[#e2e5ec] bg-white px-3 text-left text-[13px] transition-colors',
          disabled
            ? 'cursor-not-allowed bg-[#f7f8fa] text-[#8f959e]'
            : 'text-[#1f2329] hover:border-[#c2c8d5]',
          open && 'border-[#1668ff]',
        )}
      >
        <span className={cn('truncate', !current && 'text-[#c9cdd4]')}>{current?.label ?? placeholder}</span>
        <ChevronDown
          size={13}
          className={cn('shrink-0 text-[#8f959e] transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && !disabled && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 right-0 top-[40px] z-20 max-h-[240px] overflow-y-auto rounded-[6px] border border-[#ebeef5] bg-white py-1 shadow-[0_8px_24px_rgba(0,0,0,0.10)]">
            {options.length === 0 && (
              <div className="px-3 py-2 text-[12px] text-[#8f959e]">暂无可选项</div>
            )}
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-[13px] hover:bg-[#f7f8fa]',
                  o.value === value ? 'text-[#1668ff]' : 'text-[#1f2329]',
                )}
              >
                <span className="truncate">{o.label}</span>
                {o.value === value && <Check size={12} className="shrink-0" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** 单选圈 */
function ImageSelect({
  value,
  onChange,
  candidates,
  placeholder,
  disabled,
  error,
  width = 'w-[480px]',
}: {
  value: string
  onChange: (key: string) => void
  candidates: ImageCandidate[]
  placeholder: string
  disabled?: boolean
  error?: boolean
  width?: string
}) {
  const [open, setOpen] = useState(false)
  const current = candidates.find((c) => c.key === value) ?? null
  const currentMeta = current
    ? [current.arch, current.vendor, current.framework].filter(Boolean)
    : []
  return (
    <div className={cn('relative', width)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex h-9 w-full items-center gap-2 rounded-[4px] border bg-white px-3 text-left text-[13px] transition-colors',
          error ? 'border-[#f53f3f]' : open ? 'border-[#1668ff]' : 'border-[#e2e5ec]',
          disabled
            ? 'cursor-not-allowed bg-[#f7f8fa] text-[#8f959e]'
            : 'text-[#1f2329] hover:border-[#c2c8d5]',
        )}
      >
        <span className={cn('truncate', !current && 'text-[#c9cdd4]')}>
          {current ? `${current.name}:${current.tag}` : placeholder}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {current ? (
            currentMeta.length > 0 ? (
              currentMeta.map((m) => (
                <span
                  key={m}
                  className="rounded-[3px] bg-[#f4f6fa] px-1.5 py-0.5 text-[11px] leading-none text-[#646a73]"
                >
                  {m}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-[#8f959e]">未标注元信息</span>
            )
          ) : null}
          <ChevronDown
            size={13}
            className={cn('text-[#8f959e] transition-transform', open && 'rotate-180')}
          />
        </span>
      </button>

      {open && !disabled && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 right-0 top-[40px] z-20 max-h-[280px] overflow-y-auto rounded-[6px] border border-[#ebeef5] bg-white py-1 shadow-[0_8px_24px_rgba(0,0,0,0.10)]">
            {candidates.length === 0 && (
              <div className="px-3 py-2 text-[12px] text-[#8f959e]">暂无可选镜像</div>
            )}
            {candidates.map((c) => {
              const meta = [
                { label: '系统架构', value: c.arch ?? '-' },
                { label: '适用加速卡', value: c.vendor ?? '-' },
                { label: '适用框架', value: c.framework ?? '-' },
              ]
              const hasMeta = Boolean(c.arch || c.vendor || c.framework)
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => {
                    onChange(c.key)
                    setOpen(false)
                  }}
                  className="flex w-full flex-col gap-1 px-3 py-2 text-left hover:bg-[#f7f8fa]"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        'truncate text-[12px]',
                        c.key === value ? 'font-medium text-[#1668ff]' : 'text-[#1f2329]',
                      )}
                    >
                      {c.name}:{c.tag}
                    </span>
                    {c.key === value && (
                      <Check size={12} className="ml-auto shrink-0 text-[#1668ff]" />
                    )}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] leading-4 text-[#8f959e]">
                    {hasMeta ? (
                      meta.map((m) => (
                        <span key={m.label}>
                          {m.label}: {m.value}
                        </span>
                      ))
                    ) : (
                      <span>未标注元信息</span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function Radio({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        'w-4 h-4 rounded-full border flex items-center justify-center shrink-0',
        checked ? 'border-[#1668ff] bg-[#1668ff]' : 'border-[#d5d9e2] bg-white',
      )}
    >
      {checked && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
    </span>
  )
}

/** 复选圈 */
function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        'w-4 h-4 rounded-[3px] border shrink-0 flex items-center justify-center',
        checked ? 'border-[#1668ff] bg-[#1668ff]' : 'border-[#d5d9e2] bg-white',
      )}
    >
      {checked && <Check size={11} strokeWidth={3} className="text-white" />}
    </span>
  )
}

/** GPU 指标目录: 按「算力型号」组织，新增厂家只需加数据 */
interface GpuMetric {
  key: string
  name: string
  unit: string
  min: number
  max: number
  def: number
  desc: string
  /** PromQL 模板, __scope__ 会被替换为 label 过滤条件 */
  query: string
}

const GPU_METRICS: Record<string, GpuMetric[]> = {
  '英伟达 H100': [
    { key: 'gpu_util', name: 'GPU 利用率', unit: '%', min: 0, max: 100, def: 80,
      desc: 'kernel 活跃时间占比。batch 打满 100% 属常态，建议配合队列指标一起判断',
      query: 'avg(DCGM_FI_DEV_GPU_UTIL{__scope__})' },
    { key: 'mem_util', name: '显存使用率', unit: '%', min: 0, max: 100, def: 85,
      desc: '已用显存 / 总显存，超过 90% 易 OOM',
      query: 'avg(DCGM_FI_DEV_FB_USED{__scope__} / DCGM_FI_DEV_FB_TOTAL{__scope__}) * 100' },
    { key: 'sm_active', name: 'SM 活跃度', unit: '', min: 0, max: 1, def: 0.8,
      desc: '至少一个 warp 活跃的 SM 占比，< 0.5 为低效，> 0.8 才算高效',
      query: 'avg(DCGM_FI_PROF_SM_ACTIVE{__scope__})' },
    { key: 'tensor_active', name: 'Tensor Core 活跃度', unit: '', min: 0, max: 1, def: 0.7,
      desc: 'Tensor(HMMA/IMMA) 管线活跃周期占比，反映矩阵算力利用',
      query: 'avg(DCGM_FI_PROF_PIPE_TENSOR_ACTIVE{__scope__})' },
    { key: 'mem_copy', name: '显存带宽利用率', unit: '%', min: 0, max: 100, def: 80,
      desc: '显存带宽占用比例，判断是否受带宽限制',
      query: 'avg(DCGM_FI_DEV_MEM_COPY_UTIL{__scope__})' },
    { key: 'power', name: '功耗', unit: 'W', min: 0, max: 700, def: 600,
      desc: '整卡功耗，H100 SXM 上限约 700W',
      query: 'avg(DCGM_FI_DEV_POWER_USAGE{__scope__})' },
    { key: 'temp', name: 'GPU 温度', unit: '℃', min: 0, max: 100, def: 85,
      desc: '超过安全阈值会降频，通常不作为扩缩容信号',
      query: 'avg(DCGM_FI_DEV_GPU_TEMP{__scope__})' },
  ],
  // 其它厂商：只提供跨厂商口径统一的「算力利用率 + 显存使用率」两项
  // ⚠️ 指标名与 PromQL 为占位，需按各家 exporter 实际暴露替换
  '华为昇腾 910B': [
    { key: 'npu_util', name: 'AI Core 利用率', unit: '%', min: 0, max: 100, def: 80,
      desc: '昇腾 NPU 的 AI Core 算力利用率', query: 'avg(npu_chip_info_utilization{__scope__})' },
    { key: 'hbm_util', name: '显存使用率', unit: '%', min: 0, max: 100, def: 85,
      desc: 'HBM 已用 / 总显存，超过 90% 易 OOM',
      query: 'avg(npu_chip_info_hbm_used{__scope__} / npu_chip_info_hbm_total{__scope__}) * 100' },
  ],
  'Metax C500': [
    { key: 'gpu_util', name: 'GPU 利用率', unit: '%', min: 0, max: 100, def: 80,
      desc: 'Metax GPU 算力利用率', query: 'avg(metax_gpu_utilization{__scope__})' },
    { key: 'mem_util', name: '显存使用率', unit: '%', min: 0, max: 100, def: 85,
      desc: '显存已用 / 总显存', query: 'avg(metax_gpu_memory_used{__scope__} / metax_gpu_memory_total{__scope__}) * 100' },
  ],
  '寒武纪 MLU370-X8': [
    { key: 'mlu_util', name: 'MLU 利用率', unit: '%', min: 0, max: 100, def: 80,
      desc: '寒武纪 MLU 算力利用率', query: 'avg(cambricon_mlu_utilization{__scope__})' },
    { key: 'mem_util', name: '显存使用率', unit: '%', min: 0, max: 100, def: 85,
      desc: 'MLU 内存已用 / 总量', query: 'avg(cambricon_mlu_memory_used{__scope__} / cambricon_mlu_memory_total{__scope__}) * 100' },
  ],
  '海光 DCU Z100': [
    { key: 'dcu_util', name: 'DCU 利用率', unit: '%', min: 0, max: 100, def: 80,
      desc: '海光 DCU 算力利用率', query: 'avg(hygon_dcu_utilization{__scope__})' },
    { key: 'mem_util', name: '显存使用率', unit: '%', min: 0, max: 100, def: 85,
      desc: 'DCU 显存已用 / 总量', query: 'avg(hygon_dcu_memory_used{__scope__} / hygon_dcu_memory_total{__scope__}) * 100' },
  ],
  '天数智芯 BI-V150': [
    { key: 'gpu_util', name: 'GPU 利用率', unit: '%', min: 0, max: 100, def: 80,
      desc: '天数智芯 GPU 算力利用率', query: 'avg(iluvatar_gpu_utilization{__scope__})' },
    { key: 'mem_util', name: '显存使用率', unit: '%', min: 0, max: 100, def: 85,
      desc: '显存已用 / 总显存', query: 'avg(iluvatar_gpu_memory_used{__scope__} / iluvatar_gpu_memory_total{__scope__}) * 100' },
  ],
}

/** Prometheus 指标名（联想用，mock；实际应取自 /api/v1/label/__name__/values） */
const PROM_METRICS: { name: string; desc: string }[] = [
  { name: 'gpu.clock.frequency', desc: 'GPU 时钟频率' },
  { name: 'gpu.ecc.errors', desc: 'ECC 错误数' },
  { name: 'gpu.encode.utilization', desc: '编码器利用率' },
  { name: 'gpu.energy.consumption', desc: '能耗' },
  { name: 'gpu.interconnect.throughput', desc: '互联带宽' },
  { name: 'gpu.memory.free', desc: '空闲显存' },
  { name: 'gpu.memory.total', desc: '显存总量' },
  { name: 'gpu.memory.used', desc: '已用显存' },
  { name: 'gpu.utilization', desc: '算力利用率' },
]

type MetricCond = { id: number; key: string; th: string }

/** 一条可选的算力规格 */
interface SpecRow {
  model: string
  virt: string
  count: string
  ratio: string
  mem: string
  /** 默认系统架构（展示与镜像匹配的默认值） */
  arch: 'x86_64' | 'arm64'
  /** 该规格可选的全部系统架构（缺省时由 arch 推导），同一规格可同时供应多架构节点 */
  arches?: CpuArch[]
  cpu: string
  ram: string
  disk: string
  over: string
  net: string
  price: number
}

const SPECS: SpecRow[] = [
  { model: '英伟达 H100', virt: '整卡', count: '1卡', ratio: '100%', mem: '81559Mi', arch: 'x86_64', cpu: '32核', ram: '10Gi', disk: '30Gi', over: '未开启', net: '无', price: 16.8 },
  { model: '英伟达 H100', virt: '整卡', count: '1卡', ratio: '100%', mem: '81559Mi', arch: 'x86_64', cpu: '24核', ram: '100Gi', disk: '30Gi', over: '未开启', net: '无', price: 15.2 },
  { model: '英伟达 H100', virt: '整卡', count: '2卡', ratio: '100%', mem: '81559Mi', arch: 'x86_64', cpu: '2核', ram: '4Gi', disk: '30Gi', over: '未开启', net: '无', price: 32.0 },
  { model: '英伟达 H100', virt: '整卡', count: '2卡', ratio: '100%', mem: '81559Mi', arch: 'x86_64', cpu: '2核', ram: '3Gi', disk: '30Gi', over: '开启虚拟显存', net: '无', price: 33.6 },
  { model: '英伟达 H100', virt: '整卡', count: '2卡', ratio: '100%', mem: '81559Mi', arch: 'x86_64', cpu: '10核', ram: '24Gi', disk: '30Gi', over: '未开启', net: '无', price: 34.4 },
  // 以下为多厂商机型（原型示例数据，实际配额/规格以平台为准）
  { model: '华为昇腾 910B', virt: '整卡', count: '1卡', ratio: '100%', mem: '65536Mi', arch: 'arm64', cpu: '32核', ram: '200Gi', disk: '30Gi', over: '未开启', net: '无', price: 12.6 },
  { model: 'Metax C500', virt: '整卡', count: '1卡', ratio: '100%', mem: '65536Mi', arch: 'x86_64', arches: ['amd64', 'arm64'], cpu: '24核', ram: '100Gi', disk: '30Gi', over: '未开启', net: '无', price: 11.8 },
  { model: '寒武纪 MLU370-X8', virt: '整卡', count: '1卡', ratio: '100%', mem: '49152Mi', arch: 'x86_64', cpu: '16核', ram: '64Gi', disk: '30Gi', over: '未开启', net: '无', price: 8.5 },
  { model: '海光 DCU Z100', virt: '整卡', count: '1卡', ratio: '100%', mem: '32768Mi', arch: 'x86_64', cpu: '32核', ram: '200Gi', disk: '30Gi', over: '未开启', net: '无', price: 9.2 },
  { model: '天数智芯 BI-V150', virt: '整卡', count: '1卡', ratio: '100%', mem: '32768Mi', arch: 'x86_64', cpu: '16核', ram: '64Gi', disk: '30Gi', over: '未开启', net: '无', price: 7.8 },
]

const SPEC_COLS = ['算力型号', '虚拟化类型', '算力数量', '算力比例', '显存', '系统架构', 'CPU', '内存', '系统盘', '显存超分', '高速网络', '价格']

const COL_W: Record<string, string> = {
  算力型号: 'w-[104px]',
  虚拟化类型: 'w-[76px]',
  算力数量: 'w-[64px]',
  算力比例: 'w-[64px]',
  显存: 'w-[78px]',
  系统架构: 'w-[80px]',
  CPU: 'w-[56px]',
  内存: 'w-[62px]',
  系统盘: 'w-[62px]',
  显存超分: 'w-[88px]',
  高速网络: 'w-[66px]',
  价格: 'w-auto',
}

/** 编辑态的初始数据（结构上与列表服务对象兼容） */
export interface EditSeed {
  service: {
    name: string
    framework: string
    model: string
    pool: string
    priority: string
    deployMode: string
    modelReplicas: string
    /** 已选推理镜像（详情/编辑回显） */
    image?: SelectedImage
    /** 系统架构（amd64 / arm64） */
    specArch?: CpuArch
    /** 部署场景 */
    scene?: '中心部署' | '边缘部署'
    /** 运行模式：平台托管 / 原生部署 */
    runtimeMode?: '平台托管' | '原生部署'
    /** 原生部署启动命令 */
    startupCommand?: string
    /** 原生部署环境变量 */
    nativeEnvs?: { key: string; value: string }[]
    /** 平台托管：配置文件（YAML） */
    configYaml?: string
    /** 平台托管 + KTransformer：结构化参数 */
    ktOptions?: KtOptionsConfig
    /** 平台托管：Worker / Head 环境变量 */
    workerEnvs?: { key: string; value: string }[]
    headEnvs?: { key: string; value: string }[]
  }
  elastic?: {
    mode: '常规模式' | 'Serverless 模式' | '指标模式'
    minReplicas?: string
    maxReplicas?: string
    shrinkWindow?: string
    targetRequests?: string
    maxRequests?: string
  }
}

/** 去掉「600 秒」这类单位 */
const onlyNumber = (v?: string) => (v ?? '').replace(/[^\d.]/g, '')

/** 提交给列表的数据 */
export interface ServicePayload {
  name: string
  framework: string
  model: string
  pool: string
  priority: string
  deployMode: string
  modelReplicas: string
  elasticMode: '常规模式' | 'Serverless 模式' | '指标模式'
  spec: string
  /** 所选规格的系统架构 */
  specArch?: CpuArch
  /** 部署场景 */
  scene: '中心部署' | '边缘部署'
  /** 运行模式：平台托管 / 原生部署 */
  runtimeMode: '平台托管' | '原生部署'
  /** 原生部署：启动命令（写入 Deployment 容器启动参数） */
  startupCommand?: string
  /** 原生部署：环境变量 */
  nativeEnvs?: { key: string; value: string }[]
  /** 平台托管：配置文件（YAML） */
  configYaml?: string
  /** 平台托管 + KTransformer：结构化参数 */
  ktOptions?: KtOptionsConfig
  /** 平台托管：Worker / Head 环境变量 */
  workerEnvs?: { key: string; value: string }[]
  headEnvs?: { key: string; value: string }[]
  /** 本次创建使用的部署模板 */
  templateUrlId?: string
  /** 所选推理镜像 */
  image: SelectedImage
  elastic: {
    mode: '常规模式' | 'Serverless 模式' | '指标模式'
    replicas?: string
    minReplicas?: string
    maxReplicas?: string
    shrinkWindow?: string
    targetRequests?: string
    maxRequests?: string
    source?: '内置指标' | '自定义 PromQL'
    conditions?: { text: string }[]
    join?: 'and' | 'or'
    agg?: string
    expr?: string
  }
}

export function CreateInferenceService({
  onBack,
  onSubmit,
  mode = 'create',
  initial,
  templates,
  initialTemplate,
  onSaveTemplate,
}: {
  onBack: () => void
  onSubmit?: (payload: ServicePayload) => void
  mode?: 'create' | 'edit'
  initial?: EditSeed
  /** 可选部署模板（创建态顶部快速套用） */
  templates?: DeployTemplate[]
  /** 从模板 Tab「以此创建」进入时预套用的模板 */
  initialTemplate?: DeployTemplate
  /** 存为模板回调 */
  onSaveTemplate?: (tpl: DeployTemplate) => void
}) {
  // 预览参数：?elastic=metric&source=custom&spec=0&expr=... 便于截图/联调，无需改代码
  const [searchParams] = useSearchParams()
  const previewElastic = searchParams.get('elastic') as 'resident' | 'serverless' | 'metric' | null
  const previewSource = searchParams.get('source') as 'builtin' | 'custom' | null
  const previewSpec = searchParams.get('spec')
  const previewExpr = searchParams.get('expr')
  // ?scene=native / ?scene=edge 可直接预览对应部署场景（仅创建态生效）
  const previewScene = mode === 'create' ? searchParams.get('scene') : null
  // 从「镜像管理 → 推理镜像卡片 → 创建推理实例」带入的预填参数（仅创建态生效）
  const prefillMirrorId = mode === 'create' ? searchParams.get('mirrorId') : null
  const prefillTagName = mode === 'create' ? searchParams.get('tag') : null
  // 只接受推理来源的官方镜像，避免外部传入任意 id 时误匹配
  const prefillMirror =
    prefillMirrorId !== null
      ? MIRRORS.find((m) => m.id === prefillMirrorId && m.source === 'inference')
      : undefined
  // ?runtime=native 直接预览原生部署运行模式（仅创建态生效）
  const previewRuntime = mode === 'create' ? searchParams.get('runtime') : null
  // ?template=<id> 从部署模板 Tab「以此创建」带入
  const prefillTemplateId = mode === 'create' ? searchParams.get('template') : null
  const seedTemplate =
    initialTemplate ??
    (prefillTemplateId ? templates?.find((t) => t.id === prefillTemplateId) : undefined)
  const tpl = seedTemplate
  const prefillTag = prefillMirror
    ? (prefillMirror.tags.find((t) => t.tag === prefillTagName) ?? prefillMirror.tags[0])
    : undefined
  const prefillVendor = prefillMirror && prefillTag ? getTagVendor(prefillMirror, prefillTag) : undefined
  const prefillArch = prefillMirror && prefillTag ? getTagArch(prefillMirror, prefillTag) : undefined
  // 按镜像的厂商 / 架构反查首个可用规格行（找不到则 prefillSpecIdx 为 -1）
  const prefillSpecIdx = prefillVendor
    ? SPECS.findIndex((s) => {
        if (vendorOfSpecModel(s.model) !== prefillVendor) return false
        if (!prefillArch) return true
        return (s.arches ?? [normalizeArch(s.arch) ?? 'amd64']).includes(prefillArch)
      })
    : -1

  const seed = initial?.service
  const seedElastic = initial?.elastic
  // 框架与弹性模式必须匹配: KTransformer 没有 Serve 层, 只能常规模式
  const seedMode: 'resident' | 'serverless' | 'metric' =
    seed?.framework === 'KTransformer'
      ? 'resident'
      : seedElastic?.mode === '指标模式'
        ? 'metric'
        : seedElastic?.mode === 'Serverless 模式'
          ? 'serverless'
          : 'resident'

  const [scene, setScene] = useState<DeployScene>(
    seed?.scene
      ? parseDeployScene(seed.scene)
      : previewScene === 'edge'
        ? 'edge'
        : 'center',
  )
  // 运行模式：与部署场景正交，中心 / 边缘均可选平台托管或原生部署
  const [runtimeMode, setRuntimeMode] = useState<RuntimeMode>(
    seed?.runtimeMode
      ? parseRuntimeMode(seed.runtimeMode)
      : previewRuntime === 'native' || previewScene === 'native'
        ? 'native'
        : tpl?.runtimeMode === '原生部署'
          ? 'native'
          : 'managed',
  )
  const isNative = runtimeMode === 'native'
  const [name, setName] = useState(seed?.name ?? '')
  // 框架初始值：编辑回显 > 镜像预填 > vLLM。启动命令模板需与之保持一致
  const initialFramework = seed?.framework ?? tpl?.framework ?? prefillMirror?.framework ?? 'vLLM'
  const [framework, setFramework] = useState(initialFramework)
  // 原生部署：启动命令（用户未手动改过时随框架自动切换模板）
  const [startupCommand, setStartupCommand] = useState(
    seed?.startupCommand ??
      tpl?.startupCommand ??
      NATIVE_CMD_TEMPLATES[initialFramework] ??
      NATIVE_CMD_TEMPLATES.vLLM,
  )
  const [cmdTouched, setCmdTouched] = useState(Boolean(seed?.startupCommand ?? tpl?.startupCommand))
  const [cmdExpanded, setCmdExpanded] = useState(false)
  const [cmdError, setCmdError] = useState(false)
  // 原生部署：环境变量（Deployment 无 Head / Worker 角色，合并为单表）
  const [nativeEnvs, setNativeEnvs] = useState<CfgEnvRow[]>(() =>
    toEnvRows(seed?.nativeEnvs ?? tpl?.nativeEnvs),
  )
  const [modelSource, setModelSource] = useState<'official' | 'private'>('official')
  const [model, setModel] = useState(
    seed?.model.includes('Qwen2.5') ? 'qwen2.5-0.5b' : seed?.model.includes('Qwen3.5') ? 'qwen3.5-35b-a3b' : '',
  )
  const [desc, setDesc] = useState('')
  const [nameError, setNameError] = useState(false)
  const [specError, setSpecError] = useState(false)
  const [exprError, setExprError] = useState<'empty' | 'noCompare' | null>(null)
  const [pool, setPool] = useState(seed?.pool ?? 'nv-h100-gpu（nv-zhanghu-ceshi）')
  const [billing, setBilling] = useState<'payg' | 'subscription'>('payg')
  const [scheduleOpen, setScheduleOpen] = useState(true)
  const [priority, setPriority] = useState(seed?.priority ?? '低')
  const [allModel, setAllModel] = useState(false)
  // 算力型号多选：空数组表示不限型号
  const [selectedModels, setSelectedModels] = useState<string[]>([])
  const [count, setCount] = useState('全部')
  const [specIdx, setSpecIdx] = useState<number | null>(
    previewSpec !== null
      ? Number(previewSpec)
      : seed
        ? 0
        : prefillSpecIdx >= 0
          ? prefillSpecIdx
          : null,
  )
  // 行级系统架构覆盖：同一算力型号可能同时提供 amd64 / arm64 节点
  const [rowArch, setRowArch] = useState<Record<number, CpuArch>>(() => {
    if (seed?.specArch) return { 0: seed.specArch }
    if (prefillSpecIdx >= 0 && prefillArch) return { [prefillSpecIdx]: prefillArch }
    return {}
  })
  // 推理镜像：官方镜像按「框架 + 加速卡 + 架构」严格联动，私有镜像全量展示
  const [imageSource, setImageSource] = useState<'official' | 'private'>(seed?.image?.source ?? 'official')
  const [imageKey, setImageKey] = useState(
    seed?.image
      ? `${seed.image.mirrorId}::${seed.image.tag}`
      : prefillMirror && prefillTag
        ? `${prefillMirror.id}::${prefillTag.tag}`
        : '',
  )
  const [imageError, setImageError] = useState<string | null>(null)
  const [imageAutoHint, setImageAutoHint] = useState<string | null>(null)
  const [shm, setShm] = useState(tpl?.shmPercent ?? '25')
  const [gang, setGang] = useState(false)
  const [topo, setTopo] = useState(false)
  const [svcName, setSvcName] = useState(seed ? seed.model.replace(/^官方\s*/, '') : '')
  const [svcVer, setSvcVer] = useState(seed ? 'v2' : '')
  const [deployMode, setDeployMode] = useState<'simple' | 'dist'>(
    seed?.deployMode === '分布式并行' || tpl?.deployMode === '分布式并行' ? 'dist' : 'simple',
  )
  const [tp, setTp] = useState(tpl?.parallel?.tp ?? '')
  const [pp, setPp] = useState(tpl?.parallel?.pp ?? '')
  const [dp, setDp] = useState(tpl?.parallel?.dp ?? '')
  const [ep, setEp] = useState(tpl?.parallel?.ep ?? false)
  const [advanced, setAdvanced] = useState(true)
  // 平台托管 · vLLM / SGLang 的推理参数：表格编辑，提交时序列化成 config YAML
  const [configRows, setConfigRows] = useState<ConfigParamRow[]>(() =>
    yamlToParamRows(seed?.configYaml ?? tpl?.configYaml ?? 'max-model-len: 16384'),
  )
  const [configBlocked, setConfigBlocked] = useState<string | null>(null)
  // KTransformer 结构化参数（不走 config YAML）
  const [ktOptions, setKtOptions] = useState<KtOptionsConfig>(
    seed?.ktOptions ?? tpl?.ktOptions ?? DEFAULT_KT_OPTIONS,
  )
  const [headEnvs, setHeadEnvs] = useState<CfgEnvRow[]>(() => toEnvRows(seed?.headEnvs ?? tpl?.headEnvs))
  const [workerEnvs, setWorkerEnvs] = useState<CfgEnvRow[]>(() =>
    toEnvRows(seed?.workerEnvs ?? tpl?.workerEnvs),
  )
  const [costDetailOpen, setCostDetailOpen] = useState(false)
  // 已套用的部署模板（顶部蓝色提示条）
  const [appliedTpl, setAppliedTpl] = useState<DeployTemplate | null>(tpl ?? null)
  const [tplPickerOpen, setTplPickerOpen] = useState(false)
  // 导入弹窗的作用域：只有原生部署需要批量粘贴（启动命令 / 环境变量），托管模式走标准表单
  type ImportScope = 'nativeCommand' | 'envNative'
  const [importScope, setImportScope] = useState<ImportScope | null>(null)
  // 「存为模板」弹窗
  const [saveTplOpen, setSaveTplOpen] = useState(false)
  const [saveTplDone, setSaveTplDone] = useState(false)
  const [envBlocked, setEnvBlocked] = useState<string | null>(null)
  // 弹性模式：编辑回显 > 模板 > 常规
  const templateElastic: 'resident' | 'serverless' | 'metric' =
    tpl?.elasticMode === 'Serverless 模式' ? 'serverless' : tpl?.elasticMode === '指标模式' ? 'metric' : 'resident'
  const [elastic, setElastic] = useState<'resident' | 'serverless' | 'metric'>(
    previewElastic ?? (seed ? seedMode : templateElastic),
  )
  // 指标模式（按算力指标调整模型副本范围）
  const [metricSource, setMetricSource] = useState<'builtin' | 'custom'>(previewSource ?? 'builtin')
  const [conds, setConds] = useState<MetricCond[]>([{ id: 1, key: '', th: '' }])
  const [condJoin, setCondJoin] = useState<'and' | 'or'>('and')
  const [metricAgg, setMetricAgg] = useState('avg')
  const [customQuery, setCustomQuery] = useState(previewExpr ?? '')
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [scaleDownHold, setScaleDownHold] = useState('600')
  const [metricMinReplicas, setMetricMinReplicas] = useState('1')
  const [metricMaxReplicas, setMetricMaxReplicas] = useState('4')
  const [replicas, setReplicas] = useState('1')
  const [minReplicas, setMinReplicas] = useState(seedElastic?.minReplicas ?? '1')
  const [maxReplicas, setMaxReplicas] = useState(seedElastic?.maxReplicas ?? '1')
  const [shrinkWindow, setShrinkWindow] = useState(onlyNumber(seedElastic?.shrinkWindow) || '600')
  const [targetReq, setTargetReq] = useState(seedElastic?.targetRequests ?? '10.0')
  const [maxReq, setMaxReq] = useState(seedElastic?.maxRequests ?? '20.0')

  // 算力型号来自「资源规格 → 算力规格」的选中行（不是独立选择）
  const selectedSpec = specIdx !== null ? SPECS[specIdx] : null
  const selectedModel = selectedSpec?.model ?? null
  const metricList = selectedModel ? GPU_METRICS[selectedModel] ?? [] : []

  // 行级架构：未手动切换时取规格自带架构
  const archOfRow = (idx: number): CpuArch => rowArch[idx] ?? normalizeArch(SPECS[idx]?.arch) ?? 'amd64'
  // 当前规格的加速卡厂商与系统架构：官方镜像的匹配依据
  const selectedVendor = vendorOfSpecModel(selectedModel)
  const selectedArch = specIdx !== null ? archOfRow(specIdx) : undefined

  // 算力型号多选的可选项：按出现顺序去重
  const distinctModels = useMemo(() => Array.from(new Set(SPECS.map((s) => s.model))), [])

  // 官方镜像：未选规格时不预筛（避免先展示全部再闪回）
  const officialCandidates = useMemo<ImageCandidate[]>(() => {
    if (specIdx === null) return []
    return listInferenceCandidates('official', {
      framework,
      vendor: selectedVendor,
      arch: selectedArch,
    })
  }, [specIdx, framework, selectedVendor, selectedArch])

  // 私有镜像：全量展示，不按框架 / 厂商 / 架构过滤
  const privateCandidates = useMemo<ImageCandidate[]>(() => listInferenceCandidates('private'), [])
  const imageCandidates = imageSource === 'official' ? officialCandidates : privateCandidates
  const selectedCandidate = imageCandidates.find((c) => c.key === imageKey) ?? null
  // 官方镜像下拉置灰：未选规格或无适配候选时不降级为任意镜像
  const officialLocked =
    imageSource === 'official' && (specIdx === null || officialCandidates.length === 0)

  // 官方镜像随框架 / 规格变化自动重匹配：命中最新（列表首位）并给一次提示
  useEffect(() => {
    if (imageSource === 'official') {
      if (specIdx === null) {
        setImageKey('')
        setImageAutoHint(null)
        return
      }
      if (officialCandidates.some((c) => c.key === imageKey)) {
        setImageError(null)
        return
      }
      if (officialCandidates.length > 0) {
        setImageKey(officialCandidates[0].key)
        setImageError(null)
        setImageAutoHint(imageKey ? '推理框架或算力规格变更，已自动切换为最新适配镜像' : null)
        return
      }
      setImageKey('')
      setImageAutoHint(null)
      return
    }
    // 私有镜像：不自动硬选，仅清理失效选项
    setImageAutoHint(null)
    if (imageKey && !privateCandidates.some((c) => c.key === imageKey)) setImageKey('')
  }, [imageSource, officialCandidates, privateCandidates, imageKey, specIdx])

  // 按资源池 / 算力型号 / 算力数量筛选规格行
  const visibleSpecs = SPECS.map((s, idx) => ({ ...s, idx })).filter((s) => {
    if (!pool) return false
    if (selectedModels.length > 0 && !allModel && !selectedModels.includes(s.model)) return false
    if (count !== '全部' && s.count !== `${count}卡`) return false
    return true
  })

  // 共享内存容量（Gi）按选中规格内存 × 百分比实时换算
  const specRamGi = selectedSpec ? Number(selectedSpec.ram.replace(/[^\d.]/g, '')) || 0 : 0
  const shmGi = ((specRamGi * (Number(shm) || 0)) / 100).toFixed(2)

  // 费用预估：选中规格单价 × 副本数（包年包月按 720h × 0.85 折算月价）
  const activeReplicaCount = isNative
    ? 1
    : Math.max(
        1,
        Number(
          elastic === 'resident'
            ? replicas
            : elastic === 'serverless'
              ? minReplicas
              : metricMinReplicas,
        ) || 1,
      )
  const unitPrice = selectedSpec
    ? billing === 'payg'
      ? selectedSpec.price
      : Number((selectedSpec.price * 720 * 0.85).toFixed(2))
    : 0
  const totalPrice = Number((unitPrice * activeReplicaCount).toFixed(2))
  const priceUnit = billing === 'payg' ? '/小时' : '/月'
  const formatPrice = (v: number) => (v === 0 ? '0' : v.toFixed(2))
  // 套用模板：只覆盖「运行 / 推理 / 配置」相关字段，不动实例名、资源池、规格
  const applyTemplate = (t: DeployTemplate) => {
    setAppliedTpl(t)
    setTplPickerOpen(false)
    setRuntimeMode(t.runtimeMode === '原生部署' ? 'native' : 'managed')
    setFramework(t.framework)
    setShm(t.shmPercent)
    if (t.runtimeMode === '原生部署') {
      setStartupCommand(t.startupCommand ?? NATIVE_CMD_TEMPLATES[t.framework] ?? NATIVE_CMD_TEMPLATES.vLLM)
      setCmdTouched(Boolean(t.startupCommand))
      setNativeEnvs(toEnvRows(t.nativeEnvs))
      return
    }
    setDeployMode(t.deployMode === '分布式并行' ? 'dist' : 'simple')
    setTp(t.parallel?.tp ?? '')
    setPp(t.parallel?.pp ?? '')
    setDp(t.parallel?.dp ?? '')
    setEp(t.parallel?.ep ?? false)
    setConfigRows(yamlToParamRows(t.configYaml ?? 'max-model-len: 16384'))
    setConfigBlocked(null)
    setKtOptions(t.ktOptions ?? DEFAULT_KT_OPTIONS)
    setWorkerEnvs(toEnvRows(t.workerEnvs))
    setHeadEnvs(toEnvRows(t.headEnvs))
    setElastic(t.elasticMode === 'Serverless 模式' ? 'serverless' : t.elasticMode === '指标模式' ? 'metric' : 'resident')
  }

  // 环境变量合并：merge 按 key 覆盖同名列再追加新列，replace 直接整体替换
  const mergeEnvRows = (
    prev: CfgEnvRow[],
    incoming: CfgEnvRow[],
    mode: 'merge' | 'replace',
  ): CfgEnvRow[] => {
    if (incoming.length === 0) return prev
    if (mode === 'replace') return incoming
    const byKey = new Map(incoming.map((r) => [r.key.trim(), r]))
    const kept = prev.map((r) => byKey.get(r.key.trim()) ?? r)
    const existed = new Set(prev.map((r) => r.key.trim()))
    return [...kept, ...incoming.filter((r) => !existed.has(r.key.trim()))]
  }

  // 导入结果落地：严格按 importScope 路由，只写该作用域对应的一份数据
  const applyImport = (payload: {
    command: string
    envs: { key: string; value: string }[]
    mergeMode: 'merge' | 'replace'
  }) => {
    const scope = importScope
    if (!scope) return
    const envRows: CfgEnvRow[] = payload.envs.map((r, i) => ({ id: Date.now() + i, key: r.key, value: r.value }))

    // 原生部署才可能带启动命令；环境变量统一落到 nativeEnvs
    if (scope === 'nativeCommand' && payload.command) {
      setStartupCommand(
        payload.mergeMode === 'replace' || !startupCommand
          ? payload.command
          : `${startupCommand}\n${payload.command}`,
      )
      setCmdTouched(true)
      setCmdError(false)
    }
    setNativeEnvs((prev) => mergeEnvRows(prev, envRows, payload.mergeMode))
    setEnvBlocked(null)
    setImportScope(null)
  }

  // 存为模板：把当前「整单运行配置」打包
  const buildTemplate = (name: string, description: string): DeployTemplate => ({
    id: `tpl-${Date.now()}`,
    name,
    description,
    source: 'custom',
    creator: 'admin',
    updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    runtimeMode: RUNTIME_LABEL[runtimeMode],
    framework,
    recommendedSpec: selectedSpec ? `${selectedSpec.model} · ${selectedSpec.count}` : '未指定',
    shmPercent: shm,
    deployMode: isNative ? undefined : deployMode === 'dist' ? '分布式并行' : '简易模式',
    parallel: isNative || deployMode !== 'dist' ? undefined : { tp, pp, dp, ep },
    configYaml: isNative || framework === 'KTransformer' ? undefined : paramRowsToYaml(configRows),
    ktOptions: isNative || framework !== 'KTransformer' ? undefined : ktOptions,
    startupCommand: isNative ? startupCommand : undefined,
    nativeEnvs: isNative ? toEnvItems(nativeEnvs) : undefined,
    workerEnvs: isNative ? undefined : toEnvItems(workerEnvs),
    headEnvs: isNative ? undefined : toEnvItems(headEnvs),
    elasticMode: isNative
      ? '常规模式'
      : elastic === 'resident'
        ? '常规模式'
        : elastic === 'serverless'
          ? 'Serverless 模式'
          : '指标模式',
    tags: ['自定义'],
  })

  // 「存为模板」弹窗里的整单摘要：让人一眼确认存了什么、没存什么
  const templateSummary = (): { label: string; value: string }[] => {
    const nonEmpty = (s: string) => s.split('\n').filter((l) => l.trim()).length
    const envCount = isNative ? nativeEnvs.length : workerEnvs.length + headEnvs.length
    const configDesc = isNative
      ? `启动命令 ${nonEmpty(startupCommand)} 行`
      : framework === 'KTransformer'
        ? `ktOptions · ${ktOptions.method} / ${ktOptions.attentionBackend}`
        : `${configRows.filter((r) => r.key.trim()).length} 项推理参数`
    const rows: { label: string; value: string }[] = [
      { label: '运行模式', value: RUNTIME_LABEL[runtimeMode] },
      { label: '推理框架', value: framework },
      {
        label: '部署模式',
        value: isNative ? '原生部署（单副本）' : deployMode === 'dist' ? '分布式并行' : '简易模式',
      },
    ]
    if (!isNative && deployMode === 'dist') {
      rows.push({
        label: '模型并行',
        value: `TP ${tp || '-'} / PP ${pp || '-'} / DP ${dp || '-'}${ep ? ' / EP 启用' : ''}`,
      })
    }
    rows.push(
      {
        label: '弹性模式',
        value: isNative
          ? '固定单副本'
          : elastic === 'resident'
            ? '常规模式'
            : elastic === 'serverless'
              ? 'Serverless 模式'
              : '指标模式',
      },
      { label: '配置项', value: configDesc },
      { label: '环境变量', value: `${envCount} 条` },
    )
    return rows
  }

  // 提交：把表单状态组装成列表可用的载荷
  const handleSubmit = () => {
    if (!name.trim()) {
      setNameError(true)
      return
    }
    setNameError(false)
    // 官方推理镜像必须依赖算力规格（厂商 + 架构）才能筛选，未选则无法继续
    if (imageSource === 'official' && specIdx === null) {
      setSpecError(true)
      setImageError('请先在上方选择算力规格以匹配官方镜像')
      return
    }
    // 镜像为必备项：官方无适配镜像时直接硬拦截（不做降级）
    if (!selectedCandidate) {
      setImageError(
        imageSource === 'official'
          ? '当前组合暂无适配的官方镜像，请调整框架/规格或切换为私有镜像'
          : '请选择私有镜像',
      )
      return
    }
    setImageError(null)
    // 原生部署：启动命令是核心输入，必填
    if (isNative && !startupCommand.trim()) {
      setCmdError(true)
      return
    }
    setCmdError(false)
    // 平台托管 + vLLM / SGLang：受管 / 非法 / 重复的参数名会与平台注入打架，直接拦截
    if (!isNative && framework !== 'KTransformer') {
      const blockedParams = blockedParamKeys(configRows)
      if (blockedParams.length > 0) {
        setAdvanced(true)
        setConfigBlocked(blockedParams.join('、'))
        return
      }
    }
    setConfigBlocked(null)
    // 受管变量与非法键名会与平台注入冲突，直接拦截
    const blocked = blockedEnvKeys(isNative ? nativeEnvs : [...workerEnvs, ...headEnvs])
    if (blocked.length > 0) {
      setAdvanced(true)
      setEnvBlocked(blocked.join('、'))
      return
    }
    setEnvBlocked(null)
    // 指标模式的指标目录来自「算力规格」选中行, 未选则无法判定指标
    if (!isNative && elastic === 'metric' && specIdx === null) {
      setSpecError(true)
      return
    }
    setSpecError(false)
    // 自定义表达式: 必须写完整判断条件, 且能收敛为单值
    if (!isNative && elastic === 'metric' && metricSource === 'custom') {
      if (!customQuery.trim()) {
        setExprError('empty')
        return
      }
      if (!/[<>]|[=!]=/.test(customQuery)) {
        setExprError('noCompare')
        return
      }
      setExprError(null)
    }
    const specRow = specIdx !== null ? SPECS[specIdx] : null
    const specText = specRow
      ? `${specRow.model === '英伟达 H100' ? 'Nvidia H100' : specRow.model}（${specRow.mem}）*${specRow.count.replace('卡', '')},CPU ${specRow.cpu}...`
      : 'Nvidia H100（81559Mi）*1,CPU 32核...'
    const modelLabel =
      mode === 'edit' && !model && seed
        ? seed.model // 编辑态: 下拉未覆盖该模型时保持原值，避免改坏数据
        : model === 'qwen2.5-0.5b'
          ? '官方 Qwen2.5-0.5B'
          : model === 'qwen3.5-35b-a3b'
            ? '官方 Qwen3.5-35B-A3B'
            : '官方 Qwen3.5-35B-A3B'
    const elasticMode: '常规模式' | 'Serverless 模式' | '指标模式' =
      elastic === 'resident' ? '常规模式' : elastic === 'serverless' ? 'Serverless 模式' : '指标模式'
    const aggLabel = { avg: '平均值', max: '最大值', sum: '求和' }[metricAgg] ?? '平均值'

    const elasticDetail: ServicePayload['elastic'] =
      elastic === 'resident'
        ? { mode: '常规模式', replicas }
        : elastic === 'serverless'
          ? {
              mode: 'Serverless 模式',
              minReplicas,
              maxReplicas,
              shrinkWindow: `${shrinkWindow} 秒`,
              targetRequests: targetReq,
              maxRequests: maxReq,
            }
          : metricSource === 'custom'
            ? {
                mode: '指标模式',
                source: '自定义 PromQL',
                expr: customQuery,
                minReplicas: metricMinReplicas,
                maxReplicas: metricMaxReplicas,
                shrinkWindow: `${scaleDownHold} 秒`,
              }
            : {
                mode: '指标模式',
                source: '内置指标',
                conditions: condRows.map((r) => ({
                  text: `${r.metric?.name ?? ''} ≥ ${r.th}${r.metric?.unit ? ` ${r.metric.unit}` : ''}`,
                })),
                join: condJoin,
                agg: aggLabel,
                minReplicas: metricMinReplicas,
                maxReplicas: metricMaxReplicas,
                shrinkWindow: `${scaleDownHold} 秒`,
              }

    onSubmit?.({
      name: name.trim(),
      framework,
      model: modelLabel,
      pool,
      priority,
      scene: SCENE_LABEL[scene],
      runtimeMode: RUNTIME_LABEL[runtimeMode],
      startupCommand: isNative ? startupCommand.trim() : undefined,
      nativeEnvs: isNative ? toEnvItems(nativeEnvs) : undefined,
      configYaml:
        !isNative && framework !== 'KTransformer' ? paramRowsToYaml(configRows) : undefined,
      ktOptions: !isNative && framework === 'KTransformer' ? ktOptions : undefined,
      workerEnvs: isNative ? undefined : toEnvItems(workerEnvs),
      headEnvs: isNative ? undefined : toEnvItems(headEnvs),
      templateUrlId: appliedTpl?.id,
      deployMode: isNative ? '原生部署' : deployMode === 'dist' ? '分布式并行' : '简易模式',
      modelReplicas: isNative
        ? '1'
        : elastic === 'resident'
          ? replicas
          : elastic === 'serverless'
            ? `${minReplicas}–${maxReplicas}`
            : `${metricMinReplicas}–${metricMaxReplicas}`,
      elasticMode: isNative ? '常规模式' : elasticMode,
      spec: specText,
      specArch: selectedArch,
      image: {
        source: imageSource,
        mirrorId: selectedCandidate.mirrorId,
        name: selectedCandidate.name,
        tag: selectedCandidate.tag,
        address: selectedCandidate.address,
        arch: selectedCandidate.arch,
        vendor: selectedCandidate.vendor,
        framework: selectedCandidate.framework,
      },
      elastic: isNative ? { mode: '常规模式', replicas: '1' } : elasticDetail,
    })
  }

  // KTransformer 暂不支持 Serve 自带的请求驱动弹性与指标驱动弹性
  const ktLimited = framework === 'KTransformer'
  const metricOf = (key: string) => metricList.find((m) => m.key === key)
  // 条件行: 未选指标时默认第一项, 未填阈值时用该指标推荐值
  const condRows = conds.map((c) => {
    const m = metricOf(c.key) ?? metricList[0]
    return { ...c, metric: m, th: c.th !== '' ? c.th : m ? String(m.def) : '' }
  })
  // 自定义 PromQL 联想: 取表达式末尾的标识符作为过滤词
  const typingToken = (customQuery.match(/[a-zA-Z0-9_.]*$/) ?? [''])[0]
  const suggestions = typingToken
    ? PROM_METRICS.filter((m) => m.name.includes(typingToken))
    : PROM_METRICS

  // 副本区间: min > max 非法; min == max 合法（等价固定副本）
  const replicaInvalid = Number(metricMinReplicas) > Number(metricMaxReplicas)
  const replicaFixed =
    metricMinReplicas !== '' &&
    metricMaxReplicas !== '' &&
    Number(metricMinReplicas) === Number(metricMaxReplicas)

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#f2f3f5] p-3.5">
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-[6px] border border-[#ebeef5] bg-white shadow-[0_1px_6px_rgba(0,0,0,0.05)]">
      {/* 页头 */}
      <div className="shrink-0 h-12 px-6 flex items-center gap-2.5 border-b border-[#f0f1f3]">
        <button
          onClick={onBack}
          className="text-[#646a73] hover:text-[#1668ff]"
          title="返回推理实例"
        >
          <ArrowLeft size={15} />
        </button>
        <span className="w-px h-3.5 bg-[#d9dce3]" />
        <h1 className="text-[14px] font-medium text-[#1f2329]">
          {mode === 'edit' ? '编辑内部推理实例' : '创建内部推理实例'}
        </h1>

        {/* 部署模板快选：只覆盖运行 / 推理 / 配置，不动实例名与规格 */}
        {mode === 'create' && (templates?.length ?? 0) > 0 && (
          <div className="ml-auto flex items-center gap-2.5">
            <NewTag code="F-TPL" compact />
            <div className="relative">
              <button
                type="button"
                onClick={() => setTplPickerOpen((v) => !v)}
                className={cn(
                  'flex h-8 items-center gap-2 rounded-[4px] border px-3 text-[12px] transition-colors',
                  appliedTpl
                    ? 'border-[#b9d4ff] bg-[#f2f7ff] text-[#1668ff]'
                    : 'border-[#dfe2e8] bg-white text-[#4e5969] hover:border-[#1668ff] hover:text-[#1668ff]',
                )}
              >
                <span className="max-w-[220px] truncate">
                  {appliedTpl ? `已套用：${appliedTpl.name}` : '从部署模板填充'}
                </span>
                <ChevronDown
                  size={12}
                  className={cn('shrink-0 transition-transform', tplPickerOpen && 'rotate-180')}
                />
              </button>
              {tplPickerOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setTplPickerOpen(false)} />
                  <div className="absolute right-0 top-[38px] z-20 max-h-[320px] w-[420px] overflow-y-auto rounded-[6px] border border-[#ebeef5] bg-white py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.10)]">
                    {templates?.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => applyTemplate(t)}
                        className="flex w-full flex-col gap-1 px-3.5 py-2.5 text-left hover:bg-[#f7f8fa]"
                      >
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[13px] text-[#1f2329]">{t.name}</span>
                          <span className="shrink-0 rounded-[3px] bg-[#f4f6fa] px-1.5 text-[11px] leading-5 text-[#646a73]">
                            {t.framework}
                          </span>
                          <span className="shrink-0 rounded-[3px] bg-[#f4f6fa] px-1.5 text-[11px] leading-5 text-[#646a73]">
                            {t.runtimeMode}
                          </span>
                        </span>
                        <span className="line-clamp-2 text-[12px] leading-5 text-[#99a1ad]">
                          {t.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            {appliedTpl && (
              <button
                type="button"
                onClick={() => setAppliedTpl(null)}
                className="text-[12px] text-[#8f959e] hover:text-[#1668ff]"
              >
                取消套用
              </button>
            )}
          </div>
        )}
      </div>

      {/* 表单区 */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        {/* 基本信息 */}
        <Section title="基本信息" divider={false}>
          <Field label="部署场景" required>
            <div className="flex items-center gap-5 h-9">
              {(['center', 'edge'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={mode === 'edit'}
                  title={mode === 'edit' ? '部署场景创建后不可修改' : undefined}
                  onClick={() => setScene(key)}
                  className={cn(
                    'flex items-center gap-1.5 text-[13px]',
                    scene === key ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    mode === 'edit' && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <Radio checked={scene === key} />
                  {SCENE_LABEL[key]}
                </button>
              ))}
            </div>
          </Field>

          {/* 运行模式：与部署场景正交，区分平台封装的企业级部署与兼容原生启动方式 */}
          <Field label="运行模式" required alignTop tag={<NewTag code="F-NATIVE" compact />}>
            <div className="flex items-stretch gap-2.5">
              {([
                {
                  key: 'managed' as const,
                  title: '平台托管',
                  badge: '企业级',
                  badgeClass: 'bg-[#e8f2ff] text-[#1668ff]',
                  desc: '基于 Ray 托管，支持分布式并行与弹性伸缩',
                },
                {
                  key: 'native' as const,
                  title: '原生部署',
                  badge: '兼容模式',
                  badgeClass: 'bg-[#f2f3f5] text-[#646a73]',
                  desc: '直接运行原生启动命令，单机单副本，无弹性伸缩',
                },
              ]).map((m) => (
                <button
                  key={m.key}
                  type="button"
                  disabled={mode === 'edit'}
                  title={mode === 'edit' ? '运行模式创建后不可修改' : undefined}
                  onClick={() => setRuntimeMode(m.key)}
                  className={cn(
                    'w-[280px] text-left rounded-[4px] border px-4 py-3 transition-colors',
                    runtimeMode === m.key
                      ? 'border-[#1668ff] bg-[#f6f9ff]'
                      : 'border-[#e2e5ec] bg-white hover:border-[#b9d4ff]',
                    mode === 'edit' && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <span
                    className={cn(
                      'flex items-center gap-2 text-[13px]',
                      runtimeMode === m.key ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    )}
                  >
                    <Radio checked={runtimeMode === m.key} />
                    {m.title}
                    <span
                      className={cn(
                        'rounded-[3px] px-2 text-[11px] font-normal leading-4',
                        m.badgeClass,
                      )}
                    >
                      {m.badge}
                    </span>
                  </span>
                  <span className="mt-1.5 block text-[12px] leading-5 text-[#646a73]">{m.desc}</span>
                </button>
              ))}
            </div>
          </Field>

          <Field
            label="实例名称"
            required
            hint={nameError ? <span className="text-[#f53f3f]">请输入实例名称</span> : undefined}
          >
            <div className={cn('relative', FIELD_W)}>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value.slice(0, 56))
                  setNameError(false)
                }}
                placeholder="请输入实例名称"
                className={cn(INPUT, 'w-full pr-14', nameError && 'border-[#f53f3f]')}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#c9cdd4]">
                {name.length} / 56
              </span>
            </div>
          </Field>

          <Field
            label="推理框架"
            required
            hint="一般情况推荐选择 vLLM 或 SGLang，如果需要 CPU offload 能力请选择 KTransformer"
          >
            <Dropdown
              width={FIELD_W}
              value={framework}
              disabled={mode === 'edit'}
              title={mode === 'edit' ? '推理框架创建后不可修改' : undefined}
              options={[
                { value: 'vLLM', label: 'vLLM' },
                { value: 'SGLang', label: 'SGLang' },
                { value: 'KTransformer', label: 'KTransformer' },
              ]}
              onChange={(v) => {
                setFramework(v)
                if (v === 'KTransformer') setElastic('resident')
                // 未手动改过命令时，跟随框架切换到对应模板
                if (!cmdTouched) {
                  setStartupCommand(NATIVE_CMD_TEMPLATES[v] ?? NATIVE_CMD_TEMPLATES.vLLM)
                }
              }}
            />
          </Field>

          <Field
            label="选择模型"
            required
            hint={
              isNative
                ? '原生部署下，所选模型将以只读方式挂载到容器内的 $MODEL_PATH，可在下方启动命令中直接引用'
                : undefined
            }
          >
            <div className="space-y-2">
              <div className="flex items-center gap-5 h-9">
                <button
                  type="button"
                  onClick={() => mode !== 'edit' && setModelSource('official')}
                  disabled={mode === 'edit'}
                  className={cn(
                    'flex items-center gap-1.5 text-[13px]',
                    modelSource === 'official' ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    mode === 'edit' && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <Radio checked={modelSource === 'official'} />
                  官方模型
                </button>
                <button
                  type="button"
                  onClick={() => mode !== 'edit' && setModelSource('private')}
                  disabled={mode === 'edit'}
                  className={cn(
                    'flex items-center gap-1.5 text-[13px]',
                    modelSource === 'private' ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    mode === 'edit' && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <Radio checked={modelSource === 'private'} />
                  私有模型
                </button>
              </div>
              <Dropdown
                width={FIELD_W}
                value={model}
                disabled={mode === 'edit'}
                title={mode === 'edit' ? '模型创建后不可修改' : undefined}
                placeholder="请选择模型"
                options={[
                  { value: 'qwen3.5-35b-a3b', label: 'Qwen3.5-35B-A3B' },
                  { value: 'qwen2.5-0.5b', label: 'Qwen2.5-0.5B' },
                ]}
                onChange={setModel}
              />
            </div>
          </Field>

          <Field label="描述" alignTop>
            <div className={cn('relative', FIELD_W)}>
              <textarea
                value={desc}
                onChange={(e) => setDesc(e.target.value.slice(0, 500))}
                className="w-full h-[100px] rounded-[4px] border border-[#e2e5ec] bg-white px-3 py-2 text-[13px] text-[#1f2329] outline-none resize-none transition-colors hover:border-[#c2c8d5] focus:border-[#1668ff] focus:shadow-[0_0_0_2px_rgba(22,104,255,0.08)]"
              />
              <span className="absolute right-2 bottom-1.5 text-[11px] text-[#c9cdd4]">
                {desc.length} / 500
              </span>
            </div>
          </Field>
        </Section>

        {/* 资源规格 */}
        <Section title="资源规格">
          <Field label="资源池" required>
            <Dropdown
              width={FIELD_W}
              value={pool}
              placeholder="请选择资源池"
              options={[
                { value: 'nv-h100-gpu（nv-zhanghu-ceshi）', label: 'nv-h100-gpu（nv-zhanghu-ceshi）' },
              ]}
              onChange={(v) => {
                setPool(v)
                if (!v) setSpecIdx(null)
              }}
            />
          </Field>

          <Field label="付费类型" required alignTop>
            <div className="flex items-stretch gap-3">
              {[
                { key: 'payg' as const, title: '按量付费', desc: '先使用后付费' },
                { key: 'subscription' as const, title: '包年包月', desc: '先付费后使用' },
              ].map((item) => {
                const active = billing === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setBilling(item.key)}
                    className={cn(
                      'flex min-w-[160px] items-center gap-2.5 rounded-[4px] border px-4 py-3 text-left transition-colors',
                      active
                        ? 'border-[#1668ff] bg-[#f6f9ff]'
                        : 'border-[#e2e5ec] bg-white hover:border-[#b9d4ff]',
                    )}
                  >
                    <Radio checked={active} />
                    <span className="flex flex-col">
                      <span
                        className={cn(
                          'text-[12px] font-medium leading-4',
                          active ? 'text-[#1668ff]' : 'text-[#1f2329]',
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="mt-1 text-[11px] leading-4 text-[#8f959e]">{item.desc}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </Field>

          <Field label="算力型号">
            <div className="flex min-h-8 flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-[#1f2329]">
              <button
                type="button"
                onClick={() => {
                  setAllModel(!allModel)
                  setSelectedModels([])
                }}
                className="flex items-center gap-1.5"
              >
                <CheckBox checked={allModel} />
                全部
              </button>
              {pool &&
                distinctModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setAllModel(false)
                      setSelectedModels((prev) =>
                        prev.includes(m) ? prev.filter((it) => it !== m) : [...prev, m],
                      )
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <CheckBox checked={!allModel && selectedModels.includes(m)} />
                    {m}
                  </button>
                ))}
            </div>
          </Field>

          <Field label="算力数量" required>
            <div className="inline-flex">
              {(pool ? ['全部', '1', '2'] : ['全部']).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCount(c)}
                  className={cn(
                    'h-8 px-3.5 text-[13px] border border-[#e2e5ec] -ml-px first:ml-0 first:rounded-l-[4px] last:rounded-r-[4px]',
                    count === c
                      ? 'bg-[#1668ff] border-[#1668ff] text-white'
                      : 'bg-white text-[#1f2329] hover:text-[#1668ff]',
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>

          <Field
            label="算力规格"
            required
            alignTop
            hint={specError ? <span className="text-[#f53f3f]">请先选择算力规格</span> : undefined}
          >
            <div className="overflow-x-auto rounded-[4px]">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="bg-[#f5f7fb] text-[#4e5969]">
                    <th className="w-8" />
                    {SPEC_COLS.map((c) => (
                      <th
                        key={c}
                        className={cn(
                          'text-left font-medium py-3 pr-4 whitespace-nowrap',
                          COL_W[c],
                        )}
                      >
                        <span className="inline-flex items-center gap-1">
                          {c}
                          {c === '系统架构' && (
                            <span title="节点 CPU 系统架构（x86_64 / arm64）" className="inline-flex">
                              <Info size={12} className="text-[#4e5969]" />
                            </span>
                          )}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleSpecs.length === 0 ? (
                    <tr className="border-t border-[#f0f1f3]">
                      <td colSpan={SPEC_COLS.length + 1} className="py-6 text-center text-[12px] text-[#8f959e]">
                        暂无数据
                      </td>
                    </tr>
                  ) : (
                    visibleSpecs.map((s) => (
                      <tr
                        key={s.idx}
                        onClick={() => {
                          setSpecIdx(s.idx)
                          setSpecError(false)
                        }}
                        className={cn(
                          'border-b border-[#f0f2f5] cursor-pointer transition-colors',
                          specIdx === s.idx ? 'bg-[#f2f7ff]' : 'hover:bg-[#f9fafc]',
                        )}
                      >
                        <td className="pl-4 py-3.5">
                          <Radio checked={specIdx === s.idx} />
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.model}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.virt}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.count}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.ratio}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.mem}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">
                          {s.arches && s.arches.length > 1 ? (
                            <select
                              value={archOfRow(s.idx)}
                              title="该规格支持多架构，可按节点实际架构切换"
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => {
                                e.stopPropagation()
                                const next = e.target.value as CpuArch
                                setRowArch((prev) => ({ ...prev, [s.idx]: next }))
                                setSpecIdx(s.idx)
                                setSpecError(false)
                              }}
                              className="h-8 w-[124px] rounded-[4px] border border-[#e2e5ec] bg-white px-2.5 text-[13px] text-[#1f2329] outline-none focus:border-[#1668ff]"
                            >
                              {s.arches.map((a) => (
                                <option key={a} value={a}>
                                  {a}
                                </option>
                              ))}
                            </select>
                          ) : (
                            archOfRow(s.idx)
                          )}
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.cpu}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.ram}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.disk}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.over}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap text-[#1f2329]">{s.net}</td>
                        <td className="py-1.5 pr-3 whitespace-nowrap text-[#f53f3f]">
                          ¥
                          {billing === 'payg'
                            ? `${s.price.toFixed(2)}/小时`
                            : `${(s.price * 720 * 0.85).toFixed(2)}/月`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Field>

          <Field label="共享内存" required>
            <div className="flex items-center gap-2">
              <div className="flex items-stretch h-9 w-[440px] rounded-[4px] border border-[#e2e5ec] bg-white overflow-hidden focus-within:border-[#1668ff]">
                <span className="flex items-center px-3 bg-[#f7f8fa] border-r border-[#e2e5ec] text-[13px] text-[#646a73] whitespace-nowrap shrink-0">
                  内存百分比
                </span>
                <input
                  value={shm}
                  onChange={(e) => setShm(e.target.value.replace(/[^\d]/g, ''))}
                  className="flex-1 min-w-0 px-3 text-[13px] text-[#1f2329] outline-none"
                />
                <span className="flex items-center px-3 bg-[#f7f8fa] border-l border-[#e2e5ec] text-[13px] text-[#646a73] shrink-0">
                  %
                </span>
              </div>
              <span className="text-[13px] text-[#1f2329]">{shmGi}Gi</span>
            </div>
          </Field>

          {/* 调度策略（可折叠） */}
          <div className="flex items-center gap-2 pt-2">
            <span className="w-[144px] text-right text-[13px] font-medium text-[#1668ff]">调度策略</span>
            <button
              type="button"
              onClick={() => setScheduleOpen(!scheduleOpen)}
              className="flex h-4 w-4 items-center justify-center rounded-[4px] border border-[#1668ff] text-[#1668ff] hover:bg-[#eef4ff]"
              title={scheduleOpen ? '收起调度策略' : '展开调度策略'}
            >
              {scheduleOpen ? <Minus size={11} /> : <Plus size={11} />}
            </button>
          </div>

          {scheduleOpen && (
            <div className="space-y-5">
              <Field label="负载优先级">
                <div className="space-y-1.5">
                  <div className="inline-flex">
                    {['低', '中', '高', '最高'].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={cn(
                          'h-8 px-3.5 text-[13px] border border-[#e2e5ec] -ml-px first:ml-0 first:rounded-l-[4px] last:rounded-r-[4px]',
                          priority === p
                            ? 'bg-[#1668ff] border-[#1668ff] text-white'
                            : 'bg-white text-[#1f2329] hover:text-[#1668ff]',
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8f959e]">
                    <span>优先级越高，算力分配越优先</span>
                    <span>开启抢占后，高优先级负载可以抢占低优先级负载资源</span>
                    <span>
                      当前资源池是否允许抢占：<span className="text-[#4e5969]">否</span>
                    </span>
                  </div>
                </div>
              </Field>

              <Field label="指定加速卡调度">
                <Dropdown
                  width={FIELD_W}
                  value=""
                  placeholder="请选择加速卡（可多选）"
                  options={[]}
                  onChange={() => {}}
                />
              </Field>

              {!isNative && (
                <Field
                  label="组调度"
                  hintInline
                  hint="所有副本同时调度或不调度，避免只调度了 header 节点或只调度了 worker 节点，即占用资源，又无法工作"
                >
                  <button
                    type="button"
                    onClick={() => setGang(!gang)}
                    className="flex items-center gap-1.5 h-9 text-[13px] text-[#1f2329]"
                  >
                    <CheckBox checked={gang} />
                    启用
                  </button>
                </Field>
              )}

              <Field label="拓扑感知调度">
                <button
                  type="button"
                  onClick={() => setTopo(!topo)}
                  className="flex items-center gap-1.5 h-9 text-[13px] text-[#1f2329]"
                >
                  <CheckBox checked={topo} />
                  节点内拓扑亲和
                </button>
              </Field>
            </div>
          )}
        </Section>

        {/* 推理配置 */}
        <Section title="推理配置">
          <Field label="推理镜像" required tag={<NewTag code="F-IMAGE" compact />}>
            <div className="space-y-2">
              {/* 镜像来源：官方严格联动，私有全量展示 */}
              <div className="flex items-center gap-5 h-9 text-[13px]">
                {[
                  { key: 'official' as const, label: '官方镜像' },
                  { key: 'private' as const, label: '私有镜像' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setImageSource(opt.key)
                      setImageError(null)
                      setImageAutoHint(null)
                    }}
                    className={cn(
                      'flex items-center gap-1.5',
                      imageSource === opt.key ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    )}
                  >
                    <Radio checked={imageSource === opt.key} />
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* 镜像版本下拉：官方无适配时置灰，不降级为任意镜像；元信息内嵌在选项里 */}
              <ImageSelect
                value={imageKey}
                onChange={(key) => {
                  setImageKey(key)
                  setImageError(null)
                  setImageAutoHint(null)
                }}
                candidates={imageCandidates}
                disabled={officialLocked}
                error={Boolean(imageError)}
                placeholder={
                  imageSource === 'official'
                    ? specIdx === null
                      ? '请先在上方选择算力规格'
                      : '暂无适配的官方镜像'
                    : '请选择私有镜像'
                }
              />

              {/* 提示行：错误 > 官方联动说明 > 私有兼容提醒 */}
              {imageError ? (
                <div className="text-[11px] leading-4 text-[#f53f3f]">{imageError}</div>
              ) : imageSource === 'official' ? (
                specIdx === null ? (
                  <div className="text-[11px] leading-4 text-[#8f959e]">
                    将按所选推理框架、加速卡厂商与系统架构自动筛选官方镜像
                  </div>
                ) : officialCandidates.length === 0 ? (
                  <div className="text-[11px] leading-4 text-[#f53f3f]">
                    {`当前组合（${framework} / ${selectedVendor ?? '未知加速卡'} / ${selectedArch ?? '-'}）暂无适配的官方镜像，请调整框架/规格或切换为私有镜像`}
                  </div>
                ) : (
                  <div
                    className={cn(
                      'text-[11px] leading-4',
                      imageAutoHint ? 'text-[#1668ff]' : 'text-[#8f959e]',
                    )}
                  >
                    {imageAutoHint ??
                      `已按 ${framework} / ${selectedVendor ?? '-'} / ${selectedArch ?? '-'} 自动筛选，默认选中最新版本`}
                  </div>
                )
              ) : (
                <>
                  <div className="text-[11px] leading-4 text-[#8f959e]">
                    私有镜像全量展示，不按框架与算力规格过滤，请确认镜像与所选算力环境兼容
                  </div>
                  {selectedCandidate?.arch && selectedArch && selectedCandidate.arch !== selectedArch && (
                    <div className="text-[11px] leading-4 text-[#fa8c16]">
                      {`注意：该私有镜像标注架构为 ${selectedCandidate.arch}，与当前规格架构（${selectedArch}）不一致，请确认可运行`}
                    </div>
                  )}
                </>
              )}
            </div>
          </Field>

          <Field
            label="实例模型名称"
            required
            hint={
              isNative
                ? '用于平台侧模型注册与路由标识。若启动命令中传入 --served-model-name，请与此处保持一致（可直接引用 $SERVED_MODEL_NAME）'
                : undefined
            }
          >
            <div className="flex items-center gap-2">
              <input
                value={svcName}
                disabled={mode === 'edit'}
                title={mode === 'edit' ? '实例模型名称不可修改' : undefined}
                onChange={(e) => setSvcName(e.target.value)}
                placeholder="请输入实例模型名称"
                className={cn(INPUT, 'w-[280px]', mode === 'edit' && 'disabled:bg-[#f7f8fa] disabled:text-[#8f959e] disabled:cursor-not-allowed')}
              />
              <input
                value={svcVer}
                onChange={(e) => setSvcVer(e.target.value)}
                placeholder="请输入实例模型版本"
                className={cn(INPUT, 'w-[140px]')}
              />
            </div>
          </Field>

          {/* 启动命令：原生部署专属必填项 */}
          {isNative && (
            <Field
              label="启动命令"
              required
              alignTop
              hint={
                cmdError ? (
                  <span className="text-[#f53f3f]">请输入启动命令</span>
                ) : (
                  '命令将通过 /bin/sh -c 写入 Deployment 容器启动参数；可使用 $MODEL_PATH（模型目录）与 $SERVED_MODEL_NAME（实例模型名）。单机多卡请直接在命令中传参（如 --tensor-parallel-size），并确保并行数不超过上方所选规格的卡数。'
                )
              }
            >
              <div className="w-full">
                <div className="mb-1 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setImportScope('nativeCommand')}
                    className="text-[11px] text-[#1668ff] hover:underline"
                  >
                    从脚本导入
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStartupCommand(NATIVE_CMD_TEMPLATES[framework] ?? NATIVE_CMD_TEMPLATES.vLLM)
                      setCmdTouched(false)
                      setCmdError(false)
                    }}
                    className="text-[11px] text-[#1668ff] hover:underline"
                  >
                    恢复默认模板
                  </button>
                  <button
                    type="button"
                    onClick={() => setCmdExpanded(!cmdExpanded)}
                    title={cmdExpanded ? '收起编辑区' : '展开编辑区'}
                    className="flex h-5 w-5 items-center justify-center rounded-[4px] text-[#4e5969] hover:bg-[#f2f3f5] hover:text-[#1668ff]"
                  >
                    {cmdExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                  </button>
                </div>
                <div
                  className={cn(
                    'flex w-full overflow-hidden rounded-[4px] border bg-white font-mono text-[12px] leading-6',
                    cmdError ? 'border-[#f53f3f]' : 'border-[#ebeef5]',
                    cmdExpanded ? 'h-[320px]' : 'h-[196px]',
                  )}
                >
                  <div className="w-10 shrink-0 select-none border-r border-[#ebeef5] bg-[#f7f8fa] py-1.5 pr-2.5 text-right text-[#8f959e]">
                    {Array.from({ length: Math.max(1, startupCommand.split('\n').length) }, (_, idx) => (
                      <div key={idx}>{idx + 1}</div>
                    ))}
                  </div>
                  <div className="relative flex-1 overflow-auto">
                    <textarea
                      value={startupCommand}
                      onChange={(e) => {
                        setStartupCommand(e.target.value)
                        setCmdTouched(true)
                        setCmdError(false)
                      }}
                      spellCheck={false}
                      placeholder="vllm serve $MODEL_PATH --served-model-name $SERVED_MODEL_NAME"
                      className="h-full w-full resize-none bg-transparent px-2.5 py-1.5 font-mono text-[12px] leading-6 text-[#4e5969] outline-none placeholder:text-[#a8adb7]"
                    />
                  </div>
                </div>
              </div>
            </Field>
          )}

          {!isNative && (
            <Field label="部署模式" required alignTop>
            <div className="flex items-stretch gap-2.5">
              {[
                {
                  key: 'simple' as const,
                  title: '简易模式',
                  desc: '一般30B以下小参数或量化后模型，默认仅张量并行',
                },
                {
                  key: 'dist' as const,
                  title: '分布式并行',
                  desc: '超大参数或MoE模型大规模部署，需要多种并行策略',
                },
              ].map((m) => (
                <button
                  key={m.key}
                  onClick={() => setDeployMode(m.key)}
                  className={cn(
                    'w-[250px] text-left rounded-[4px] border px-4 py-3 transition-colors',
                    deployMode === m.key
                      ? 'border-[#1668ff] bg-[#f6f9ff]'
                      : 'border-[#e2e5ec] bg-white hover:border-[#b9d4ff]',
                  )}
                >
                  <span
                    className={cn(
                      'flex items-center gap-2 text-[13px]',
                      deployMode === m.key ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    )}
                  >
                    <Radio checked={deployMode === m.key} />
                    {m.title}
                  </span>
                  <span className="mt-1.5 block text-[12px] leading-5 text-[#646a73]">{m.desc}</span>
                </button>
              ))}
            </div>
            </Field>
          )}

          {!isNative && deployMode === 'dist' && (
            <Field label="模型并行" required alignTop>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  { label: 'TP并行', ph: '张量并行数', value: tp, onChange: setTp },
                  { label: 'PP并行', ph: '流水线并行数', value: pp, onChange: setPp },
                  { label: 'DP并行', ph: '数据并行数', value: dp, onChange: setDp },
                ].map((f) => (
                  <div key={f.label} className="min-w-0">
                    <div className="flex items-center gap-1 text-[13px] text-[#1f2329]">
                      {f.label}
                      <Info size={12} className="text-[#8f959e]" />
                    </div>
                    <input
                      value={f.value}
                      onChange={(e) => f.onChange(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder={f.ph}
                      className={cn(INPUT, 'mt-2 w-full')}
                    />
                  </div>
                ))}
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[13px] text-[#1f2329]">
                    EP并行
                    <Info size={12} className="text-[#8f959e]" />
                  </div>
                  <button
                    onClick={() => setEp(!ep)}
                    className="mt-2 flex h-8 items-center gap-1.5 text-[12px] text-[#1f2329]"
                  >
                    <CheckBox checked={ep} />
                    启用
                  </button>
                </div>
              </div>

              <div className="mt-3 rounded-[4px] bg-[#f2f7ff] px-4 py-3 text-[13px] leading-7 text-[#1668ff]">
                <p>
                  1.稠密模型：30B以下小参数模型中低并发（每秒请求低于128）推荐使用TP，高并发推荐TP +
                  DP，大参数模型推荐使用TP + PP；MoE模型：可使用TP、DP等，TP X DP &gt; 1
                  时可开启EP（详见上方“EP并行”介绍）
                </p>
                <p>2.下方弹性伸缩可设置模型副本，服务总卡数=模型副本数 X TP X PP X DP（EP开启不影响卡数）</p>
                <p>
                  3.下方算力规格指容器组（Pod）规格，Pod数量 =（模型副本 X TP X PP X DP）/规格卡数；规格卡数必须能被（TP X PP X
                  DP）整除，避免显卡闲置
                </p>
              </div>
            </Field>
          )}

          {/* 高级配置：推理参数 / KTransformer 参数 / 环境变量
              平台托管下 vLLM / SGLang 的 config 是 YAML 键值，用参数表填（枚举已知项 + 自定义参数）；
              原生部署的启动命令走「从脚本导入」，两种形态互不影响。 */}
          <div className="flex items-center gap-2 pt-2">
            <span className="w-[144px] text-right text-[13px] font-medium text-[#1668ff]">高级配置</span>
            <button
              type="button"
              onClick={() => setAdvanced(!advanced)}
              className="flex h-4 w-4 items-center justify-center rounded-[4px] border border-[#1668ff] text-[#1668ff] hover:bg-[#eef4ff]"
              title={advanced ? '收起高级配置' : '展开高级配置'}
            >
              {advanced ? <Minus size={11} /> : <Plus size={11} />}
            </button>
            <NewTag code="F-CONFIG" compact />
            {!advanced && (
              <span className="text-[11px] text-[#8f959e]">
                {isNative
                  ? '环境变量'
                  : framework === 'KTransformer'
                    ? 'KTransformer 参数 / 环境变量'
                    : '推理参数 / 环境变量'}
              </span>
            )}
          </div>
          {advanced && (
            <div className="space-y-5">
              {/* 推理参数：平台托管下 vLLM / SGLang 的 config YAML 用表格填，原生部署走启动命令 */}
              {!isNative && framework !== 'KTransformer' && (
                <Field
                  label="推理参数"
                  alignTop
                  hint={
                    configBlocked ? (
                      <span className="text-[#f53f3f]">
                        推理参数有误（平台接管 / 重复 / 非法参数名），请修正后再提交：{configBlocked}
                      </span>
                    ) : (
                      '这些参数会以键值写入 config（等价于 vLLM / SGLang 的 --flag），由 CR 控制器注入'
                    )
                  }
                >
                  <ConfigParamTable
                    framework={framework}
                    rows={configRows}
                    onChange={(rows) => {
                      setConfigRows(rows)
                      setConfigBlocked(null)
                    }}
                  />
                </Field>
              )}

              {/* KTransformer 走 CRD 结构化参数，与 YAML 二选一 */}
              {!isNative && framework === 'KTransformer' && (
                <Field label="KTransformer 参数" alignTop>
                  <KtOptionsForm value={ktOptions} onChange={setKtOptions} />
                </Field>
              )}

              {/* 环境变量：原生部署单表（Deployment 无 Head / Worker 角色，支持批量导入）；
                  平台托管分 Head / Worker 两张表，逐行添加，不提供批量导入（与现网产品一致） */}
              <Field
                label="环境变量"
                alignTop
                hint={
                  envBlocked ? (
                    <span className="text-[#f53f3f]">以下变量由平台注入，请勿手动填写：{envBlocked}</span>
                  ) : undefined
                }
              >
                {isNative ? (
                  <EnvEditor
                    rows={nativeEnvs}
                    onChange={(rows) => {
                      setNativeEnvs(rows)
                      setEnvBlocked(null)
                    }}
                    onImport={() => setImportScope('envNative')}
                    emptyHint="暂无环境变量"
                  />
                ) : (
                  <div className="w-full space-y-4">
                    <div className="space-y-1.5">
                      <div className="text-[12px] text-[#8f959e]">Head 环境变量</div>
                      <EnvEditor
                        rows={headEnvs}
                        onChange={(rows) => {
                          setHeadEnvs(rows)
                          setEnvBlocked(null)
                        }}
                        emptyHint="暂无 Head 环境变量"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[12px] text-[#8f959e]">Worker 环境变量</div>
                      <EnvEditor
                        rows={workerEnvs}
                        onChange={(rows) => {
                          setWorkerEnvs(rows)
                          setEnvBlocked(null)
                        }}
                        emptyHint="暂无 Worker 环境变量"
                      />
                    </div>
                  </div>
                )}
              </Field>
            </div>
          )}
        </Section>

        {/* 弹性伸缩：原生部署固定单副本，不支持弹性伸缩，整块隐藏 */}
        {!isNative && (
        <Section
          title="弹性伸缩"
          subtitle="弹性伸缩最小单元是一个模型副本，通过调整模型副本数实现扩缩容"
        >
          <Field
            label="弹性模式"
            required
            hint={
              ktLimited
                ? 'KTransformer 暂不支持 Serverless 与指标模式，仅支持常规模式（固定副本）'
                : elastic === 'resident'
                ? '一般用于稳定负载，无需频繁扩缩容场景'
                : elastic === 'serverless'
                  ? '一般用于负载变化较大场景，根据请求情况自动扩缩容，无需人工干预'
                  : '根据算力使用情况自动伸缩：负载升高时增加实例，负载回落后释放资源，避免算力长期闲置'
            }
          >
            <div className="flex items-center gap-5 h-9">
              <button
                onClick={() => setElastic('resident')}
                className={cn(
                  'flex items-center gap-1.5 text-[13px]',
                  elastic === 'resident' ? 'text-[#1668ff]' : 'text-[#1f2329]',
                )}
              >
                <Radio checked={elastic === 'resident'} />
                常规模式
              </button>
              <button
                onClick={() => !ktLimited && setElastic('serverless')}
                disabled={ktLimited}
                title={ktLimited ? 'KTransformer 暂不支持 Serverless 模式' : undefined}
                className={cn(
                  'flex items-center gap-1.5 text-[13px]',
                  elastic === 'serverless' ? 'text-[#1668ff]' : 'text-[#1f2329]',
                  ktLimited && 'cursor-not-allowed opacity-40',
                )}
              >
                <Radio checked={elastic === 'serverless'} />
                Serverless 模式
              </button>
              <button
                onClick={() => !ktLimited && setElastic('metric')}
                disabled={ktLimited}
                title={ktLimited ? 'KTransformer 暂不支持指标模式' : undefined}
                className={cn(
                  'flex items-center gap-1.5 text-[13px]',
                  elastic === 'metric' ? 'text-[#1668ff]' : 'text-[#1f2329]',
                  ktLimited && 'cursor-not-allowed opacity-40',
                )}
              >
                <Radio checked={elastic === 'metric'} />
                指标模式
              </button>
            </div>
          </Field>

          {elastic === 'resident' && (
            <Field label="模型副本数" required>
              <div className="flex items-center gap-2.5">
                <div className={cn('relative', 'w-[304px]')}>
                  <input
                    value={replicas}
                    onChange={(e) => setReplicas(e.target.value.replace(/[^\d]/g, ''))}
                    className={cn(INPUT, 'w-full pr-7')}
                  />
                  <div className="absolute right-0 inset-y-0 w-6 flex flex-col border-l border-[#e2e5ec]">
                    <button
                      type="button"
                      onClick={() => setReplicas(String(Number(replicas || 0) + 1))}
                      className="flex-1 flex items-center justify-center text-[#8f959e] hover:text-[#1668ff]"
                    >
                      <ChevronUp size={10} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplicas(String(Math.max(0, Number(replicas || 0) - 1)))}
                      className="flex-1 flex items-center justify-center border-t border-[#e2e5ec] text-[#8f959e] hover:text-[#1668ff]"
                    >
                      <ChevronDown size={10} />
                    </button>
                  </div>
                </div>
                <span className="text-[12px] text-[#646a73]">个</span>
              </div>
            </Field>
          )}

          {elastic === 'serverless' && (
            <>
              <Field
                label="最小模型副本"
                required
                hint={
                  <span className="flex items-center gap-1">
                    <InfoDot />
                    自动扩缩容时，最小缩容到此副本数
                  </span>
                }
              >
                <div className="flex items-center gap-3">
                  <input
                    value={minReplicas}
                    onChange={(e) => setMinReplicas(e.target.value.replace(/[^\d]/g, ''))}
                    className={cn(INPUT, 'w-[440px]')}
                  />
                  <button
                    onClick={() => setMinReplicas(String(Number(minReplicas || 0) + 1))}
                    className="text-[#646a73] hover:text-[#1668ff]"
                  >
                    <ArrowUp size={14} />
                  </button>
                </div>
              </Field>

              <Field
                label="最大模型副本"
                required
                hint={
                  <span className="flex items-center gap-1">
                    <InfoDot />
                    自动扩缩容时，最大扩容到此副本数
                  </span>
                }
              >
                <div className="flex items-center gap-3">
                  <div className="relative w-[440px]">
                    <input
                      value={maxReplicas}
                      onChange={(e) => setMaxReplicas(e.target.value.replace(/[^\d]/g, ''))}
                      className={cn(INPUT, 'w-full pr-8')}
                    />
                    <button
                      onClick={() => setMaxReplicas('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#c9cdd4] hover:text-[#8f959e]"
                    >
                      <CircleX size={14} />
                    </button>
                  </div>
                  <button
                    onClick={() => setMaxReplicas(String(Number(maxReplicas || 0) + 1))}
                    className="text-[#646a73] hover:text-[#1668ff]"
                  >
                    <ArrowUp size={14} />
                  </button>
                </div>
              </Field>

              <Field
                label="缩容检测窗口"
                required
                hint={
                  <span className="flex items-center gap-1">
                    <InfoDot />
                    在检测窗口时间内处理的请求持续低于目标才会触发缩容
                  </span>
                }
              >
                <div className="flex items-center gap-3">
                  <input
                    value={shrinkWindow}
                    onChange={(e) => setShrinkWindow(e.target.value.replace(/[^\d]/g, ''))}
                    className={cn(INPUT, 'w-[440px]')}
                  />
                  <span className="text-[12px] text-[#1f2329]">秒</span>
                </div>
              </Field>

              <Field label="目标请求数" required>
                <div className="flex items-center gap-3 h-8 text-[12px] text-[#1f2329]">
                  每个副本同时处理
                  <input
                    value={targetReq}
                    onChange={(e) => setTargetReq(e.target.value)}
                    className={cn(INPUT, 'w-[160px]')}
                  />
                  个请求最佳
                </div>
              </Field>

              <Field label="最大请求数" required>
                <div className="flex items-center gap-3 h-8 text-[12px] text-[#1f2329]">
                  每个副本最多处理
                  <input
                    value={maxReq}
                    onChange={(e) => setMaxReq(e.target.value)}
                    className={cn(INPUT, 'w-[160px]')}
                  />
                  个请求
                </div>
              </Field>
            </>
          )}

          {/* ---- 指标模式：与 Serverless 同构，按算力指标调整副本范围 ---- */}
          {elastic === 'metric' && (
            <>
              <Field label="算力型号" required>
                {selectedModel ? (
                  <div className="flex items-center gap-2 h-8 text-[12px]">
                    <span className="inline-flex items-center rounded-[4px] border border-[#b9d4ff] bg-[#eef4ff] px-1.5 text-[11px] leading-5 text-[#1668ff]">
                      {selectedModel}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 h-8 text-[12px] text-[#f53f3f]">
                    <TriangleAlert size={12} />
                    请先选择一种算力规格
                  </div>
                )}
              </Field>

              <Field label="指标来源" required>
                <div className="flex items-center gap-5 h-9">
                  <button
                    onClick={() => setMetricSource('builtin')}
                    className={cn(
                      'flex items-center gap-1.5 text-[13px]',
                      metricSource === 'builtin' ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    )}
                  >
                    <Radio checked={metricSource === 'builtin'} />
                    内置指标
                  </button>
                  <button
                    onClick={() => setMetricSource('custom')}
                    className={cn(
                      'flex items-center gap-1.5 text-[13px]',
                      metricSource === 'custom' ? 'text-[#1668ff]' : 'text-[#1f2329]',
                    )}
                  >
                    <Radio checked={metricSource === 'custom'} />
                    自定义 PromQL
                  </button>
                </div>
              </Field>

              {metricSource === 'builtin' ? (
                <>
                  <Field
                    label="伸缩条件"
                    required
                    hint={
                      condRows.length > 1
                        ? `${condJoin === 'and' ? '同时满足' : '满足任一条'}上述条件时，允许服务扩展到最大副本数以应对高峰；条件长时间不满足时，回落至最小副本数并释放算力资源`
                        : '满足条件时，允许服务扩展到最大副本数以应对高峰；条件长时间不满足时，回落至最小副本数并释放算力资源'
                    }
                  >
                    <div className="space-y-2">
                      {condRows.map((r, i) => (
                        <div key={r.id} className="flex flex-wrap items-center gap-2">
                          <Dropdown
                            width="w-[200px]"
                            value={r.metric?.key ?? ''}
                            disabled={metricList.length === 0}
                            placeholder="暂无内置指标"
                            options={metricList.map((m) => ({
                              value: m.key,
                              label: m.unit ? `${m.name}（${m.unit}）` : m.name,
                            }))}
                            onChange={(v) => {
                              const next = [...conds]
                              next[i] = { ...next[i], key: v, th: '' }
                              setConds(next)
                            }}
                          />
                          <span className="text-[12px] text-[#1668ff]">≥</span>
                          <input
                            type="number"
                            value={r.th}
                            onChange={(e) => {
                              const next = [...conds]
                              next[i] = { ...next[i], th: e.target.value }
                              setConds(next)
                            }}
                            className={cn(INPUT, 'w-[100px]')}
                          />
                          <span className="text-[12px] text-[#646a73]">{r.metric?.unit}</span>
                          {conds.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setConds(conds.filter((c) => c.id !== r.id))}
                              title="删除该条件"
                              className="ml-1 flex h-7 w-7 items-center justify-center rounded-[4px] border border-transparent text-[#8f959e] transition-colors hover:border-[#ffccc7] hover:bg-[#fff1f0] hover:text-[#f53f3f]"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}

                      <div className="flex items-center gap-3 pt-0.5">
                        {conds.length < 3 && (
                          <button
                            onClick={() =>
                              setConds([
                                ...conds,
                                { id: Date.now(), key: metricList[0]?.key ?? '', th: '' },
                              ])
                            }
                            className="flex items-center gap-1 text-[12px] text-[#1668ff] hover:underline"
                          >
                            <Plus size={12} />
                            添加条件
                          </button>
                        )}
                      </div>

                      {conds.length > 1 && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <span className="text-[12px] text-[#1f2329]">条件关系</span>
                          <span className="text-[#f53f3f]">*</span>
                          <Dropdown
                            value={condJoin}
                            width="w-[100px]"
                            onChange={(v) => setCondJoin(v as 'and' | 'or')}
                            options={[
                              { value: 'and', label: '且' },
                              { value: 'or', label: '或' },
                            ]}
                          />
                        </div>
                      )}
                    </div>
                  </Field>

                  <Field label="聚合方式" required>
                    <Dropdown
                      value={metricAgg}
                      width="w-[160px]"
                      onChange={setMetricAgg}
                      options={[
                        { value: 'avg', label: '平均值' },
                        { value: 'max', label: '最大值' },
                        { value: 'sum', label: '求和' },
                      ]}
                    />
                  </Field>
                </>
              ) : (
                <Field
                  label="指标表达式"
                  required
                  hint={
                    exprError === 'empty' ? (
                      <span className="text-[#f53f3f]">请输入指标表达式</span>
                    ) : exprError === 'noCompare' ? (
                      <span className="text-[#f53f3f]">
                        表达式未包含比较条件，请写成「指标 &gt; 阈值」的形式
                      </span>
                    ) : (
                      '例如：显存占用超过 85% 时扩容 —— avg(gpu.memory.used{namespace="$namespace"}) / avg(gpu.memory.total{namespace="$namespace"}) > 0.85'
                    )
                  }
                >
                  <div className="w-[440px]">
                    <div className="relative">
                      <input
                        value={customQuery}
                        onChange={(e) => {
                          setCustomQuery(e.target.value)
                          setSuggestOpen(true)
                          setExprError(null)
                        }}
                        onFocus={() => setSuggestOpen(true)}
                        onBlur={() => window.setTimeout(() => setSuggestOpen(false), 150)}
                        placeholder='avg(gpu.memory.used{namespace="$namespace"})'
                        className={cn(INPUT, 'w-full pr-8 font-mono', exprError && 'border-[#f53f3f]')}
                      />
                      {customQuery && (
                        <button
                          onClick={() => setCustomQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#c9cdd4] hover:text-[#8f959e]"
                        >
                          <CircleX size={14} />
                        </button>
                      )}
                      {suggestOpen && suggestions.length > 0 && (
                        <div className="absolute left-0 right-0 top-[34px] z-20 max-h-[220px] overflow-y-auto rounded-[4px] border border-[#ebeef5] bg-white shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
                          {suggestions.map((m) => (
                            <button
                              key={m.name}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                const idx = customQuery.search(/[a-zA-Z0-9_.]*$/)
                                setCustomQuery(customQuery.slice(0, idx) + m.name)
                                setSuggestOpen(false)
                              }}
                              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-[#f7f8fa]"
                            >
                              <span className="font-mono text-[12px] text-[#1f2329]">{m.name}</span>
                              <span className="shrink-0 text-[11px] text-[#8f959e]">{m.desc}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </Field>
              )}

              <Field
                label="最小模型副本数"
                required
                hint={
                  <span className="flex items-center gap-1">
                    <InfoDot />
                    服务空闲时仍保留的最小副本数，确保始终有实例可用，避免请求到达时等待冷启动
                  </span>
                }
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <input
                      value={metricMinReplicas}
                      onChange={(e) => setMetricMinReplicas(e.target.value.replace(/[^\d]/g, ''))}
                      className={cn(INPUT, 'w-[440px]')}
                    />
                    <button
                      onClick={() => setMetricMinReplicas(String(Number(metricMinReplicas || 0) + 1))}
                      className="text-[#646a73] hover:text-[#1668ff]"
                    >
                      <ArrowUp size={14} />
                    </button>
                  </div>
                  {(metricMinReplicas === '' || Number(metricMinReplicas) < 1) && (
                    <div className="flex items-center gap-1 text-[11px] text-[#f53f3f]">
                      <TriangleAlert size={11} />
                      最小模型副本数不能为 0（算力资源冷启动需数分钟，至少保留 1 个副本）
                    </div>
                  )}
                </div>
              </Field>

              <Field
                label="最大模型副本数"
                required
                hint={
                  replicaInvalid ? (
                    <span className="flex items-center gap-1 text-[#f53f3f]">
                      <TriangleAlert size={11} />
                      最大模型副本数不能小于最小模型副本数
                    </span>
                  ) : replicaFixed ? (
                    <span className="flex items-center gap-1">
                      <InfoDot />
                      最大与最小相等：副本数固定，等同于常规模式（无弹性）
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <InfoDot />
                      负载高峰时允许扩展到的最多副本数，用于应对流量尖峰，同时限制算力占用上限
                    </span>
                  )
                }
              >
                <div className="flex items-center gap-3">
                  <input
                    value={metricMaxReplicas}
                    onChange={(e) => setMetricMaxReplicas(e.target.value.replace(/[^\d]/g, ''))}
                    className={cn(INPUT, 'w-[440px]')}
                  />
                  <button
                    onClick={() => setMetricMaxReplicas(String(Number(metricMaxReplicas || 0) + 1))}
                    className="text-[#646a73] hover:text-[#1668ff]"
                  >
                    <ArrowUp size={14} />
                  </button>
                </div>
              </Field>

              <Field
                label="缩容检测窗口"
                required
                hint={
                  <span className="flex items-center gap-1">
                    <InfoDot />
                    指标回落后继续观察的时长，确认负载确实下降而非短暂波动后再缩容，避免频繁伸缩
                  </span>
                }
              >
                <div className="flex items-center gap-3">
                  <input
                    value={scaleDownHold}
                    onChange={(e) => setScaleDownHold(e.target.value.replace(/[^\d]/g, ''))}
                    className={cn(INPUT, 'w-[440px]')}
                  />
                  <span className="text-[12px] text-[#1f2329]">秒</span>
                </div>
              </Field>

            </>
          )}
        </Section>
        )}
      </div>

      {/* 底部操作栏 */}
      <div className="relative shrink-0 h-16 border-t border-[#f0f1f3] bg-white px-8 flex items-center justify-end gap-5">
        {/* 费用预估 */}
        <div className="flex items-center gap-3 text-[12px] text-[#1f2329]">
          <span className="font-semibold">费用</span>
          <span className="text-[#4e5969]">
            计算：
            <span className="font-semibold text-[#f53f3f]">¥{formatPrice(totalPrice)}</span>
            {priceUnit}
          </span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setCostDetailOpen((v) => !v)}
              className="text-[#1668ff] hover:underline"
            >
              费用明细
            </button>
            {costDetailOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setCostDetailOpen(false)} />
                <div className="absolute bottom-8 right-0 z-30 w-[260px] rounded-[4px] border border-[#ebeef5] bg-white p-3.5 text-[12px] shadow-[0_6px_20px_rgba(0,0,0,0.12)]">
                  <div className="mb-2 flex items-center justify-between border-b border-[#f0f1f3] pb-2 font-medium text-[#1f2329]">
                    <span>费用明细</span>
                    <span className="text-[11px] font-normal text-[#8f959e]">
                      {billing === 'payg' ? '按量付费' : '包年包月'}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[#4e5969]">
                    <div className="flex justify-between">
                      <span>算力规格</span>
                      <span className="text-[#1f2329]">
                        {selectedSpec ? `${selectedSpec.model} · ${selectedSpec.count}` : '未选择'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>单副本单价</span>
                      <span className="text-[#1f2329]">
                        ¥{formatPrice(unitPrice)}
                        {priceUnit}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>模型副本数</span>
                      <span className="text-[#1f2329]">{activeReplicaCount} 个</span>
                    </div>
                    <div className="flex justify-between border-t border-[#f0f1f3] pt-2 font-medium text-[#1f2329]">
                      <span>合计</span>
                      <span className="text-[#f53f3f]">
                        ¥{formatPrice(totalPrice)}
                        {priceUnit}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {saveTplDone && (
            <span className="mr-1 flex items-center gap-1 text-[12px] text-[#52c41a]">
              <Check size={12} />
              已保存到「部署模板」
            </span>
          )}
          {onSaveTemplate && (
            <button
              type="button"
              onClick={() => {
                setSaveTplDone(false)
                setSaveTplOpen(true)
              }}
              className="h-9 px-5 rounded-[4px] border border-[#dfe2e8] bg-white text-[13px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
            >
              存为模板
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-5 rounded-[4px] border border-[#dfe2e8] bg-white text-[13px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
          >
            取 消
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="h-9 px-5 rounded-[4px] bg-[#1668ff] text-[13px] text-white hover:bg-[#3c7eff]"
          >
            {mode === 'edit' ? '确 定' : '创 建'}
          </button>
        </div>
      </div>

      </div>

      {/* 导入弹窗：作用域决定只写哪一份数据，环境变量导入不会碰命令 / 配置 */}
      <ImportScriptModal
        open={importScope !== null}
        target={importScope === 'nativeCommand' ? 'nativeCommand' : 'envOnly'}
        onClose={() => setImportScope(null)}
        onApply={applyImport}
      />

      {/* 存为模板：把当前整单运行配置打包，供其它实例复用 */}
      <SaveTemplateModal
        open={saveTplOpen}
        summary={templateSummary()}
        onClose={() => setSaveTplOpen(false)}
        onSave={(tplName, desc) => {
          onSaveTemplate?.(buildTemplate(tplName, desc))
          setSaveTplOpen(false)
          setSaveTplDone(true)
        }}
      />
    </div>
  )
}
