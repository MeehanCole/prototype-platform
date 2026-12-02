/**
 * 任务计划页：统一列表管理「定时任务 / 告警诊断」两类配置。
 *
 * 约定：
 * - 告警规则本身在「告警中心」维护，本页只配置「哪些告警需要触发智能诊断」；
 * - 全局并发上限、告警恢复自动关闭等防风暴参数属于平台「系统设置 → 参数配置」，本页不承载；
 * - 新建时先选任务类型（定时任务 / 告警诊断），再按类型展开字段；编辑时类型不可改。
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { SearchBar } from '@/lib/search-bar'
import { TablePagination } from '@/lib/table-pagination'
import { NewTag } from './feature-tags'
import {
  ADMIN_SCENE_OPTIONS,
  ALERT_CATEGORY_OPTIONS,
  ALERT_SEVERITY_OPTIONS,
  ALERT_STRATEGY_OPTIONS,
  COOLDOWN_OPTIONS,
  CRON_OPTIONS,
  SCENE_OPTIONS,
  SCOPE_OPTIONS,
  USER_SCENE_OPTIONS,
  nextRunLabel,
  shortSeverity,
  type AlertCategory,
  type AlertConfig,
  type ConfigType,
  type ScheduledConfig,
  type TaskConfigItem,
} from './plans'
import type { TaskRecord, TaskStatus } from './data'
import type { TaskUserRole } from './_shared'

const STATUS_META: Record<TaskStatus, { label: string; text: string; dot: string }> = {
  running: { label: '执行中', text: 'text-[#166EFF]', dot: 'bg-[#166EFF]' },
  pending: { label: '待确认', text: 'text-[#FA8C16]', dot: 'bg-[#FA8C16]' },
  completed: { label: '已完成', text: 'text-[#52C41A]', dot: 'bg-[#52C41A]' },
  failed: { label: '失败', text: 'text-[#FF4D4F]', dot: 'bg-[#FF4D4F]' },
}

const inputCls =
  'h-[34px] w-full rounded-[4px] border border-[#dcdfe6] bg-white px-[10px] text-[15px] text-[#1f2329] outline-none focus:border-[#166EFF]'
const requiredCls = 'mr-[2px] text-[#FF4D4F]'

/** 平台标准弹窗表单行: 左侧定宽右对齐 key + 右侧 flex-1 value 同行排布 */
function FormRow({
  label,
  required,
  alignTop = false,
  children,
}: {
  label: string
  required?: boolean
  alignTop?: boolean
  children: ReactNode
}) {
  return (
    <div className={`mb-[14px] flex gap-[14px] ${alignTop ? 'items-start' : 'items-center'}`}>
      <span
        className={`w-[82px] shrink-0 whitespace-nowrap text-left text-[14px] text-[#606266] ${
          alignTop ? 'pt-[7px]' : ''
        }`}
      >
        {required && <span className={requiredCls}>*</span>}
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`inline-flex items-center gap-[6px] whitespace-nowrap text-[14px] ${meta.text}`}>
      <span className={`h-[6px] w-[6px] shrink-0 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={`relative h-[16px] w-[30px] shrink-0 cursor-pointer rounded-full transition-colors ${on ? 'bg-[#166EFF]' : 'bg-[#d9d9d9]'}`}
    >
      <span className={`absolute top-[2px] h-[12px] w-[12px] rounded-full bg-white transition-all ${on ? 'left-[16px]' : 'left-[2px]'}`} />
    </button>
  )
}



function Choice({
  checked,
  onClick,
  children,
  description,
}: {
  checked: boolean
  onClick: () => void
  children: string
  description?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-1 cursor-pointer items-start gap-[8px] rounded-[4px] border px-[12px] py-[10px] text-left transition-colors ${
        checked ? 'border-[#166EFF] bg-[#F2F7FF]' : 'border-[#dcdfe6] bg-white hover:border-[#a8c6ff]'
      }`}
    >
      <span
        className={`mt-[2px] flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-full border ${
          checked ? 'border-[#166EFF]' : 'border-[#dcdfe6]'
        }`}
      >
        {checked && <span className="h-[6px] w-[6px] rounded-full bg-[#166EFF]" />}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] text-[#1f2329]">{children}</span>
        {description && <span className="mt-[2px] block text-[14px] leading-[18px] text-[#8c8c8c]">{description}</span>}
      </span>
    </button>
  )
}

/** 告警策略可搜索多选组件: 随已选告警类别联动过滤，面板内支持按 4 类策略 Tab 切换与关键词搜索 */
function StrategyMultiSelect({
  value,
  allowedCategories,
  onChange,
}: {
  value: string[]
  allowedCategories: string[]
  onChange: (next: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'all' | AlertCategory>('all')
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const tabs = useMemo(
    () => ALERT_CATEGORY_OPTIONS.filter((cat) => allowedCategories.includes(cat)),
    [allowedCategories],
  )

  const effectiveTab: 'all' | AlertCategory =
    activeTab === 'all' || tabs.includes(activeTab) ? activeTab : 'all'

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ALERT_STRATEGY_OPTIONS.filter((opt) => {
      if (!allowedCategories.includes(opt.category)) return false
      if (effectiveTab !== 'all' && opt.category !== effectiveTab) return false
      if (!q) return true
      return opt.name.toLowerCase().includes(q) || opt.category.includes(q)
    })
  }, [allowedCategories, effectiveTab, query])

  const toggle = (name: string) => {
    onChange(value.includes(name) ? value.filter((item) => item !== name) : [...value, name])
  }

  return (
    <div ref={rootRef} className="relative">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen((prev) => !prev)
          }
        }}
        className={`flex min-h-[34px] w-full cursor-pointer flex-wrap items-center gap-[6px] rounded-[4px] border bg-white py-[4px] pl-[10px] pr-[30px] text-[14px] transition-colors ${
          open ? 'border-[#166EFF]' : 'border-[#dcdfe6] hover:border-[#c0c4cc]'
        }`}
      >
        {value.length === 0 ? (
          <span className="text-[14px] text-[#a8abb2]">
            选填，可搜索并多选告警策略；留空表示不过滤
          </span>
        ) : (
          value.map((name) => {
            const cat = ALERT_STRATEGY_OPTIONS.find((item) => item.name === name)?.category
            return (
              <span
                key={name}
                className="inline-flex items-center gap-[4px] rounded-[3px] bg-[#ECF1FD] px-[7px] py-[2px] text-[12px] text-[#166EFF]"
              >
                <span>{name}</span>
                {cat && <span className="text-[11px] text-[#4E5969]">({cat.replace('告警', '')})</span>}
                <button
                  type="button"
                  aria-label={`移除 ${name}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle(name)
                  }}
                  className="ml-[1px] cursor-pointer text-[#4E5969] hover:text-[#1D2129]"
                >
                  <X className="h-[11px] w-[11px]" />
                </button>
              </span>
            )
          })
        )}
        <div className="absolute right-[8px] top-1/2 flex -translate-y-1/2 items-center gap-[4px] text-[#8c8c8c]">
          {value.length > 0 && (
            <button
              type="button"
              title="清空已选策略"
              aria-label="清空已选策略"
              onClick={(e) => {
                e.stopPropagation()
                onChange([])
              }}
              className="flex h-[16px] w-[16px] cursor-pointer items-center justify-center rounded-full hover:bg-[#f2f3f5] hover:text-[#1f2329]"
            >
              <X className="h-[12px] w-[12px]" />
            </button>
          )}
          <ChevronDown className={`h-[14px] w-[14px] transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 overflow-hidden rounded-[6px] border border-[#e6e8eb] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
          <div className="border-b border-[#f0f0f0] px-[10px] py-[8px]">
            <div className="flex h-[30px] items-center gap-[6px] rounded-[4px] border border-[#dcdfe6] bg-white px-[8px] focus-within:border-[#166EFF]">
              <Search className="h-[13px] w-[13px] shrink-0 text-[#8c8c8c]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索告警策略名称..."
                className="w-full bg-transparent text-[13px] text-[#1f2329] outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="cursor-pointer text-[#8c8c8c] hover:text-[#1f2329]"
                >
                  <X className="h-[12px] w-[12px]" />
                </button>
              )}
            </div>
            <div className="mt-[8px] flex flex-wrap gap-[6px]">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`cursor-pointer rounded-[3px] px-[8px] py-[2px] text-[12px] transition-colors ${
                  effectiveTab === 'all'
                    ? 'bg-[#166EFF] text-white'
                    : 'bg-[#f5f7fa] text-[#606266] hover:bg-[#e8f0ff] hover:text-[#166EFF]'
                }`}
              >
                全部 ({ALERT_STRATEGY_OPTIONS.filter((o) => allowedCategories.includes(o.category)).length})
              </button>
              {tabs.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveTab(cat)}
                  className={`cursor-pointer rounded-[3px] px-[8px] py-[2px] text-[12px] transition-colors ${
                    effectiveTab === cat
                      ? 'bg-[#166EFF] text-white'
                      : 'bg-[#f5f7fa] text-[#606266] hover:bg-[#e8f0ff] hover:text-[#166EFF]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[196px] overflow-y-auto py-[4px]">
            {allowedCategories.length === 0 ? (
              <div className="px-[12px] py-[16px] text-center text-[13px] text-[#8c8c8c]">
                请先在上方至少勾选一个告警类别
              </div>
            ) : candidates.length === 0 ? (
              <div className="px-[12px] py-[16px] text-center text-[13px] text-[#8c8c8c]">
                未找到匹配的告警策略
              </div>
            ) : (
              candidates.map((opt) => {
                const checked = value.includes(opt.name)
                return (
                  <label
                    key={opt.name}
                    className={`flex cursor-pointer items-center justify-between gap-[10px] px-[12px] py-[7px] text-[13px] hover:bg-[#f5f7fa] ${
                      checked ? 'bg-[#F2F7FF]' : ''
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-[8px]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(opt.name)}
                        className="h-[14px] w-[14px] shrink-0 cursor-pointer accent-[#166EFF]"
                      />
                      <span className="truncate text-[#1f2329]">{opt.name}</span>
                    </span>
                    <span className="shrink-0 rounded-[3px] bg-[#f2f3f5] px-[6px] py-[1px] text-[11px] text-[#606266]">
                      {opt.category}
                    </span>
                  </label>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

type ChoiceField = 'severities' | 'categories'

interface ConfigForm {
  type: ConfigType
  name: string
  // 定时任务
  scene: string
  focus: string
  cron: string
  customCron: string
  runNow: boolean
  // 告警诊断
  severities: string[]
  categories: string[]
  strategyFilter: string[]
  execMode: AlertConfig['execMode']
  cooldownMinutes: number
}

const EMPTY_FORM: ConfigForm = {
  type: 'scheduled',
  name: '',
  scene: SCENE_OPTIONS[0],
  focus: '',
  cron: CRON_OPTIONS[1],
  customCron: '',
  runNow: true,
  severities: ['严重 (Critical)', '重要 (Warning)'],
  categories: [...ALERT_CATEGORY_OPTIONS],
  strategyFilter: [],
  execMode: 'diagnose_and_propose',
  cooldownMinutes: 30,
}

export function TaskConfigPage({
  role = 'admin',
  configs,
  onChangeConfigs,
  onRunCreated,
  onOpenRun,
}: {
  role?: TaskUserRole
  configs: TaskConfigItem[]
  onChangeConfigs: (next: TaskConfigItem[]) => void
  onRunCreated: (task: TaskRecord) => void
  onOpenRun: (taskId: string) => void
}) {
  const isAdmin = role === 'admin'
  const [keyword, setKeyword] = useState('')
  const [searchField, setSearchField] = useState('name')
  const [typeValue, setTypeValue] = useState<ConfigType>('scheduled')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [toast, setToast] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ConfigForm>(EMPTY_FORM)
  const [deleteTarget, setDeleteTarget] = useState<TaskConfigItem | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  /** 普通用户仅可见项目业务类定时任务计划, 平台运维定时任务与告警诊断由管理员统一维护 */
  const scopedConfigs = useMemo(
    () =>
      isAdmin
        ? configs
        : configs.filter((item) => item.type === 'scheduled' && USER_SCENE_OPTIONS.includes(item.scene)),
    [configs, isAdmin],
  )

  const searchFields = isAdmin
    ? [
        { label: '任务名称', value: 'name' },
        { label: '任务类型', value: 'type' },
      ]
    : [{ label: '任务名称', value: 'name' }]

  const resetFilters = () => {
    setKeyword('')
    setSearchField('name')
    setTypeValue('scheduled')
    setPage(1)
  }

  const handleFieldChange = (value: string) => {
    setSearchField(value)
    setKeyword('')
    setPage(1)
  }

  const filtered = useMemo(() => {
    if (isAdmin && searchField === 'type') return scopedConfigs.filter((item) => item.type === typeValue)
    const q = keyword.trim().toLowerCase()
    if (!q) return scopedConfigs
    return scopedConfigs.filter((item) => item.name.toLowerCase().includes(q))
  }, [scopedConfigs, isAdmin, keyword, searchField, typeValue])

  const paged = useMemo(() => filtered.slice((page - 1) * pageSize, page * pageSize), [filtered, page, pageSize])

  const patch = (next: Partial<ConfigForm>) => setForm((prev) => ({ ...prev, ...next }))

  const toggleIn = (key: ChoiceField, value: string) => {
    setForm((prev) => {
      const list = prev[key]
      const nextList = list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
      if (key === 'categories') {
        const nextStrategies = prev.strategyFilter.filter((name) => {
          const cat = ALERT_STRATEGY_OPTIONS.find((opt) => opt.name === name)?.category
          return !cat || nextList.includes(cat)
        })
        return { ...prev, categories: nextList, strategyFilter: nextStrategies }
      }
      return { ...prev, [key]: nextList }
    })
  }

  const openCreate = () => {
    setEditingId(null)
    setForm({
      ...EMPTY_FORM,
      scene: isAdmin ? ADMIN_SCENE_OPTIONS[0] : USER_SCENE_OPTIONS[0],
    })
    setModalOpen(true)
  }

  const openEdit = (item: TaskConfigItem) => {
    setEditingId(item.id)
    if (item.type === 'scheduled') {
      setForm({
        ...EMPTY_FORM,
        type: 'scheduled',
        name: item.name,
        scene: item.scene,
        focus: item.focus ?? '',
        cron: CRON_OPTIONS.includes(item.cron) ? item.cron : '自定义 Cron',
        customCron: CRON_OPTIONS.includes(item.cron) ? '' : item.cron,
        runNow: false,
      })
    } else {
      setForm({
        ...EMPTY_FORM,
        type: 'alert',
        name: item.name,
        severities: item.severities,
        categories: item.categories,
        strategyFilter: item.strategyFilter,
        execMode: item.execMode,
        cooldownMinutes: item.cooldownMinutes,
      })
    }
    setModalOpen(true)
  }

  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = () => {
    const now = new Date()
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    return { date, clock, now }
  }

  const buildRun = (config: TaskConfigItem): TaskRecord => {
    const { date, clock, now } = stamp()
    const isScheduled = config.type === 'scheduled'
    return {
      id: `TASK-${date.replace(/-/g, '')}-${Math.floor(now.getTime() / 1000) % 1000}`,
      type: config.type,
      status: 'completed',
      title: config.name,
      trigger: isScheduled ? `手动触发（${config.cron}）` : '手动触发（告警诊断配置）',
      target: isScheduled ? config.scope : config.scopeMode === 'all' ? '全部集群' : config.scopeTargets.join('、'),
      source: isScheduled ? config.scene : config.strategyFilter.join(' / ') || '告警策略自动触发',
      summaryTag: '[报告已生成]',
      summaryShort: isScheduled ? `${config.scene}已生成结构化报告` : '已按配置范围完成一次诊断演练',
      triggerTime: `${date} ${clock}`,
      duration: '6秒',
      detail: {
        summaryTitle: 'AI 分析与研判摘要',
        summaryText: isScheduled
          ? `${config.scene}已按配置执行完成，本原型仅展示运行台账结果。`
          : '本次为手动运行演练，已按配置的级别、类别与作用范围模拟诊断，未关联真实告警。',
        kbRefs: ['运维知识库 / GPU 集群每日巡检基线'],
        kpi: [
          { label: '检查项总数', value: '36' },
          { label: '高危风险数', value: '0' },
          { label: '优化建议数', value: '1' },
          { label: '覆盖节点数', value: '8' },
        ],
        risks: [],
        traces: [{ id: 't-new', step: '生成分析报告', tool: 'llm_summarize_report', duration: '6秒', status: 'completed', raw: `{"config":"${config.id}"}` }],
        audits: [{ time: clock, actor: 'admin', action: '手动运行', detail: `执行配置「${config.name}」` }],
      },
    }
  }

  const submit = () => {
    const name = form.name.trim()
    if (!name) return
    const { date, clock, now } = stamp()
    const id = editingId ?? `CFG-${date.replace(/-/g, '')}-${Math.floor(now.getTime() / 1000) % 1000}`
    const existing = editingId ? configs.find((c) => c.id === editingId) : undefined
    // 作用范围与结果通知已在表单中移除，沿用原配置或取默认值，保证既有数据不丢失
    const common = {
      id,
      name,
      enabled: true,
      channels: existing?.channels ?? [],
      creator: existing?.creator ?? (isAdmin ? '张虎' : '李振'),
      createdAt: existing?.createdAt ?? `${date} ${clock}`,
      updatedAt: `${date} ${clock}`,
    }

    const nextItem: TaskConfigItem = form.type === 'scheduled'
      ? ({
          ...common,
          type: 'scheduled',
          scene: form.scene,
          scope: existing?.type === 'scheduled' ? existing.scope : SCOPE_OPTIONS[0].replace(/^指定(集群|租户 \/ 命名空间)：/, ''),
          focus: form.focus.trim() || undefined,
          cron: form.cron === '自定义 Cron' ? form.customCron.trim() || '自定义 Cron' : form.cron,
          nextRunAt: '2026-12-02 08:00',
          notifyOnlyOnRisk: existing?.type === 'scheduled' ? existing.notifyOnlyOnRisk : false,
          lastRun: existing?.lastRun,
        } satisfies ScheduledConfig)
      : ({
          ...common,
          type: 'alert',
          severities: form.severities,
          categories: form.categories,
          scopeMode: existing?.type === 'alert' ? existing.scopeMode : 'all',
          scopeTargets: existing?.type === 'alert' ? existing.scopeTargets : [],
          strategyFilter: form.strategyFilter,
          execMode: form.execMode,
          cooldownMinutes: form.cooldownMinutes,
          lastRun: existing?.lastRun,
        } satisfies AlertConfig)

    const next = editingId
      ? configs.map((item) => (item.id === editingId ? { ...nextItem, enabled: item.enabled } : item))
      : [nextItem, ...configs]
    onChangeConfigs(next)
    setModalOpen(false)

    if (!editingId && form.type === 'scheduled' && form.runNow) {
      onRunCreated(buildRun(nextItem))
      setToast(`配置「${name}」已创建，已提交一次立即运行`)
      return
    }
    setToast(
      editingId
        ? `配置「${name}」已更新`
        : form.type === 'scheduled'
          ? `配置「${name}」已创建，下次运行 ${nextRunLabel(form.cron)}`
          : `配置「${name}」已创建，等待告警中心推送匹配的告警`,
    )
  }

  const canSubmit = form.name.trim().length > 0
    && (form.type === 'scheduled'
      || (form.severities.length > 0 && form.categories.length > 0))

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-[#F5F7FA]">
      <div className="flex flex-1 min-h-0 flex-col bg-white">
        <div className="shrink-0 pl-[18px] pr-[24px] pt-4 pb-3">
          <div className="flex items-center gap-[8px]">
            <h1 className="text-[20px] font-bold leading-[30px] text-[#000]">任务计划</h1>
            <NewTag code="FR-TASK-3" compact />
          </div>
          <p className="text-[15px] text-[#6c6c6c]">
            {isAdmin
              ? '统一管理定时分析与告警自动诊断的任务计划。'
              : '管理定时分析任务的执行计划。'}
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-[18px] pb-[12px] pt-[16px]">
          {/* 卡片内工具栏：新建按钮与过滤条位于表格正上方 */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[4px] border border-[#e6e8eb]">
            <div className="flex shrink-0 items-center gap-[18px] border-b border-[#f0f0f0] px-[16px] py-[12px]">
              <button
                type="button"
                onClick={openCreate}
                className="h-[32px] shrink-0 cursor-pointer rounded-[4px] bg-[#166EFF] px-[14px] text-[15px] text-white hover:bg-[#0958D9]"
              >
                + 新建任务计划
              </button>
              <div className="ml-auto flex min-w-0 items-center gap-[10px]">
                <SearchBar
                value={keyword}
                onChange={(value) => { setKeyword(value); setPage(1) }}
                onSearch={() => {}}
                fields={searchFields}
                fieldValue={searchField}
                onFieldChange={handleFieldChange}
                placeholder={searchField === 'name' ? '请输入任务名称' : '请选择任务类型'}
                inputWidth={220}
                fieldWidth={120}
                showRefresh
                refreshTitle="重置筛选"
                onRefresh={resetFilters}
                showClear={searchField === 'name'}
                onClear={() => setKeyword('')}
                control={searchField === 'type' ? (
                  <select
                    value={typeValue}
                    onChange={(e) => { setTypeValue(e.target.value as ConfigType); setPage(1) }}
                    className="h-full w-full cursor-pointer bg-transparent px-3 text-[16px] text-[#1f2329] outline-none"
                  >
                    <option value="scheduled">定时任务</option>
                    <option value="alert">告警诊断</option>
                  </select>
                ) : undefined}
                  />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto px-[16px] pt-4 pb-1">
              <table className="w-full min-w-[898px] table-fixed border-collapse text-left">
                <colgroup>
                  <col className="w-[128px]" />
                  <col className="w-[74px]" />
                  <col className="w-[142px]" />
                  <col className="w-[130px]" />
                  <col className="w-[62px]" />
                  <col className="w-[156px]" />
                  <col className="w-[48px]" />
                  <col className="w-[158px]" />
                </colgroup>
                <thead className="sticky top-0 z-10">
                  <tr className="h-[38px] bg-[#f3f5f7] text-[14px] font-normal text-[#606266]">
                    <th className="whitespace-nowrap px-[12px]">任务名称</th>
                    <th className="whitespace-nowrap px-[12px]">任务类型</th>
                    <th className="whitespace-nowrap px-[12px]">触发条件</th>
                    <th className="whitespace-nowrap px-[12px]">最近执行</th>
                    <th className="whitespace-nowrap px-[12px]">创建人</th>
                    <th className="whitespace-nowrap px-[12px]">更新时间</th>
                    <th className="whitespace-nowrap px-[12px]">启用</th>
                    <th className="whitespace-nowrap px-[12px]">操作</th>
                  </tr>
                </thead>
                <tbody className="text-[14px] text-[#606266]">
                  {paged.length === 0 ? (
                    <tr><td colSpan={8} className="h-[80px] text-center text-[#a8abb2]">暂无符合条件的任务计划</td></tr>
                  ) : paged.map((item, rowIndex) => (
                    <tr key={item.id} className="border-t border-[#f0f0f0] hover:bg-[#fafcff]">
                      <td className="px-[12px] py-[14px] align-middle">
                        <div className="truncate text-[14px] text-[#1f2329]" title={item.name}>{item.name}</div>
                      </td>
                      <td className="whitespace-nowrap px-[12px] align-middle text-[#606266]">
                        {item.type === 'scheduled' ? '定时任务' : '告警诊断'}
                      </td>
                      <td className="px-[12px] align-middle">
                        {item.type === 'scheduled' ? (
                          <>
                            <div className="truncate text-[#303133]">{item.cron}</div>
                            <div className={`mt-[2px] truncate text-[13px] ${item.enabled && item.nextRunAt ? 'text-[#8c8c8c]' : 'text-[#a8abb2]'}`}>
                              {item.enabled ? (item.nextRunAt ? `下次 ${item.nextRunAt}` : '下次运行时间待计算') : '已暂停'}
                            </div>
                          </>
                        ) : (
                          <div className="group relative min-w-0">
                            <div className="truncate text-[#303133]">
                              {item.severities.map(shortSeverity).join(' / ')} · {item.categories.join(' / ')}
                            </div>
                            <div className="mt-[2px] flex min-w-0 items-center gap-[4px] text-[13px] text-[#8c8c8c]">
                              <span className="shrink-0 whitespace-nowrap">冷却 {item.cooldownMinutes}m</span>
                              <span className="shrink-0">·</span>
                              {item.strategyFilter.length > 0 ? (
                                <>
                                  <span className="min-w-0 truncate">策略 {item.strategyFilter[0]}</span>
                                  {item.strategyFilter.length > 1 && (
                                    <span className="shrink-0 whitespace-nowrap">等 {item.strategyFilter.length} 项</span>
                                  )}
                                </>
                              ) : (
                                <span className="shrink-0 whitespace-nowrap">全部策略</span>
                              )}
                            </div>
                            <div
                              role="tooltip"
                              className={`pointer-events-none absolute left-0 z-30 hidden w-[320px] rounded-[6px] bg-[#1d2129] px-[12px] py-[10px] text-[12px] leading-[18px] text-white shadow-[0_8px_24px_rgba(0,0,0,0.22)] group-hover:block ${
                                rowIndex >= paged.length - 2 ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'
                              }`}
                            >
                              <div className="flex gap-[8px]">
                                <span className="w-[52px] shrink-0 text-[#a8abb2]">告警级别</span>
                                <span className="min-w-0 flex-1 whitespace-normal">{item.severities.join(' / ')}</span>
                              </div>
                              <div className="mt-[4px] flex gap-[8px]">
                                <span className="w-[52px] shrink-0 text-[#a8abb2]">告警类别</span>
                                <span className="min-w-0 flex-1 whitespace-normal">{item.categories.join(' / ')}</span>
                              </div>
                              <div className="mt-[4px] flex gap-[8px]">
                                <span className="w-[52px] shrink-0 text-[#a8abb2]">告警策略</span>
                                <span className="min-w-0 flex-1 break-all whitespace-normal">
                                  {item.strategyFilter.length > 0 ? item.strategyFilter.join('、') : '全部策略（不过滤）'}
                                </span>
                              </div>
                              <div className="mt-[4px] flex gap-[8px]">
                                <span className="w-[52px] shrink-0 text-[#a8abb2]">冷却时间</span>
                                <span className="min-w-0 flex-1">{item.cooldownMinutes} 分钟</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-[12px] align-middle">
                        {item.lastRun ? (
                          <button
                            type="button"
                            onClick={() => onOpenRun(item.lastRun!.taskId)}
                            className="max-w-full cursor-pointer text-left hover:opacity-80"
                            title="在执行记录中查看本次运行"
                          >
                            <StatusBadge status={item.lastRun.status} />
                            <div className="mt-[2px] whitespace-nowrap font-mono text-[13px] text-[#8c8c8c]">{item.lastRun.time}</div>
                          </button>
                        ) : (
                          <span className="text-[#a8abb2]">-</span>
                        )}
                      </td>
                      <td className="px-[12px] align-middle">
                        <div className="truncate text-[#303133] cursor-default" title={`创建人 ${item.creator} · 创建于 ${item.createdAt}`}>{item.creator}</div>
                      </td>
                      <td className="px-[12px] align-middle">
                        <div className="truncate font-mono text-[13px] text-[#606266]" title={`最后更新 ${item.updatedAt}`}>{item.updatedAt}</div>
                      </td>
                      <td className="px-[12px] align-middle">
                        <Toggle
                          on={item.enabled}
                          onClick={() => {
                            onChangeConfigs(configs.map((c) => c.id === item.id ? { ...c, enabled: !c.enabled } : c))
                            setToast(`配置「${item.name}」已${item.enabled ? '暂停' : '启用'}`)
                          }}
                        />
                      </td>
                      <td className="px-[12px] align-middle">
                        <div className="flex items-center justify-start gap-[10px] whitespace-nowrap">
                          {item.type === 'scheduled' && (
                            <button
                              type="button"
                              onClick={() => {
                                onRunCreated(buildRun(item))
                                setToast(`已提交「${item.name}」运行一次`)
                              }}
                              className="cursor-pointer text-[14px] text-[#166EFF] hover:text-[#0958D9]"
                            >
                              立即运行
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="cursor-pointer text-[14px] text-[#166EFF] hover:text-[#0958D9]"
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="cursor-pointer text-[14px] text-[#FF4D4F] hover:text-[#CF1322]"
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="shrink-0 border-t border-[#f0f0f0] px-[16px] py-[10px]">
              <TablePagination
                className="justify-end"
                total={filtered.length}
                page={page}
                pageSize={pageSize}
                pageSizeOptions={[5, 10, 20]}
                onChange={({ page: nextPage, pageSize: nextPageSize }) => {
                  setPage(nextPage)
                  setPageSize(nextPageSize)
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-[80px] z-[90] -translate-x-1/2 rounded-[4px] bg-[#1f2329]/90 px-[14px] py-[8px] text-[15px] text-white shadow-lg">
          {toast}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-auto bg-black/30 p-4 py-[40px]" onClick={() => setModalOpen(false)}>
          <div className="w-full max-w-[720px] rounded-[8px] border border-[#e6e8eb] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.18)]" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#f0f0f0] px-[24px] py-[14px]">
              <h2 className="text-[17px] font-semibold text-[#1f2329]">{editingId ? '编辑任务计划' : '新建任务计划'}</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                title="关闭"
                aria-label="关闭"
                className="flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#8c8c8c] hover:bg-[#f5f7fa] hover:text-[#1f2329]"
              >
                <X className="h-[16px] w-[16px]" />
              </button>
            </div>

            <div className="max-h-[calc(100vh-260px)] overflow-auto px-[24px] py-[18px]">
              <FormRow label="任务类型" required alignTop>
                {isAdmin ? (
                  <>
                    <div className="flex gap-[10px]">
                      <Choice
                        checked={form.type === 'scheduled'}
                        onClick={() => { if (!editingId) patch({ type: 'scheduled' }) }}
                        description="按周期主动执行分析场景，产出报告并推送"
                      >
                        定时任务
                      </Choice>
                      <Choice
                        checked={form.type === 'alert'}
                        onClick={() => { if (!editingId) patch({ type: 'alert' }) }}
                        description="接收告警中心推送的告警，自动触发诊断"
                      >
                        告警诊断
                      </Choice>
                    </div>
                    {editingId && <p className="mt-[6px] text-[13px] text-[#a8abb2]">任务类型创建后不可修改，如需切换请新建配置。</p>}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-[10px]">
                    <Choice
                      checked
                      onClick={() => {}}
                      description="按周期主动执行只读分析场景，产出报告并推送"
                    >
                      定时任务
                    </Choice>
                  </div>
                )}
              </FormRow>

              <FormRow label="任务名称" required>
                <input
                  value={form.name}
                  onChange={(e) => patch({ name: e.target.value })}
                  placeholder={form.type === 'scheduled' ? '例如：核心集群 GPU 闲置算力周报' : '例如：生产 GPU 集群严重告警自动诊断'}
                  className={inputCls}
                />
              </FormRow>

              {form.type === 'scheduled' ? (
                <>
                  <FormRow label="任务场景" required>
                    <select value={form.scene} onChange={(e) => patch({ scene: e.target.value })} className={inputCls}>
                      {isAdmin ? (
                        <>
                          <optgroup label="平台运维场景">
                            {ADMIN_SCENE_OPTIONS.map((option) => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </optgroup>
                          <optgroup label="项目业务场景">
                            {USER_SCENE_OPTIONS.map((option) => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </optgroup>
                        </>
                      ) : (
                        USER_SCENE_OPTIONS.map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))
                      )}
                    </select>
                  </FormRow>

                  <FormRow label="分析重点" alignTop>
                    <textarea
                      value={form.focus}
                      onChange={(e) => patch({ focus: e.target.value })}
                      rows={2}
                      placeholder="选填，补充希望 AI 重点关注的指标、时间窗口或对比基线"
                      className="w-full resize-none rounded-[4px] border border-[#dcdfe6] bg-white px-[10px] py-[8px] text-[15px] leading-[20px] text-[#1f2329] outline-none focus:border-[#166EFF]"
                    />
                  </FormRow>

                  <FormRow label="调度周期" required alignTop={form.cron === '自定义 Cron'}>
                    <select value={form.cron} onChange={(e) => patch({ cron: e.target.value })} className={inputCls}>
                      {CRON_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                    {form.cron === '自定义 Cron' && (
                      <input
                        value={form.customCron}
                        onChange={(e) => patch({ customCron: e.target.value })}
                        placeholder="0 9 * * 1"
                        className={`${inputCls} mt-[6px] font-mono`}
                      />
                    )}
                  </FormRow>

                  <FormRow label="下次运行">
                    <div className="flex h-[34px] items-center rounded-[4px] border border-[#e6e8eb] bg-[#f7f8fa] px-[10px] text-[15px] text-[#606266]">
                      {nextRunLabel(form.cron)}
                    </div>
                  </FormRow>
                </>
              ) : (
                <>
                  <FormRow label="告警级别" required>
                    <div className="flex flex-wrap gap-[16px]">
                      {ALERT_SEVERITY_OPTIONS.map((option) => (
                        <label key={option} className="flex cursor-pointer items-center gap-[6px] text-[15px] text-[#1f2329]">
                          <input
                            type="checkbox"
                            checked={form.severities.includes(option)}
                            onChange={() => toggleIn('severities', option)}
                            className="h-[14px] w-[14px] cursor-pointer accent-[#166EFF]"
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </FormRow>

                  <FormRow label="告警类别" required>
                    <div className="flex flex-wrap gap-[16px]">
                      {ALERT_CATEGORY_OPTIONS.map((option) => (
                        <label key={option} className="flex cursor-pointer items-center gap-[6px] text-[15px] text-[#1f2329]">
                          <input
                            type="checkbox"
                            checked={form.categories.includes(option)}
                            onChange={() => toggleIn('categories', option)}
                            className="h-[14px] w-[14px] cursor-pointer accent-[#166EFF]"
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </FormRow>

                  <FormRow label="告警策略" alignTop>
                    <StrategyMultiSelect
                      value={form.strategyFilter}
                      allowedCategories={form.categories}
                      onChange={(next) => patch({ strategyFilter: next })}
                    />
                  </FormRow>

                  <FormRow label="诊断后动作" required alignTop>
                    <div className="flex gap-[10px]">
                      <Choice
                        checked={form.execMode === 'diagnose_and_propose'}
                        onClick={() => patch({ execMode: 'diagnose_and_propose' })}
                        description="产出根因结论并生成待人工确认的处置审批单"
                      >
                        自动诊断 + 生成审批单
                      </Choice>
                      <Choice
                        checked={form.execMode === 'diagnose_only'}
                        onClick={() => patch({ execMode: 'diagnose_only' })}
                        description="只输出诊断结论与建议，不生成任何变更动作"
                      >
                        仅自动诊断
                      </Choice>
                    </div>
                  </FormRow>

                  <FormRow label="冷却时间" required alignTop>
                    <div className="w-[200px]">
                      <select
                        value={form.cooldownMinutes}
                        onChange={(e) => patch({ cooldownMinutes: Number(e.target.value) })}
                        className={inputCls}
                      >
                        {COOLDOWN_OPTIONS.map((option) => <option key={option} value={option}>{option} 分钟</option>)}
                      </select>
                    </div>
                    <p className="mt-[4px] text-[13px] text-[#a8abb2]">同一监控目标在冷却期内重复告警不再创建新任务。</p>
                  </FormRow>
                </>
              )}

              {!editingId && form.type === 'scheduled' && (
                <div className="mt-[4px] pl-[96px]">
                  <label className="inline-flex cursor-pointer items-center gap-[6px] text-[15px] text-[#1f2329]">
                    <input
                      type="checkbox"
                      checked={form.runNow}
                      onChange={(e) => patch({ runNow: e.target.checked })}
                      className="h-[14px] w-[14px] cursor-pointer accent-[#166EFF]"
                    />
                    创建后立即运行一次
                  </label>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-[8px] border-t border-[#f0f0f0] px-[24px] py-[12px]">
              <button type="button" onClick={() => setModalOpen(false)} className="h-[32px] cursor-pointer rounded-[4px] border border-[#dcdfe6] px-[14px] text-[15px] text-[#606266] hover:border-[#166EFF] hover:text-[#166EFF]">取消</button>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={submit}
                className={`h-[32px] rounded-[4px] px-[14px] text-[15px] text-white ${canSubmit ? 'cursor-pointer bg-[#166EFF] hover:bg-[#0958D9]' : 'cursor-not-allowed bg-[#a8c6ff]'}`}
              >
                {editingId ? '保存' : '确定'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4" onClick={() => setDeleteTarget(null)}>
          <div className="w-full max-w-[420px] rounded-[8px] border border-[#e6e8eb] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.18)]" onClick={(event) => event.stopPropagation()}>
            <div className="px-[18px] pt-[18px] pb-[8px]">
              <h2 className="text-[17px] font-semibold text-[#1f2329]">删除该任务计划？</h2>
              <p className="mt-[8px] text-[15px] leading-[20px] text-[#606266]">
                删除后不再触发新的运行，已生成的历史执行记录与审计留存不受影响。
              </p>
              <p className="mt-[6px] truncate text-[14px] text-[#8c8c8c]">{deleteTarget.name}</p>
            </div>
            <div className="flex justify-end gap-[8px] px-[18px] pt-[8px] pb-[16px]">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-[32px] cursor-pointer rounded-[4px] border border-[#dcdfe6] px-[14px] text-[15px] text-[#606266] hover:border-[#166EFF] hover:text-[#166EFF]">取消</button>
              <button
                type="button"
                onClick={() => {
                  onChangeConfigs(configs.filter((item) => item.id !== deleteTarget.id))
                  setToast(`配置「${deleteTarget.name}」已删除`)
                  setDeleteTarget(null)
                }}
                className="h-[32px] cursor-pointer rounded-[4px] bg-[#FF4D4F] px-[14px] text-[15px] text-white hover:bg-[#CF1322]"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}