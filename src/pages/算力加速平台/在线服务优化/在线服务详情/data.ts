export type DocCategory = 'chat' | 'responses' | 'messages' | 'embeddings' | 'rerank'

export type Instance = {
  label: string
  running: boolean
  weight?: number
  role?: '基线' | '金丝雀' | '主' | '备'
}
export type ServiceDetail = {
  name: string
  model: string
  associatedModel?: string
  published: boolean
  createdAt: string
  publishType: string
  routeOn?: boolean
  routeMode: string
  instances: Instance[]
  cacheOn: boolean
  cacheTime: string
  fallbackOn: boolean
  fallbackType: string
  fallbackModels: string[]
  rpmOn: boolean
  rpm: string
  backendType: '内部推理服务' | '外部推理服务'
  timeout: string
  docCategories: DocCategory[]
}

/* 在线服务 mock 数据（列表 / 详情 / 编辑 三页共享）
   覆盖列表页全部 6 条策略，保证任意一行点「编辑」或「详情」数据完全一致 */
export const DETAILS: Record<string, ServiceDetail> = {
  测试外部2: {
    name: '测试外部2',
    model: 'qwen-max',
    published: true,
    createdAt: '2026-11-02 14:22:02',
    publishType: '私有发布',
    routeOn: false,
    routeMode: '按权重分发',
    instances: [{ label: '阿里不完整路径', running: true, weight: 100 }],
    cacheOn: false,
    cacheTime: '60秒',
    fallbackOn: false,
    fallbackType: '内部推理服务',
    fallbackModels: [],
    rpmOn: true,
    rpm: '5000',
    backendType: '外部推理服务',
    timeout: '180秒',
    docCategories: ['chat', 'responses', 'messages'],
  },
  测试外部服务: {
    name: '测试外部服务',
    model: 'qwen-plus',
    published: true,
    createdAt: '2026-11-01 10:18:42',
    publishType: '私有发布',
    routeOn: true,
    routeMode: '金丝雀发布',
    instances: [
      { label: '百炼基线服务', running: true, weight: 90, role: '基线' },
      { label: '百炼灰度服务', running: true, weight: 10, role: '金丝雀' },
    ],
    cacheOn: true,
    cacheTime: '120秒',
    fallbackOn: false,
    fallbackType: '内部推理服务',
    fallbackModels: [],
    rpmOn: false,
    rpm: '',
    backendType: '外部推理服务',
    timeout: '180秒',
    docCategories: ['chat', 'responses'],
  },
  gge: {
    name: 'gge',
    model: 'QwQ-32B',
    published: false,
    createdAt: '2026-10-30 16:42:11',
    publishType: '私有发布',
    routeOn: true,
    routeMode: '蓝绿发布',
    instances: [
      { label: 'kt服务-蓝组', running: true, weight: 100, role: '主' },
      { label: 'kt服务-绿组', running: true, weight: 0, role: '备' },
    ],
    cacheOn: false,
    cacheTime: '60秒',
    fallbackOn: false,
    fallbackType: '内部推理服务',
    fallbackModels: [],
    rpmOn: false,
    rpm: '',
    backendType: '内部推理服务',
    timeout: '180秒',
    docCategories: ['chat'],
  },
  测试外部: {
    name: '测试外部',
    model: 'Qwen2.5-72B-Instruct',
    published: false,
    createdAt: '2026-11-02 13:35:24',
    publishType: '私有发布',
    routeOn: true,
    routeMode: '按权重分发',
    instances: [
      { label: 'demo-18080-qwen25-72b-instruct-vllm-prod-a', running: true, weight: 10 },
      { label: 'demo-18081', running: true, weight: 10 },
      { label: 'demo-18082', running: true, weight: 10 },
      { label: 'demo-18083', running: true, weight: 10 },
      { label: 'demo-18084', running: true, weight: 10 },
      { label: 'demo-18085', running: true, weight: 10 },
      { label: 'demo-18086', running: true, weight: 10 },
      { label: 'demo-18087', running: true, weight: 10 },
      { label: 'demo-18088', running: false, weight: 10 },
      { label: 'demo-18089', running: true, weight: 10 },
    ],
    cacheOn: true,
    cacheTime: '100秒',
    fallbackOn: true,
    fallbackType: '内部推理服务',
    fallbackModels: ['vllm验证'],
    rpmOn: true,
    rpm: '2000',
    backendType: '外部推理服务',
    timeout: '180秒',
    docCategories: ['chat', 'responses', 'messages'],
  },
  验证缓存设置: {
    name: '验证缓存设置',
    model: 'Qwen3-32B',
    published: false,
    createdAt: '2026-10-29 09:27:03',
    publishType: '私有发布',
    routeOn: false,
    routeMode: '按权重分发',
    instances: [{ label: 'test', running: false, weight: 100 }],
    cacheOn: true,
    cacheTime: '60秒',
    fallbackOn: false,
    fallbackType: '内部推理服务',
    fallbackModels: [],
    rpmOn: false,
    rpm: '',
    backendType: '内部推理服务',
    timeout: '180秒',
    docCategories: ['chat', 'messages'],
  },
  '1个服务': {
    name: '1个服务',
    model: 'DeepSeek-R1-Distill-Qwen-32B',
    published: false,
    createdAt: '2026-10-28 11:05:37',
    publishType: '私有发布',
    routeOn: false,
    routeMode: '按权重分发',
    instances: [{ label: 'test', running: true, weight: 100 }],
    cacheOn: true,
    cacheTime: '300秒',
    fallbackOn: false,
    fallbackType: '内部推理服务',
    fallbackModels: [],
    rpmOn: true,
    rpm: '1000',
    backendType: '内部推理服务',
    timeout: '180秒',
    docCategories: ['chat'],
  },
  'bge-m3向量服务': {
    name: 'bge-m3向量服务',
    model: 'BAAI/bge-m3',
    published: true,
    createdAt: '2026-11-03 10:15:20',
    publishType: '私有发布',
    routeOn: false,
    routeMode: '按权重分发',
    instances: [{ label: 'bge-m3-prod', running: true, weight: 100 }],
    cacheOn: false,
    cacheTime: '60秒',
    fallbackOn: false,
    fallbackType: '内部推理服务',
    fallbackModels: [],
    rpmOn: true,
    rpm: '3000',
    backendType: '内部推理服务',
    timeout: '60秒',
    docCategories: ['embeddings'],
  },
  'bge-reranker重排服务': {
    name: 'bge-reranker重排服务',
    model: 'BAAI/bge-reranker-v2-m3',
    published: true,
    createdAt: '2026-11-03 11:02:45',
    publishType: '私有发布',
    routeOn: false,
    routeMode: '按权重分发',
    instances: [{ label: 'bge-reranker-prod', running: true, weight: 100 }],
    cacheOn: false,
    cacheTime: '60秒',
    fallbackOn: false,
    fallbackType: '内部推理服务',
    fallbackModels: [],
    rpmOn: true,
    rpm: '3000',
    backendType: '内部推理服务',
    timeout: '60秒',
    docCategories: ['rerank'],
  },
}

const DEFAULT_DETAIL: ServiceDetail = DETAILS['测试外部']

export { DEFAULT_DETAIL }
