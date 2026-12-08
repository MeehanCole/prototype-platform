/**
 * 推理实例 · 功能点批注配置（变更点视角）
 *
 * 通用件（Provider / NewTag / DocPanel / pick）来自 @/lib/feature-tags/core，
 * 本文件只保留「本次改了什么」的配置。
 * 弹性扩缩容相关变更不在此页变更清单中展示。
 */
import prdRaw from './prd.md?raw'
import { pick, type FeatureDoc } from '@/lib/feature-tags/core'

export { DocPanel, DocProvider, NewTag } from '@/lib/feature-tags/core'

export const FEATURES: Record<string, FeatureDoc> = {
  'F-EXTERNAL': {
    type: '新增',
    title: '外部推理实例支持 OpenAI / Anthropic 双协议访问地址配置',
    changes: [
      '「外部推理实例」Tab 还原卡片列表（模型厂商 / 外部模型标签 / 访问地址 / 编辑与删除），访问地址前以中性灰品牌图标区分 OpenAI 与 Anthropic 并支持悬浮一键复制',
      '「创建/编辑外部推理实例」独立子页面支持基本信息与模型信息全量配置',
      '访问地址支持 OpenAI 与 Anthropic 两类协议胶囊按需启停（至少保留一项），启用后展示对应全宽完整 URL 输入框',
      '示例数据访问地址补全为完整接口路径，OpenAI 使用 /v1/responses 形式',
    ],
    rules: [
      { rule: '至少启用一种接口协议', message: '仅剩一个已启用协议时不可取消勾选；已启用协议的完整访问地址为必填项' },
    ],
    prdRef: 'PRD 4.5',
    doc: '外部推理实例支持同时或单独配置 OpenAI（完整 URL，如 /v1/chat/completions、/v1/responses）与 Anthropic（/v1/messages）完整访问地址，便于网关按协议透传转发。',
  },

  'F-EXTERNAL-DETAIL': {
    type: '新增',
    title: '新增外部推理实例详情页，访问地址按 OpenAI / Anthropic 协议分行展示',
    changes: [
      '外部推理实例卡片可点击进入详情（此前卡片无点击行为）',
      '概要卡片：实例名称 / 状态 / 实例描述 / 更新时间 / 编辑·删除·刷新',
      '「模型信息」Tab 按标签-值行还原：模型厂商、访问地址、模型类型、模型名称、模型介绍、访问凭证、模型标签、上下文长度、模型参数',
      '访问地址一行按已配置协议展开，OpenAI / Anthropic 各展示完整 URL，支持悬浮一键复制',
      '访问凭证默认掩码，提供复制与显示/隐藏切换',
    ],
    prdRef: 'PRD 4.6',
    doc: pick(prdRaw, '### 4.6 外部推理实例详情', '## 5. 业务规则与校验'),
  },

  'F-TERM': {
    type: '变更',
    title: '术语统一：服务 → 实例',
    changes: [
      'Tab 由「内部/外部推理服务」改为「内部/外部推理实例」',
      '卡片与详情字段由「服务ID」改为「实例ID」',
      '表单字段由「服务名称 / 服务描述 / 服务模型名称 / 服务模型版本」改为「实例名称 / 实例描述 / 实例模型名称 / 实例模型版本」',
      '页面标题与删除确认文案同步改为「创建/编辑/删除…推理实例」',
    ],
    prdRef: 'PRD 4.1 ~ 4.6',
    doc: '本页对象统一称为「推理实例」，包括内部推理实例与外部推理实例两类；原「推理服务」仅作为能力域名称（左侧导航「模型服务 → 推理服务」）保留。',
  },
}
