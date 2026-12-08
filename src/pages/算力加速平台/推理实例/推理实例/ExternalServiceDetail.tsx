/**
 * 外部推理实例详情
 * 按设计稿还原：概要卡片（名称 / 状态 / 实例描述 / 更新时间 / 编辑·删除·刷新）+ 「模型信息」Tab 的扁平信息行
 * 与原稿唯一差异：访问地址一栏按已有协议展示 OpenAI / Anthropic 两类完整地址，可一键复制
 */
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  Box,
  Check,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { AnthropicIcon, OpenAiIcon, StatusBadge } from './_shared'
import { NewTag } from './feature-tags'
import type { ExternalServicePayload } from './CreateExternalService'
import { cn } from '@/lib/utils'

export interface ExternalDetailService extends ExternalServicePayload {
  id: string
  status: 'off' | 'running'
  /** 更新时间 */
  updatedAt?: string
}

type Protocol = 'OpenAI' | 'Anthropic'

/** 信息行: 左标签 + 右值（无冒号，与设计稿一致） */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex text-[12px] leading-8">
      <span className="w-[88px] shrink-0 text-[#646a73]">{label}</span>
      <span className="min-w-0 flex-1 text-[#1f2329]">{children}</span>
    </div>
  )
}

export function ExternalServiceDetail({
  svc,
  onBack,
  onEdit,
  onDelete,
}: {
  svc: ExternalDetailService
  onBack: () => void
  onEdit?: () => void
  onDelete?: () => void
}) {
  const [copied, setCopied] = useState<string | null>(null)
  const [showKey, setShowKey] = useState(false)

  /** 已配置的协议地址（仅 OpenAI / Anthropic 两类） */
  const endpoints: { protocol: Protocol; url: string }[] = []
  if (svc.openaiEndpoint) endpoints.push({ protocol: 'OpenAI', url: svc.openaiEndpoint })
  if (svc.anthropicEndpoint) endpoints.push({ protocol: 'Anthropic', url: svc.anthropicEndpoint })
  if (endpoints.length === 0 && svc.endpoint) {
    endpoints.push({ protocol: 'OpenAI', url: svc.endpoint })
  }

  const copy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text)
    setCopied(key)
    window.setTimeout(() => setCopied(null), 1500)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* 页头：返回外部推理实例列表 */}
      <div className="flex h-9 shrink-0 items-center gap-2.5 border-b border-[#e5e6eb] px-6">
        <button
          type="button"
          onClick={onBack}
          className="text-[#646a73] transition-colors hover:text-[#1668ff]"
          title="返回外部推理实例"
        >
          <ArrowLeft size={15} />
        </button>
        <span className="h-3.5 w-px bg-[#d9dce3]" />
        <h1 className="text-[14px] font-medium text-[#1f2329]">外部推理实例详情</h1>
        <NewTag code="F-EXTERNAL-DETAIL" compact />
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-3">
        {/* 概要卡片 */}
        <div className="rounded-[2px] border border-[#e5e6eb] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            {svc.logoUrl ? (
              <img
                src={svc.logoUrl}
                alt={svc.name}
                className="h-7 w-7 shrink-0 rounded-[4px] border border-[#e5e6eb] object-cover"
              />
            ) : (
              <Box size={26} className="shrink-0 text-[#1668ff]" strokeWidth={1.6} />
            )}
            <span className="text-[15px] font-medium text-[#1f2329]">{svc.name}</span>
            <StatusBadge status={svc.status} />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-10 gap-y-1 text-[12px]">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-[#8f959e]">实例描述：</span>
              <span className="min-w-0 truncate text-[#1f2329]" title={svc.description}>
                {svc.description || '-'}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-[#8f959e]">更新时间：</span>
              <span className="min-w-0 truncate text-[#1f2329]">
                {svc.updatedAt ?? '2026-12-02 09:51:12'}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="flex h-7 items-center gap-1 rounded-[2px] border border-[#d9dce3] bg-white px-3 text-[12px] text-[#1f2329] hover:border-[#1668ff] hover:text-[#1668ff]"
            >
              <Pencil size={11} />
              编辑
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="flex h-7 items-center gap-1 rounded-[2px] border border-[#d9dce3] bg-white px-3 text-[12px] text-[#1f2329] hover:border-[#f53f3f] hover:text-[#f53f3f]"
            >
              <Trash2 size={11} />
              删除
            </button>
            <button
              type="button"
              className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-[#d9dce3] bg-white text-[#646a73] hover:border-[#1668ff] hover:text-[#1668ff]"
              title="刷新"
            >
              <RefreshCw size={12} />
            </button>
          </div>
        </div>

        {/* 模型信息面板 */}
        <div className="mt-3 rounded-[2px] border border-[#e5e6eb] bg-white">
          <div className="flex h-9 items-stretch border-b border-[#e5e6eb] bg-[#f4f4f5]">
            <button className="bg-[#1668ff] px-4 text-[13px] text-white">模型信息</button>
          </div>

          <div className="px-5 py-2">
            <Row label="模型厂商">{svc.vendor || '-'}</Row>

            {/* 访问地址：按已配置协议分区展示 OpenAI / Anthropic 两类完整地址 */}
            <Row label="访问地址">
              {endpoints.length > 0 ? (
                <div className="flex flex-col gap-1.5 py-1.5">
                  {endpoints.map((ep) => (
                    <div key={ep.protocol} className="group flex items-center gap-2">
                      <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[3px] border border-[#e5e6eb] bg-[#f5f6f8] text-[#646a73]">
                        {ep.protocol === 'OpenAI' ? (
                          <OpenAiIcon size={11} />
                        ) : (
                          <AnthropicIcon size={10} />
                        )}
                      </span>
                      <span className="shrink-0 text-[#646a73]">{ep.protocol}</span>
                      <span className="min-w-0 flex-1 break-all font-mono text-[11px] text-[#1f2329]">
                        {ep.url}
                      </span>
                      <button
                        type="button"
                        title={`复制 ${ep.protocol} 地址`}
                        onClick={() => copy(ep.protocol, ep.url)}
                        className={cn(
                          'shrink-0 text-[#8f959e] transition-colors hover:text-[#1668ff]',
                          copied === ep.protocol ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
                        )}
                      >
                        {copied === ep.protocol ? (
                          <Check size={12} className="text-[#52c41a]" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                '-'
              )}
            </Row>

            <Row label="模型类型">{svc.modelType || '-'}</Row>
            <Row label="模型名称">{svc.model || '-'}</Row>
            <Row label="模型介绍">{svc.modelIntro || '-'}</Row>

            <Row label="访问凭证">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12px] text-[#1f2329]">
                  {svc.apiKey ? (showKey ? svc.apiKey : '********************') : '-'}
                </span>
                {svc.apiKey && (
                  <>
                    <button
                      type="button"
                      onClick={() => copy('apiKey', svc.apiKey ?? '')}
                      className="text-[#1668ff] transition-opacity hover:opacity-70"
                      title="复制访问凭证"
                    >
                      {copied === 'apiKey' ? (
                        <Check size={12} className="text-[#52c41a]" />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="text-[#8f959e] transition-colors hover:text-[#1668ff]"
                      title={showKey ? '隐藏访问凭证' : '显示访问凭证'}
                    >
                      {showKey ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                  </>
                )}
              </div>
            </Row>

            <Row label="模型标签">
              {svc.tags?.length ? (
                <span className="flex flex-wrap items-center gap-1.5 py-1.5">
                  {svc.tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex h-5 items-center rounded-[2px] border border-[#e5e6eb] bg-[#f7f8fa] px-1.5 text-[12px] text-[#4e5969]"
                    >
                      {t}
                    </span>
                  ))}
                </span>
              ) : (
                '-'
              )}
            </Row>

            <Row label="上下文长度">{svc.contextLength ? `${svc.contextLength}K` : '-'}</Row>
            <Row label="模型参数">{svc.paramSize ? `${svc.paramSize}B` : '-'}</Row>
          </div>
        </div>
      </div>
    </div>
  )
}
