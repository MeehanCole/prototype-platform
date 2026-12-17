import prdRaw from './prd_v2.md?raw'
import { pick, DocPanel, DocProvider, NewTag, type FeatureDoc } from '@/lib/feature-tags/core'

export { DocPanel, DocProvider, NewTag }

export const FEATURES: Record<string, FeatureDoc> = {
  'F-01': {
    type: '变更',
    title: '基础配置信息上移至顶部概览卡，并与创建页字段对齐',
    changes: [
      '将原【服务配置】Tab 下的基础配置信息上移整合至页面顶部概览卡，切换任意 Tab 均常驻可见',
      '第一行展示服务名称、发布状态及操作按钮（发布/停止发布、编辑、删除、刷新）',
      '第二行以 3 列网格展示：服务名称、调用模型名、发布类型、后端推理类型、后端推理实例、创建时间及关联模型（公开发布+内部推理实例时）',
    ],
    prdRef: 'FR-1',
    doc: pick(prdRaw, '**FR-1 服务名称统一**'),
  },
  'F-02': {
    type: '变更',
    title: '「模型名称」改为「调用模型名」并与 API 文档联动',
    changes: [
      '标签由「模型名称」改为「调用模型名」，与创建/编辑页完全一致',
      '同步驱动【API 文档】Tab 示例代码中 "model" 字段动态展示当前服务的调用模型名',
    ],
    prdRef: 'FR-2',
    doc: pick(prdRaw, '**FR-2 调用模型名统一**'),
  },
  'F-03': {
    type: '变更',
    title: '「后端推理类型」统一与高可用安全项对齐',
    changes: [
      '顶部概览卡展示「后端推理类型」，枚举值为「内部推理实例 / 外部推理实例」',
      '【模型Fallback】在常规路由或灰度发布策略下均展示「是否开启」与「兜底推理实例」',
      '【全局限流】开启时补充展示「请求频次上限」，【请求超时时间】命名与创建页一致',
    ],
    prdRef: 'FR-3',
    doc: pick(prdRaw, '**FR-3 后端推理类型统一与模型Fallback联动**'),
  },
  'F-04': {
    type: '变更',
    title: '「后端推理实例」展示对齐',
    changes: [
      '顶部概览卡展示关联的「后端推理实例」及运行状态（正常 / 异常），与列表页和创建/编辑页一致',
    ],
    prdRef: 'FR-4',
    doc: pick(prdRaw, '**FR-4 后端推理实例统一**'),
  },
  'F-05': {
    type: '新增',
    title: '【服务配置】聚焦策略项并与创建页对齐（缓存 / 流量分发 / 高可用与安全）',
    changes: [
      '【服务配置】Tab 纯粹承载策略项：缓存加速 -> 流量分发策略 -> 模型Fallback -> 全局限流 -> 请求超时时间',
      '【流量分发策略】展示「是否开启」「策略类型（常规路由策略 / 灰度发布策略）」「分发方式（按权重分发 / 金丝雀发布 / 蓝绿发布）」与「权重配置」',
      '蓝绿发布在「权重配置」中采用与创建页相同的状态徽章「当前生效 (100%) / 待命 (0%)」只读展示',
    ],
    prdRef: 'FR-5',
    doc: pick(prdRaw, '**FR-5 路由策略灰度发布'),
  },
  'F-06': {
    type: '变更',
    title: '【API 文档】精简为两步结构，支持 Chat Completions / Responses / Messages / Embeddings / Rerank 五类示例',
    changes: [
      '移除冗余的「设置环境变量（Linux/MacOS、CMD、PowerShell）」步骤与歧义的「编辑」按钮，收敛为「1. 获取 API Key」+「2. 调用示例」两步即拷即用结构；步骤 1 文案统一为「前往 API Key 管理页面 创建密钥，并在该密钥操作栏的「服务绑定」中关联当前服务；调用时将下方代码中的API Key替换为实际密钥。」',
      '接口切换栏改为按服务实际配置的示例类型动态渲染（docCategories）：对话类 / 向量类 / 重排类不混用；对话服务只展示所选 1～3 种，向量服务（bge-m3向量服务）仅展示 Embeddings，重排服务（bge-reranker重排服务）仅展示 Rerank',
      '五类示例：Chat Completions（OpenAI）、Responses（OpenAI）、Messages（Anthropic）、Embeddings（OpenAI）、Rerank（通用）；去除 openai/、anthropic/ URL 前缀（OpenAI Base URL 为 .../uat/v1，Anthropic SDK base_url 为 .../uat、cURL 为 .../uat/v1/messages）',
      '新增向量与重排示例：Embeddings 使用 OpenAI SDK 调用 .../v1/embeddings；Rerank 使用 requests 调用 .../v1/rerank',
      '鉴权统一使用 Authorization: Bearer（Anthropic Python SDK 使用 auth_token）；代码卡片顶栏提供 curl / python 切换与纯图标一键复制，自动填入当前服务的调用模型名',
    ],
    prdRef: 'FR-6',
    doc: pick(prdRaw, '**FR-6 【API 文档】五类接口调用示例重构**'),
  },
}
