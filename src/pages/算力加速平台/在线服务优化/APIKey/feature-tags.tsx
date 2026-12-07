/**
 * API Key 管理页的功能点清单（本轮变更）。
 *
 * 页面本身是线上产品的 1:1 还原，但本轮在还原基础上做了若干交互与数据增强，
 * 这里登记为「变更」类型，使其在 Host 层「本次变更」速览面板中可被看到，
 * 并支持从面板「查看完整说明」跳到本页 DocPanel。
 */
import prdRaw from './prd.md?raw'
import { pick, DocPanel, DocProvider, NewTag, type FeatureDoc } from '@/lib/feature-tags/core'

export { DocPanel, DocProvider, NewTag }

export const FEATURES: Record<string, FeatureDoc> = {
  'F-01': {
    type: '变更',
    title: '白名单升级为 IP 白名单（支持 IPv4 / IPv6 / 网段 / 多地址）',
    changes: [
      '「设置白名单」弹窗将白名单内容升级为 IP 白名单：支持 IPv4、IPv6 单一地址，以及 CIDR 网段（如 192.168.0.0/24）',
      '支持多个地址用英文逗号隔开一次性录入，列表内以「标签块」形式呈现，每个块右侧带独立的删除 X 按钮，可单独移除',
      '列表「白名单」列沿用浅蓝标签样式展示',
    ],
    rules: [
      { rule: 'IP 格式不合法（非 IPv4/IPv6/CIDR）', message: '校验失败并提示，禁止保存' },
      { rule: '空白名单保存', message: '视为关闭白名单，列表该列显示「–」' },
      { rule: '调用方源 IP 不在白名单中', message: '拒绝访问并返回错误提示「当前访问源 IP 不在白名单中，访问被拒绝」' },
    ],
  },
  'F-03': {
    type: '变更',
    title: '新增启用 / 禁用切换（带确认弹窗）',
    changes: [
      '操作项中新增「启用 / 禁用」切换；执行前弹窗二次确认（启用、禁用分别给出对应提示），确认后才变更密钥状态',
      '与列表既有「编辑 / 删除 / 服务绑定 / 设置限流 / 设置白名单」合并为统一操作集合，无多余操作项',
    ],
    rules: [
      { rule: '禁用已启用的密钥', message: '弹窗提示「禁用后将立即使该密钥失效，调用方将无法鉴权」' },
      { rule: '启用已禁用的密钥', message: '弹窗提示「启用后该密钥将恢复可用」' },
      { rule: '使用已禁用的 API Key 发起调用', message: '拒绝访问并返回错误提示「该 API Key 已被禁用，访问被拒绝」' },
    ],
  },
  'F-04': {
    type: '变更',
    title: '列表列顺序与操作项样式优化',
    changes: [
      '表格列顺序固定为：名称 → API Key → 描述 → 官方服务 → 私有服务 → 限额配置 → 白名单 → 创建时间 → 操作',
      '操作列由平铺改为「编辑」+「服务绑定」直接展示、其余（设置限流 / 设置白名单 / 启用·禁用 / 删除）收进「···」气泡菜单，整体留白更紧凑',
    ],
  },
  'F-05': {
    type: '新增',
    title: '补充页面描述并常驻「OpenAI / Anthropic」双协议 Base URL',
    changes: [
      '「API Key 管理」标题下方新增页面描述，统一说明密钥管理及双协议 Base URL 的适用范围（与「在线服务」「模型体验」页头风格一致）',
      '工具栏与密钥表格之间直接并列展示 OpenAI 与 Anthropic 两个 Base URL 框（去掉独立小标题行，界面更紧凑），配官方品牌图标与右侧纯图标一键复制',
      'OpenAI 体系（必须带 /v1）：官方默认 Base URL 是 https://api.openai.com/v1，SDK / Agent（OpenAI SDK、Cursor、Codex、Dify 等）只会往后拼 /chat/completions 或 /responses（不会拼 /v1），所以展示 http://kgateway.10.4.13.17.nip.io/uat/compatible-mode/v1 ✅',
      'Anthropic 体系（不能带 /v1）：官方默认 Base URL 是 https://api.anthropic.com（本身不带 /v1），Anthropic SDK 和 Claude Code（ANTHROPIC_BASE_URL）会自动往后拼 /v1/messages（自带 /v1），所以展示 http://kgateway.10.4.13.17.nip.io/uat/apps/anthropic ✅（若带 /v1 会拼成 .../apps/anthropic/v1/v1/messages 导致 404）',
    ],
    rules: [
      {
        rule: 'OpenAI 网关路由映射（/uat/compatible-mode/v1/*）',
        message: '转发至后端 /v1/*，同一 Base URL 同时兼容 /chat/completions 与 /responses 接口',
      },
      {
        rule: 'Anthropic 网关路由映射（/uat/apps/anthropic/*）',
        message: '转发至后端 /*（客户端请求自带 /v1/messages），展示地址禁止携带 /v1',
      },
    ],
    prdRef: 'FR-10',
    doc: pick(prdRaw, '**FR-10 顶部页面描述与全局 Base URL 栏**'),
  },
}
