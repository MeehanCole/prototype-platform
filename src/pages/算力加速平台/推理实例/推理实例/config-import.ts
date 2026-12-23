/**
 * 推理实例 · 配置文件 / 启动命令 / 环境变量 的纯数据层
 *
 * 为什么需要这一层：
 *   平台托管（KubeRay）下 `vllmOption.config` 是一段 **YAML 字符串**，渲染成 ConfigMap
 *   后以 `SERVING_CONFIG_FILE` 挂载；用户习惯直接粘贴 `vllm serve --xx xx` 的命令行，
 *   直接粘进 YAML 会把整段配置解析坏。因此需要把「命令行 / .env 脚本」翻译成
 *   「YAML 键值 + 环境变量」，并把由 CR 控制器接管的参数/变量剔除出去。
 *
 * 本文件只有类型与纯函数，不含 JSX（组件在 ConfigImportModal.tsx）。
 */

// ---------------------------------------------------------------- 基础类型

/** 环境变量行（与表单里的可编辑行同构） */
export type EnvRow = { id: number; key: string; value: string }

/** 提交 / 模板里落库的键值对 */
export interface EnvItem {
  key: string
  value: string
}

/** 平台托管 + KTransformer 的结构化参数（KTransformer 不走 config YAML） */
export interface KtOptionsConfig {
  method: string
  attentionBackend: string
  cpuinfer: string
  cpuInferMode: 'auto' | 'manual'
  threadpoolCount: string
  threadPoolMode: 'auto' | 'manual'
  gpuExperts: string
  gpuPrefillTokenThreshold: string
  enableDynamicExpertUpdate: boolean
}

export const DEFAULT_KT_OPTIONS: KtOptionsConfig = {
  method: 'AMXINT4',
  attentionBackend: 'flashinfer',
  cpuinfer: '',
  cpuInferMode: 'auto',
  threadpoolCount: '',
  threadPoolMode: 'auto',
  gpuExperts: '8',
  gpuPrefillTokenThreshold: '2048',
  enableDynamicExpertUpdate: true,
}

/** 部署模板：整单可复用的部署配置（不含实例名 / 资源池 / 规格） */
export interface DeployTemplate {
  id: string
  name: string
  description: string
  source: 'official' | 'custom'
  creator: string
  updatedAt: string
  runtimeMode: '平台托管' | '原生部署'
  framework: string
  /** 推荐规格，仅作提示（如「单机 2 卡」） */
  recommendedSpec: string
  shmPercent: string
  deployMode?: '简易模式' | '分布式并行'
  parallel?: { tp: string; pp: string; dp: string; ep: boolean }
  configYaml?: string
  ktOptions?: KtOptionsConfig
  startupCommand?: string
  workerEnvs?: EnvItem[]
  headEnvs?: EnvItem[]
  nativeEnvs?: EnvItem[]
  elasticMode?: '常规模式' | 'Serverless 模式' | '指标模式'
  tags?: string[]
}

// ---------------------------------------------------------------- 受管清单

/** 由 CR 控制器注入 / 接管的环境变量：填了也会被覆盖，直接禁填并说明原因 */
export const PROTECTED_ENV_REASONS: Record<string, string> = {
  HF_HOME: '由平台固定为 /tmp/model，用于模型缓存目录',
  MY_POD_IP: '由 K8s Downward API 注入当前 Pod IP',
  MY_POD_NAME: '由 K8s Downward API 注入当前 Pod 名称',
  CPU_LIMITS: '由平台按算力规格注入 CPU 上限',
  CPU_REQUEST: '由平台按算力规格注入 CPU 请求值',
  MEMORY_LIMITS: '由平台按算力规格注入内存上限',
  MEMORY_REQUESTS: '由平台按算力规格注入内存请求值',
  NVIDIA_VISIBLE_DEVICES: '由平台按算力规格分配可见加速卡',
  RAY_enable_autoscaler_v2: '由 Ray 控制器接管弹性伸缩开关',
  TYPE: '由平台注入节点角色（head / worker）',
}

/** 由 CR 控制器接管的命令行参数：转换时剔除，避免与 resources / 平台字段打架 */
export const CR_MANAGED_ARGS: Record<string, string> = {
  model: '模型由「选择模型」决定，平台挂载后以位置参数注入',
  'model-path': '模型由「选择模型」决定，平台挂载后注入',
  'model_path': '模型由「选择模型」决定，平台挂载后注入',
  port: '端口由平台统一分配',
  host: '监听地址由平台统一指定',
  'tensor-parallel-size': '由算力规格的加速卡数量推导，改这里会被覆盖',
  'served-model-name': '由「实例模型名称」决定',
  config: '配置文件即本页 YAML，无需在命令中重复指定',
}

/** 需要强制按字符串写入 YAML 的参数（数值型但 schema 要求 string） */
export const FORCE_STR_ARGS = new Set(['revision', 'tokenizer-revision', 'quantization'])

/** 形如 OPENAI_API_KEY / HF_TOKEN 的敏感变量：仅提示，不拦截 */
export const SENSITIVE_ENV_RE = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|AUTH)/i

/** 合法的环境变量名 */
export const C_IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

// ---------------------------------------------------------------- 环境变量文本

const ENV_LINE_RE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/

function unquote(raw: string): string {
  const v = raw.trim()
  if (v.length >= 2) {
    const q = v[0]
    if ((q === '"' || q === "'") && v[v.length - 1] === q) {
      const inner = v.slice(1, -1)
      return q === '"' ? inner.replace(/\\n/g, '\n').replace(/\\"/g, '"') : inner
    }
  }
  // 去掉行尾注释：只处理 ` #` 形式，避免切坏 URL
  return v.replace(/\s+#.*$/, '')
}

/** 解析 .env / export 脚本文本 → 键值对 + 未识别的行 */
export function parseEnvText(text: string): { items: EnvItem[]; skipped: string[] } {
  const items: EnvItem[] = []
  const skipped: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('#')) continue
    const m = line.match(ENV_LINE_RE)
    if (!m) {
      skipped.push(line)
      continue
    }
    items.push({ key: m[1], value: unquote(m[2]) })
  }
  return { items, skipped }
}

/** 键值对 → .env 文本（批量编辑模式） */
export function formatEnvText(items: EnvItem[]): string {
  return items
    .filter((it) => it.key.trim())
    .map((it) => `${it.key.trim()}=${it.value}`)
    .join('\n')
}

/** 环境变量行的体检结果 */
export type EnvIssue = 'protected' | 'invalid' | 'emptyKey' | 'sensitive' | null

export function envIssueOf(row: EnvRow): EnvIssue {
  const key = row.key.trim()
  if (!key) return row.value.trim() ? 'emptyKey' : null
  if (PROTECTED_ENV_REASONS[key]) return 'protected'
  if (!C_IDENT_RE.test(key)) return 'invalid'
  if (SENSITIVE_ENV_RE.test(key)) return 'sensitive'
  return null
}

// ---------------------------------------------------------------- 命令行 → YAML

/** 拆分命令行为 token（支持引号、反斜杠续行） */
export function tokenizeCommand(cmd: string): string[] {
  const joined = cmd.replace(/\\\s*\r?\n/g, ' ')
  const tokens: string[] = []
  let cur = ''
  let quote: '"' | "'" | null = null
  let started = false
  for (const ch of joined) {
    if (quote) {
      if (ch === quote) quote = null
      else cur += ch
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      started = true
      continue
    }
    if (/\s/.test(ch)) {
      if (started) {
        tokens.push(cur)
        cur = ''
        started = false
      }
      continue
    }
    cur += ch
    started = true
  }
  if (started) tokens.push(cur)
  return tokens
}

/** YAML 标量：数字 / 布尔裸写，其余按需加引号 */
function yamlScalar(key: string, value: string): string {
  if (FORCE_STR_ARGS.has(key)) return `'${value.replace(/'/g, "''")}'`
  if (/^-?\d+(\.\d+)?$/.test(value)) return value
  if (value === 'true' || value === 'false' || value === 'null') return value
  if (/[:#{}[\],&*?|>'"%@`]/.test(value) || /^\s|\s$/.test(value)) {
    return `'${value.replace(/'/g, "''")}'`
  }
  return value
}

export interface CliParseResult {
  /** 转换出的 YAML 片段 */
  config: string
  /** 被剔除的参数及原因 */
  skipped: { arg: string; reason: string }[]
  /** 其它提示（如布尔开关、KTransformer 专用参数） */
  notes: string[]
}

/**
 * `vllm serve --xx xx --yy` → `xx: xx` 形式的 YAML 片段
 * 由 CR 接管的参数（模型 / 端口 / TP / served-model-name / config）会被剔除并给出原因。
 */
export function parseCliToConfig(cmd: string): CliParseResult {
  const tokens = tokenizeCommand(cmd)
  const lines: string[] = []
  const skipped: { arg: string; reason: string }[] = []
  const notes: string[] = []
  const seen = new Set<string>()

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token.startsWith('-')) {
      // 程序名与位置参数（含模型路径）
      if (token) skipped.push({ arg: token, reason: '程序名 / 位置参数，由平台注入' })
      continue
    }
    if (token === '--') continue

    let raw = token.replace(/^-+/, '')
    if (!raw) continue
    let value: string | null = null
    const eq = raw.indexOf('=')
    if (eq >= 0) {
      value = raw.slice(eq + 1)
      raw = raw.slice(0, eq)
    }

    const negative = raw.startsWith('no-')
    const key = (negative ? raw.slice(3) : raw).replace(/_/g, '-')
    const display = `--${raw}`

    const managedReason = CR_MANAGED_ARGS[key] ?? CR_MANAGED_ARGS[raw]
    if (managedReason) {
      // 吃掉紧随的值，避免它被当成位置参数重复报一次
      if (value === null && i + 1 < tokens.length && !tokens[i + 1].startsWith('-')) i++
      skipped.push({ arg: display, reason: managedReason })
      continue
    }

    if (value === null) {
      const next = tokens[i + 1]
      if (next !== undefined && !next.startsWith('-')) {
        value = next
        i++
      }
    }

    if (value === null) {
      if (negative) {
        lines.push(`${key}: false`)
      } else {
        lines.push(`${key}: true`)
        notes.push(`${display} 视为开关，已写成 ${key}: true`)
      }
      seen.add(key)
      continue
    }

    if (seen.has(key)) notes.push(`${display} 重复出现，以最后一次为准`)
    lines.push(`${key}: ${yamlScalar(key, value)}`)
    seen.add(key)
  }

  return { config: lines.join('\n'), skipped, notes }
}

/**
 * 统一脚本导入：自动把 `KEY=VALUE` 行拆成环境变量，其余行当命令。
 * 用户在本地调试时通常是「export 一堆变量 + 一行 vllm serve」，这里一次拆干净。
 */
export interface ScriptParseResult {
  command: string
  envs: EnvItem[]
  envSkipped: string[]
}

export function parseCombinedScript(text: string): ScriptParseResult {
  const envs: EnvItem[] = []
  const envSkipped: string[] = []
  const cmdLines: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('#')) continue
    const m = line.match(ENV_LINE_RE)
    if (m) {
      envs.push({ key: m[1], value: unquote(m[2]) })
      continue
    }
    cmdLines.push(line)
  }
  void envSkipped
  return { command: cmdLines.join('\n'), envs, envSkipped }
}

// ---------------------------------------------------------------- YAML 合并与校验

/** 按 key 覆盖合并两段扁平 YAML（后者覆盖前者） */
export function mergeYaml(base: string, patch: string): string {
  const order: string[] = []
  const map = new Map<string, string>()
  for (const src of [base, patch]) {
    for (const raw of src.split(/\r?\n/)) {
      const line = raw.trim()
      if (!line || line.startsWith('#')) continue
      const idx = line.indexOf(':')
      if (idx <= 0) continue
      const key = line.slice(0, idx).trim()
      const value = line.slice(idx + 1).trim()
      if (!map.has(key)) order.push(key)
      map.set(key, value)
    }
  }
  return order.map((k) => `${k}: ${map.get(k)}`).join('\n')
}

export interface YamlIssue {
  level: 'error' | 'warn' | 'info'
  message: string
}

/**
 * 配置文件的轻量体检：只做「能不能被 YAML 正常解析 + 是否符合本平台约定」的判断，
 * 不追求完整的 YAML 语法校验。
 */
export function validateConfigYaml(text: string): YamlIssue[] {
  const issues: YamlIssue[] = []
  const keys = new Map<string, number>()
  const lines = text.split(/\r?\n/)

  lines.forEach((raw, idx) => {
    const line = raw.trim()
    if (!line || line.startsWith('#')) return
    const no = idx + 1

    if (line.startsWith('-')) {
      issues.push({
        level: 'error',
        message: `第 ${no} 行以 - 开头，看起来是命令行参数而不是 YAML 键值；请用「从命令 / 脚本导入」转换`,
      })
      return
    }
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(line)) {
      issues.push({
        level: 'error',
        message: `第 ${no} 行是环境变量写法（KEY=VALUE），请移到下方「环境变量」中`,
      })
      return
    }
    const idx2 = line.indexOf(':')
    if (idx2 <= 0) {
      issues.push({ level: 'error', message: `第 ${no} 行不是合法的「键: 值」写法` })
      return
    }
    const key = line.slice(0, idx2).trim()
    if (!/^[A-Za-z0-9_.-]+$/.test(key)) {
      issues.push({ level: 'error', message: `第 ${no} 行的键「${key}」含非法字符` })
      return
    }
    if (key.includes('_')) {
      issues.push({
        level: 'warn',
        message: `第 ${no} 行的键「${key}」含下划线，vLLM / SGLang 配置项一般用连字符（如 ${key.replace(/_/g, '-')}）`,
      })
    }
    if (keys.has(key)) {
      issues.push({ level: 'error', message: `键「${key}」在第 ${keys.get(key)} 行与第 ${no} 行重复` })
    } else {
      keys.set(key, no)
    }
    if (CR_MANAGED_ARGS[key]) {
      issues.push({
        level: 'info',
        message: `「${key}」由平台注入（${CR_MANAGED_ARGS[key]}），填写后将覆盖平台默认值`,
      })
    }
  })

  return issues
}

/** 校验通过（无 error） */
export const yamlHasError = (issues: YamlIssue[]) => issues.some((it) => it.level === 'error')

/** 环境变量整体校验：返回阻止提交的键 */
export function blockedEnvKeys(rows: EnvRow[]): string[] {
  return rows
    .filter((r) => {
      const issue = envIssueOf(r)
      return issue === 'protected' || issue === 'invalid' || issue === 'emptyKey'
    })
    .map((r) => r.key.trim() || '(空键)')
}

/** 行数据 → 落库键值对（去掉空行） */
export const toEnvItems = (rows: EnvRow[]): EnvItem[] =>
  rows.filter((r) => r.key.trim()).map((r) => ({ key: r.key.trim(), value: r.value }))

/** 落库键值对 → 行数据 */
export const toEnvRows = (items?: EnvItem[]): EnvRow[] =>
  (items ?? []).map((r, i) => ({ id: i + 1, key: r.key, value: r.value }))

// ---------------------------------------------------------------- 框架常用参数

/**
 * 平台托管下 `vllmOption.config` / SGLang 配置是一段 YAML 键值，
 * 直接给空白编辑器用户根本不知道该填什么。这里给每个框架一份「常用参数目录」：
 * 参数名走可搜索下拉（也允许自己敲），值按类型给对应的输入控件。
 *
 * 为什么不列全：vLLM / SGLang 的可用参数随镜像版本剧烈变化（vLLM 180+ 项），
 * 写死的全量清单换个镜像版本就成了误导，所以只固化高频调优项，其余用自定义参数补。
 */
export type FrameworkParamType = 'number' | 'boolean' | 'enum' | 'string' | 'json'

export interface FrameworkParamOption {
  key: string
  /** 分组名，下拉里做小节标题 */
  group: string
  desc: string
  type: FrameworkParamType
  /** type === 'enum' 时的候选值 */
  options?: string[]
  /** 占位里展示的推荐值，不自动填充 */
  defaultValue?: string
  placeholder?: string
}

/** 表单里的一行推理参数 */
export interface ConfigParamRow {
  id: number
  key: string
  value: string
}

export const VLLM_COMMON_PARAMS: FrameworkParamOption[] = [
  // 上下文与显存
  { key: 'max-model-len', group: '上下文与显存', desc: '模型上下文长度，超过训练长度的部分会被截断', type: 'number', defaultValue: '16384' },
  { key: 'gpu-memory-utilization', group: '上下文与显存', desc: '单卡显存占用比例（0~1），调大可换更长上下文', type: 'number', defaultValue: '0.9' },
  { key: 'kv-cache-dtype', group: '上下文与显存', desc: 'KV Cache 精度，fp8 可显著降低显存占用', type: 'enum', options: ['auto', 'fp8', 'fp8_e5m2', 'fp8_e4m3'], defaultValue: 'auto' },
  { key: 'max-num-seqs', group: '上下文与显存', desc: '单批次最大并发序列数，影响吞吐与显存', type: 'number', defaultValue: '256' },
  { key: 'max-num-batched-tokens', group: '上下文与显存', desc: '单批次最大 token 数，越大吞吐越高但首 token 延迟上升', type: 'number', defaultValue: '8192' },
  { key: 'swap-space', group: '上下文与显存', desc: '每卡可换出的 CPU 内存（GiB）', type: 'number', defaultValue: '4' },
  { key: 'block-size', group: '上下文与显存', desc: 'KV Cache 分块大小，需与注意力后端匹配', type: 'enum', options: ['16', '32', '64'], defaultValue: '16' },

  // 精度与推理优化
  { key: 'dtype', group: '精度与推理优化', desc: '模型计算精度，auto 会读取模型配置', type: 'enum', options: ['auto', 'half', 'bfloat16', 'float16', 'float32'], defaultValue: 'auto' },
  { key: 'quantization', group: '精度与推理优化', desc: '量化方式；镜像内未装对应 kernel 时会启动失败', type: 'enum', options: ['awq', 'gptq', 'fp8', 'squeezellm', 'bitsandbytes'], placeholder: '如 awq' },
  { key: 'enable-prefix-caching', group: '精度与推理优化', desc: '开启前缀缓存，多轮对话 / 固定 system prompt 收益明显', type: 'boolean', defaultValue: 'true' },
  { key: 'enable-chunked-prefill', group: '精度与推理优化', desc: '分块预填充，长 prompt 下降低首 token 延迟', type: 'boolean', defaultValue: 'true' },
  { key: 'enforce-eager', group: '精度与推理优化', desc: '关闭 CUDA Graph，省显存但吞吐下降；排障时可临时开启', type: 'boolean', defaultValue: 'false' },
  { key: 'disable-custom-all-reduce', group: '精度与推理优化', desc: '禁用自定义 AllReduce，多卡通信异常时的兜底开关', type: 'boolean', defaultValue: 'false' },
  { key: 'disable-log-requests', group: '精度与推理优化', desc: '关闭逐请求日志，高并发下可减少日志开销', type: 'boolean', defaultValue: 'false' },

  // Tool Call 与推理输出
  { key: 'enable-auto-tool-choice', group: 'Tool Call 与推理输出', desc: '开启自动工具调用，需同时指定 tool-call-parser', type: 'boolean', defaultValue: 'false' },
  { key: 'tool-call-parser', group: 'Tool Call 与推理输出', desc: '工具调用解析器，需与模型输出格式匹配', type: 'enum', options: ['hermes', 'llama3_json', 'mistral', 'internlm', 'pythonic'], placeholder: '如 hermes' },
  { key: 'reasoning-parser', group: 'Tool Call 与推理输出', desc: '思维链解析器，把推理内容与正式回答分开返回', type: 'enum', options: ['deepseek_r1', 'deepseek_v3', 'granite', 'qwen3'], placeholder: '如 deepseek_r1' },
  { key: 'chat-template', group: 'Tool Call 与推理输出', desc: '自定义对话模板文件路径，模型自带模板不适用时使用', type: 'string', placeholder: '如 /opt/templates/qwen.jinja' },

  // 模型加载与兼容
  { key: 'trust-remote-code', group: '模型加载与兼容', desc: '允许执行模型仓库里的自定义代码，非官方结构模型通常需要', type: 'boolean', defaultValue: 'true' },
  { key: 'rope-scaling', group: '模型加载与兼容', desc: '位置编码外推配置，JSON 对象写法', type: 'json', placeholder: '{"rope_type":"dynamic","factor":2.0}' },
  { key: 'hf-overrides', group: '模型加载与兼容', desc: '覆盖 HuggingFace 模型配置项，JSON 对象写法', type: 'json', placeholder: '{"max_position_embeddings":32768}' },
  { key: 'limit-mm-per-prompt', group: '模型加载与兼容', desc: '单请求多模态输入数量上限，JSON 对象写法', type: 'json', placeholder: '{"image":4,"video":1}' },
  { key: 'enable-lora', group: '模型加载与兼容', desc: '开启 LoRA 适配器加载', type: 'boolean', defaultValue: 'false' },
  { key: 'max-lora-rank', group: '模型加载与兼容', desc: 'LoRA 最大秩，需不小于实际适配器秩', type: 'number', defaultValue: '64' },
]

export const SGLANG_COMMON_PARAMS: FrameworkParamOption[] = [
  // 上下文与显存
  { key: 'context-length', group: '上下文与显存', desc: '模型上下文长度上限', type: 'number', defaultValue: '32768' },
  { key: 'mem-fraction-static', group: '上下文与显存', desc: '静态分配显存占比（0~1），剩余留给 KV Cache', type: 'number', defaultValue: '0.85' },
  { key: 'max-running-requests', group: '上下文与显存', desc: '同时处理的最大请求数', type: 'number', defaultValue: '256' },
  { key: 'chunked-prefill-size', group: '上下文与显存', desc: '分块预填充的块大小，-1 表示关闭', type: 'number', defaultValue: '8192' },

  // 精度与推理优化
  { key: 'dtype', group: '精度与推理优化', desc: '模型计算精度', type: 'enum', options: ['auto', 'half', 'bfloat16', 'float16'], defaultValue: 'auto' },
  { key: 'quantization', group: '精度与推理优化', desc: '量化方式，需镜像内具备对应 kernel', type: 'enum', options: ['fp8', 'awq', 'gptq', 'w8a8_int8'], placeholder: '如 fp8' },
  { key: 'enable-torch-compile', group: '精度与推理优化', desc: '开启 torch.compile，首启变慢但稳态吞吐提升', type: 'boolean', defaultValue: 'false' },
  { key: 'disable-radix-cache', group: '精度与推理优化', desc: '关闭 Radix 前缀缓存', type: 'boolean', defaultValue: 'false' },

  // 调度与并行
  { key: 'schedule-policy', group: '调度与并行', desc: '批调度策略：lpm 优先长前缀复用，dfsdp 追求负载均衡', type: 'enum', options: ['lpm', 'dfsdp', 'random'], defaultValue: 'lpm' },
  { key: 'schedule-conservativeness', group: '调度与并行', desc: '调度保守度，越大越保守、越不易 OOM', type: 'number', defaultValue: '1.0' },
  { key: 'enable-mixed-chunk', group: '调度与并行', desc: '预填充与解码混合批处理，提升利用率', type: 'boolean', defaultValue: 'false' },
  { key: 'attention-backend', group: '调度与并行', desc: '注意力后端，flashinfer 通常最优', type: 'enum', options: ['flashinfer', 'triton', 'torch_native'], defaultValue: 'flashinfer' },

  // 模型加载与兼容
  { key: 'trust-remote-code', group: '模型加载与兼容', desc: '允许执行模型仓库里的自定义代码', type: 'boolean', defaultValue: 'true' },
  { key: 'json-model-override-args', group: '模型加载与兼容', desc: '覆盖模型配置项，JSON 对象写法', type: 'json', placeholder: '{"rope_scaling":{"factor":2.0}}' },
]

/** 取当前框架的常用参数目录（KTransformer 走 ktOptions，不在此列） */
export function getFrameworkParams(framework: string): FrameworkParamOption[] {
  return framework === 'SGLang' ? SGLANG_COMMON_PARAMS : VLLM_COMMON_PARAMS
}

/** 参数名合法字符 */
const PARAM_KEY_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/

/** YAML 标量回读：去掉最外层引号 */
function stripQuotes(raw: string): string {
  const v = raw.trim()
  if (v.length >= 2) {
    const q = v[0]
    if ((q === "'" || q === '"') && v[v.length - 1] === q) return v.slice(1, -1)
  }
  return v
}

/** 已有 YAML（模板回显 / 编辑回显）→ 参数行 */
export function yamlToParamRows(yaml?: string): ConfigParamRow[] {
  const rows: ConfigParamRow[] = []
  for (const raw of (yaml ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    rows.push({ id: Date.now() + rows.length, key: line.slice(0, idx).trim(), value: stripQuotes(line.slice(idx + 1)) })
  }
  return rows
}

/** 参数行 → YAML 字符串（保持行序，空参数名跳过） */
export function paramRowsToYaml(rows: ConfigParamRow[]): string {
  return rows
    .filter((r) => r.key.trim())
    .map((r) => `${r.key.trim()}: ${yamlScalar(r.key.trim(), r.value.trim())}`)
    .join('\n')
}

export type ParamRowIssue = 'managed' | 'invalid' | 'duplicate' | 'emptyKey' | 'underscore' | null

/** 参数行体检：受管参数直接拦截（会被 CR 覆盖，填了没意义） */
export function paramRowIssueOf(row: ConfigParamRow, allRows: ConfigParamRow[]): ParamRowIssue {
  const key = row.key.trim()
  if (!key) return row.value.trim() ? 'emptyKey' : null
  if (CR_MANAGED_ARGS[key]) return 'managed'
  if (!PARAM_KEY_RE.test(key)) return 'invalid'
  if (allRows.filter((r) => r.key.trim() === key).length > 1) return 'duplicate'
  if (key.includes('_')) return 'underscore'
  return null
}

/** 阻止提交的参数名（受管 / 非法 / 重复 / 空参数名） */
export function blockedParamKeys(rows: ConfigParamRow[]): string[] {
  return rows
    .filter((r) => {
      const issue = paramRowIssueOf(r, rows)
      return issue === 'managed' || issue === 'invalid' || issue === 'duplicate' || issue === 'emptyKey'
    })
    .map((r) => r.key.trim() || '(空参数名)')
}

// ---------------------------------------------------------------- 官方模板

export const OFFICIAL_TEMPLATES: DeployTemplate[] = [
  {
    id: 'tpl-vllm-prod',
    name: 'vLLM 生产标准配置',
    description: '单机多卡 TP 并行 + 常规副本，适合 7B ~ 72B 稠密模型在线推理，已开启前缀缓存与分块预填充。',
    source: 'official',
    creator: '平台管理员',
    updatedAt: '2026-12-18 10:20',
    runtimeMode: '平台托管',
    framework: 'vLLM',
    recommendedSpec: '单机 2 卡（H100 建议）',
    shmPercent: '25',
    deployMode: '分布式并行',
    parallel: { tp: '2', pp: '1', dp: '1', ep: false },
    configYaml: [
      'max-model-len: 16384',
      'gpu-memory-utilization: 0.9',
      'enable-prefix-caching: true',
      'enable-chunked-prefill: true',
      'swap-space: 8',
    ].join('\n'),
    workerEnvs: [
      { key: 'VLLM_USE_V1', value: '1' },
      { key: 'NCCL_DEBUG', value: 'WARN' },
    ],
    headEnvs: [],
    elasticMode: '常规模式',
    tags: ['生产', 'TP 并行'],
  },
  {
    id: 'tpl-sglang-dist',
    name: 'SGLang 多机分布式',
    description: '跨机 TP + DP，配合组调度保证 head / worker 同时调度；适合 MoE 大模型高并发场景。',
    source: 'official',
    creator: '平台管理员',
    updatedAt: '2026-12-16 15:02',
    runtimeMode: '平台托管',
    framework: 'SGLang',
    recommendedSpec: '单机 8 卡 × 多副本',
    shmPercent: '50',
    deployMode: '分布式并行',
    parallel: { tp: '8', pp: '1', dp: '2', ep: true },
    configYaml: [
      'context-length: 32768',
      'mem-fraction-static: 0.85',
      'enable-torch-compile: true',
      'schedule-policy: lpm',
    ].join('\n'),
    workerEnvs: [
      { key: 'SGLANG_ENABLE_TORCH_COMPILE', value: '1' },
      { key: 'NCCL_IB_HCA', value: 'mlx5_0' },
    ],
    headEnvs: [],
    elasticMode: 'Serverless 模式',
    tags: ['多机', 'MoE'],
  },
  {
    id: 'tpl-kt-hybrid',
    name: 'KTransformer CPU Offload',
    description: '大模型 CPU / GPU 混合推理，结构化参数走 ktOptions，仅支持常规模式固定副本。',
    source: 'official',
    creator: '平台管理员',
    updatedAt: '2026-12-12 09:41',
    runtimeMode: '平台托管',
    framework: 'KTransformer',
    recommendedSpec: '单机 1 卡 + 大内存（≥ 200Gi）',
    shmPercent: '30',
    deployMode: '简易模式',
    ktOptions: {
      method: 'AMXINT4',
      attentionBackend: 'flashinfer',
      cpuinfer: '/opt/kt-models/cpuinfer.so',
      cpuInferMode: 'manual',
      threadpoolCount: '32',
      threadPoolMode: 'manual',
      gpuExperts: '8',
      gpuPrefillTokenThreshold: '2048',
      enableDynamicExpertUpdate: true,
    },
    workerEnvs: [{ key: 'OMP_NUM_THREADS', value: '32' }],
    headEnvs: [],
    elasticMode: '常规模式',
    tags: ['CPU Offload'],
  },
  {
    id: 'tpl-vllm-native',
    name: 'vLLM 原生命令（Deployment）',
    description: '不经 Ray，直接把原生启动命令写进 Deployment 容器；单机单副本，适合客户已有启动参数的迁移。',
    source: 'official',
    creator: '平台管理员',
    updatedAt: '2026-12-20 11:05',
    runtimeMode: '原生部署',
    framework: 'vLLM',
    recommendedSpec: '单机 1 ~ 2 卡（TP 不超过卡数）',
    shmPercent: '25',
    startupCommand: [
      'vllm serve $MODEL_PATH \\',
      '  --served-model-name $SERVED_MODEL_NAME \\',
      '  --max-model-len 16384 \\',
      '  --gpu-memory-utilization 0.9 \\',
      '  --trust-remote-code',
    ].join('\n'),
    nativeEnvs: [
      { key: 'VLLM_ATTENTION_BACKEND', value: 'FLASHINFER' },
      { key: 'NCCL_DEBUG', value: 'WARN' },
    ],
    elasticMode: '常规模式',
    tags: ['原生', 'Deployment'],
  },
]
