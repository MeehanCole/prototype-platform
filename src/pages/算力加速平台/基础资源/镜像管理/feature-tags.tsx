/**
 * 镜像管理 · 功能点批注配置（变更点视角）
 *
 * 通用件（Provider / NewTag / DocPanel / pick）来自 @/lib/feature-tags/core，
 * 本文件只保留「本次做了什么」的配置。
 */
import prdRaw from './prd.md?raw'
import { pick, type FeatureDoc } from '@/lib/feature-tags/core'

export { DocPanel, DocProvider, NewTag } from '@/lib/feature-tags/core'

export const FEATURES: Record<string, FeatureDoc> = {
  'F-NAV': {
    type: '新增',
    title: '基础资源下新增「镜像管理」页面',
    changes: [
      '左侧导航「基础资源 → 镜像管理」由静态条目补齐路由与选中态，进入本页',
      '页面按设计稿 1:1 还原：标题 + 来源 Tab + 右侧检索 + 四列镜像卡片 + 底部分页',
      '外壳复用平台外壳素材（src/lib/platform-shell），不修改共享预设',
    ],
    prdRef: 'PRD 1',
    doc: pick(prdRaw, '> 本页为', '## 1. 背景与目标'),
  },

  'F-TAB': {
    type: '新增',
    title: '按镜像来源分 Tab 浏览',
    changes: [
      'Tab 栏整条为浅灰底（#F5F6FA），选中项为品牌蓝实心胶囊（#1B70F5 + 白字）',
      '三个 Tab 分别为「容器镜像 / 镜像仓库 / 基础镜像」，切换后卡片列表与分页同步重置',
    ],
    prdRef: 'PRD 3.1',
    doc: pick(prdRaw, '### 3.1 Tab 栏', '### 3.2'),
  },

  'F-CARD': {
    type: '新增',
    title: '镜像卡片：图标 + 名称 + 三行元信息 + 操作',
    changes: [
      '卡片顶部居中展示镜像图标（40×40，按镜像来源着色）',
      '依次展示镜像名称、版本号、镜像大小、镜像类型、镜像地址（地址超长单行省略，hover 显示全量）',
      '底部为操作按钮：容器镜像为「创建主机实例｜详情」，镜像仓库为「详情｜删除」',
    ],
    prdRef: 'PRD 3.2',
    doc: pick(prdRaw, '### 3.2 镜像卡片', '### 3.3'),
  },

  'F-PAGINATION': {
    type: '变更',
    title: '分页沿用通用件，当前页为品牌蓝实心方块',
    changes: [
      '右下角展示「共 N 条 · 每页条数 · 上一页 · 页码 · 下一页」',
      '当前页为 #1B70F5 实心方块 + 白字，其余页码为 #F5F5F5 方块',
    ],
    prdRef: 'PRD 3.4',
    doc: pick(prdRaw, '### 3.4 分页', '## 4.'),
  },
}
