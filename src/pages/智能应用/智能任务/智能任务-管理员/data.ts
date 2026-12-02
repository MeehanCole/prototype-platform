/** 智能任务原型 Mock 数据 */
export type TaskStatus = 'running' | 'pending' | 'completed' | 'failed'
export type TaskType = 'alert' | 'scheduled'

export interface TaskReport {
  /** 报告概览键值对（如：问题定性、风险等级、影响范围、数据窗口） */
  meta: { label: string; value: string }[]
  /** 根因 / 综合研判正文 */
  conclusion: string
  /** 关键数据 / 排查发现表（对齐平台浅蓝标题条表格风格） */
  tableTitle: string
  tableColumns: string[]
  tableRows: string[][]
  /** 处置建议（按优先级排序） */
  recommendations: { priority: 'P0' | 'P1' | 'P2'; title: string; detail: string }[]
}

export interface TaskRecord {
  id: string
  type: TaskType
  status: TaskStatus
  /** 归属范围: platform 仅管理员可见(节点/系统组件), project 按所属项目 RBAC 对普通用户可见 */
  scope?: 'platform' | 'project'
  title: string
  trigger: string
  target: string
  /** 触发来源：告警诊断取告警策略 / 告警名称，定时任务取任务场景 */
  source: string
  summaryTag: string
  summaryShort: string
  triggerTime: string
  duration: string
  detail: {
    summaryTitle: string
    summaryText: string
    kbRefs: string[]
    report?: TaskReport
    rawAlert?: { severity: string; strategy: string; firedTime: string; message: string }
    actionCard?: {
      actionName: string
      actionTitle: string
      subStatus: 'pending' | 'executing' | 'executed' | 'rejected'
      paramKey: string
      oldValue: string
      newValue: string
      riskNote: string
      operator?: string
      rejectReason?: string
    }
    kpi?: { label: string; value: string }[]
    evidence?: { logTitle: string; logText: string; chart?: boolean }
    risks?: { level: string; target: string; issue: string; suggestion: string }[]
    traces: { id: string; step: string; tool: string; duration: string; status: TaskStatus | 'success'; raw: string }[]
    audits: { time: string; actor: string; action: string; detail: string }[]
  }
}

export const TASKS: TaskRecord[] = [
  {
    id: 'TASK-20261129-01', type: 'alert', status: 'pending',
    title: 'Pod 频繁 OOMKilled 自动诊断与扩容建议', trigger: '告警策略自动触发', target: 'magic-pd2 / modelmagic-service-data', source: 'Pod CrashLoopBackOff',
    summaryTag: '[待确认扩容]', summaryShort: '容器 OOMKilled (Exit Code 137)，建议内存 Limit 4Gi → 6Gi',
    triggerTime: '2026-11-29 16:53:05', duration: '14秒',
    detail: {
      summaryTitle: 'AI 根因诊断结论',
      summaryText: '工作集内存持续攀升至 4Gi 上限，触发内核 OOM Killer，建议通过白名单动作将内存 Limit 调整至 6Gi。',
      kbRefs: ['运维知识库 / Pod OOM 排查 Runbook', '故障案例库 / modelmagic 批处理内存调优'],
      report: {
        meta: [
          { label: '问题定性', value: '容器内存超限触发 OOMKilled (Exit Code 137)' },
          { label: '风险等级', value: '高危 (Critical)' },
          { label: '影响对象', value: 'magic-pd2 / modelmagic-service-data (3 副本)' },
          { label: '置信度', value: '96%（基于事件、容器日志与 30m 内存曲线交叉验证）' },
        ],
        conclusion: '近 30 分钟内工作集内存（RSS）由 2.45 GiB 线性攀升至 3.92 GiB（达 4 GiB Limit 的 98%），批处理特征加载阶段触发内核 OOM Killer，10 分钟内连续重启 5 次。已通过白名单原子动作将 Deployment limits.memory 从 4Gi 扩容至 6Gi，滚动重建后容器水位稳定在 3.85 GiB（占比 64%），未再发生重启。',
        tableTitle: '关键诊断指标与证据核验',
        tableColumns: ['检查维度', '实测数值', '基线 / 阈值', '研判说明'],
        tableRows: [
          ['容器退出码', 'Exit Code 137 (OOMKilled)', '0 (正常)', '内核 cgroup memory.oom_control 主动终止进程'],
          ['退出前 RSS 峰值', '3.92 GiB (98.0%)', 'Limit 4.00 GiB', '批处理请求并发翻倍，缓存未设上限导致触顶'],
          ['10 分钟重启次数', '5 次 (CrashLoopBackOff)', '≤ 1 次', '触发回退重启，造成下游数据同步延迟约 4 分钟'],
          ['扩容后稳态水位', '3.85 GiB (64.2%)', '新 Limit 6.00 GiB', '滚动重建耗时 18s，Pod Ready 且无新增 OOM 事件'],
        ],
        recommendations: [
          { priority: 'P0', title: '核验扩容后业务高峰期内存水位', detail: '持续观察未来 24 小时晚高峰内存峰值，确认 6Gi 规格留有 ≥ 25% 安全余量。' },
          { priority: 'P1', title: '为批处理任务增加单批次内存上限配置', detail: '在 modelmagic-service-data 中限制单批并发切片数，避免上游突发流量再次击穿 Limit。' },
          { priority: 'P2', title: '补充内存 85% 预警规则与自动 HPA 联动', detail: '在 OOM 发生前提前 10 分钟触发预警或水平扩容，降低单实例内存压力。' },
        ],
      },
      rawAlert: { severity: 'Critical', strategy: 'Pod CrashLoopBackOff', firedTime: '2026-11-29 16:52:30', message: 'Pod restart count reached 5 in 10 minutes.' },
      actionCard: { actionName: 'patch_pod_resources', actionTitle: '调整 Deployment 内存 Limit', subStatus: 'pending', paramKey: 'limits.memory', oldValue: '4Gi', newValue: '6Gi', riskNote: '触发滚动重建，预计中断 20s。' },
      evidence: { logTitle: '容器退出前日志', logText: 'WARN  RSS memory reached 3.92GiB (98% of 4GiB)\nERROR Container terminated with Reason: OOMKilled, Exit Code 137', chart: true },
      traces: [
        { id: 't1', step: '获取 Pod 异常事件', tool: 'k8s_get_events', duration: '0.8s', status: 'completed', raw: '{"reason":"OOMKilling","restart_count":5}' },
        { id: 't2', step: '拉取容器退出前日志', tool: 'k8s_get_logs', duration: '1.6s', status: 'completed', raw: 'ERROR Container OOMKilled Exit Code 137' },
        { id: 't3', step: '生成白名单动作审批单', tool: 'propose_whitelist_action', duration: '1.8s', status: 'completed', raw: '{"action":"patch_pod_resources","old":"4Gi","proposed":"6Gi"}' },
      ],
      audits: [
        { time: '16:53:05', actor: '系统', action: '创建任务', detail: '命中自动诊断规则，创建任务' },
        { time: '16:53:19', actor: 'AI Agent', action: '生成审批单', detail: '提议 patch_pod_resources，挂起等待审批' },
      ],
    },
  },
  {
    id: 'TASK-20261129-02', type: 'scheduled', status: 'completed', scope: 'platform',
    title: '算力集群每日巡检与 GPU 容量分析报告', trigger: '定时触发 (每天 08:00)', target: 'prod-gpu-cluster-01 (全部节点)', source: '全平台 GPU 闲置算力与回收分析',
    summaryTag: '[发现3项风险]', summaryShort: '扫描 12 节点 48 项指标，发现 1 项高危与 2 项中危风险',
    triggerTime: '2026-11-29 08:00:00', duration: '2分42秒',
    detail: {
      summaryTitle: 'AI 巡检与容量分析摘要',
      summaryText: '本次扫描 12 个计算节点、48 项健康指标，发现显存碎片、闲置占卡与证书临期三类风险。',
      kbRefs: ['运维知识库 / GPU 集群每日巡检基线'],
      report: {
        meta: [
          { label: '巡检范围', value: 'prod-gpu-cluster-01（12 节点 / 96 卡 A100）' },
          { label: '健康评估', value: '需关注（发现 1 项高危、2 项中危风险）' },
          { label: '算力利用率', value: '平均 71.4%（显存占用 78.6% / 闲置 2 卡）' },
          { label: '统计窗口', value: '近 24 小时（对比近 7 日均值）' },
        ],
        conclusion: '本次共完成 12 个计算节点、48 项核心指标巡检。集群整体算力负载处于健康区间（71.4%），但核心推理实例 vllm-qwen-72b 出现较严重的 KV-Cache 显存碎片化（28.4%），存在高峰期 OOM 风险；另有实验环境 jupyter-exp-04 连续 7 天算力利用率低于 3% 长期占卡，以及入口通配符证书将在 14 天后过期，需按优先级安排处置。',
        tableTitle: '重点风险对象与巡检明细',
        tableColumns: ['风险等级', '目标对象', '异常指标 / 现象', '建议处置动作'],
        tableRows: [
          ['高危', 'vllm-qwen-72b (ai-serving)', 'KV-Cache 显存碎片率 28.4%（阈值 ≤ 15%）', '建议今日 02:00 低峰期滚动重启推理实例释放显存'],
          ['中危', 'jupyter-exp-04 (algo-lab)', '连续 7 日 GPU 利用率 < 3%，闲置占用 2 卡 A100', '通知责任人确认，逾期 48h 未响应则自动释放算力'],
          ['中危', 'ingress-tls (kube-system)', '通配符 TLS 证书剩余有效期 14 天', '核查 cert-manager 自动续签任务状态并提前续签'],
        ],
        recommendations: [
          { priority: 'P0', title: '低峰期平滑重启 vllm-qwen-72b 释放显存碎片', detail: '预计可回收约 18.2 GiB 碎片显存，恢复高峰期并发吞吐余量，避免触发推理 OOM。' },
          { priority: 'P1', title: '回收长期闲置实验算力卡（2 × A100）', detail: '已定位归属租户 algo-lab，释放后可将集群可用空闲卡数由 6 卡提升至 8 卡。' },
          { priority: 'P2', title: '确认通配符证书自动续签链路', detail: '避免 14 天后网关 HTTPS 握手失败影响所有外部模型调用方。' },
        ],
      },
      kpi: [{ label: '检查项总数', value: '48' }, { label: '高危风险数', value: '1' }, { label: '优化建议数', value: '3' }, { label: '覆盖节点数', value: '12' }],
      risks: [
        { level: '高危', target: 'vllm-qwen-72b', issue: 'KV-Cache 显存碎片率 28.4%', suggestion: '低峰期平滑重启' },
        { level: '中危', target: 'jupyter-exp-04', issue: 'GPU 长期闲置占用 2 卡 A100', suggestion: '通知或回收' },
        { level: '中危', target: 'ingress-tls', issue: '通配符证书 14 天后过期', suggestion: '检查自动续签' },
      ],
      traces: [
        { id: 't1', step: '采集节点健康度', tool: 'k8s_cluster_health_check', duration: '8.4s', status: 'completed', raw: '{"nodes_ready":"12/12","checks_total":48}' },
        { id: 't2', step: '采集 GPU 指标', tool: 'dcgm_query_gpu_metrics', duration: '14秒', status: 'completed', raw: '{"total_gpus":96,"idle_gpus_7d":2}' },
        { id: 't3', step: '生成结构化报告', tool: 'llm_summarize_report', duration: '19.9s', status: 'completed', raw: '{"risks":3,"suggestions":3}' },
      ],
      audits: [
        { time: '08:00:00', actor: '系统', action: '定时触发', detail: 'Cron 触发巡检工作流' },
        { time: '08:00:42', actor: 'AI Agent', action: '完成报告', detail: '输出 3 项风险与 3 条建议' },
      ],
    },
  },
  {
    id: 'TASK-20261129-03', type: 'alert', status: 'completed',
    title: 'Gateway API P99 延迟飙升自动诊断', trigger: '告警策略自动触发', target: 'test / gateway', source: 'API P99 延迟告警',
    summaryTag: '[仅诊断]', summaryShort: '上游推理服务排队导致延迟上升，网关自身正常',
    triggerTime: '2026-11-29 14:15:10', duration: '12秒',
    detail: {
      summaryTitle: 'AI 根因诊断结论',
      summaryText: '定位为上游推理服务排队导致响应耗时上升，网关 CPU 与连接池水位均正常。',
      kbRefs: ['运维知识库 / 网关上游超时排查清单'],
      report: {
        meta: [
          { label: '问题定性', value: '上游推理队列拥塞引发 P99 延迟飙升（非网关故障）' },
          { label: '风险等级', value: '中危 (Warning)' },
          { label: '受影响路由', value: 'POST /v1/chat/completions（upstream: vllm-router）' },
          { label: '统计窗口', value: '2026-11-29 14:05 – 14:15（10 分钟）' },
        ],
        conclusion: '通过对 Higress 网关慢请求日志与上游指标的分段耗时拆解，642ms 的端到端 P99 延迟中，网关自身转发仅占 4ms（CPU 21%、连接池水位 34%），其余 638ms 全部消耗在上游 vllm-router 排队等待阶段。同期检测到推理服务并发请求突增 1.8 倍，属于典型的上游算力排队传导至网关超时。',
        tableTitle: '全链路分段耗时与水位核查',
        tableColumns: ['链路节点', '实测耗时 / 水位', '健康基线', '结论'],
        tableRows: [
          ['Higress 网关接入层', '4 ms（CPU 21% / 连接池 34%）', '< 20 ms', '网关自身运行健康，无限流与连接打满'],
          ['上游转发 (vllm-router)', '638 ms（P99 排队 412 ms）', '< 200 ms', '主要瓶颈点：单副本并发队列积压'],
          ['后端推理执行 (TTFT)', '226 ms', '< 250 ms', '模型首字生成耗时基本正常，未见显存抖动'],
          ['告警触发阈值', 'P99 = 642 ms', '> 500 ms', '由上游排队传导触发，建议在上游侧扩容'],
        ],
        recommendations: [
          { priority: 'P0', title: '评估为 vllm-router 下游推理副本临时扩容 +1 副本', detail: '将单副本并发排队时长压回 150ms 以内，预计 P99 可恢复至 380ms 左右。' },
          { priority: 'P1', title: '为高并发业务方开启路由级限流与流式超时保护', detail: '防止单租户突发长上下文请求占满队列，拖累同路由其他租户的 P99。' },
        ],
      },
      rawAlert: { severity: 'Warning', strategy: 'API P99 Latency > 500ms', firedTime: '2026-11-29 14:15:02', message: 'p99 latency 642ms on /v1/chat/completions' },
      evidence: { logTitle: 'Higress 网关慢请求日志', logText: 'WARN upstream_response_time=638ms upstream=vllm-router' },
      traces: [{ id: 't1', step: '查询网关慢请求日志', tool: 'loki_query_logs', duration: '1.9s', status: 'completed', raw: 'route=/v1/chat/completions request_time=642ms' }],
      audits: [{ time: '14:15:10', actor: '系统', action: '创建任务', detail: '命中告警策略' }],
    },
  },
  {
    id: 'TASK-20261129-04', type: 'alert', status: 'running', scope: 'platform',
    title: '节点磁盘使用率超 85% 排查', trigger: '告警策略自动触发', target: 'monitoring-system / node-10.10.60.62', source: 'Node Disk Usage',
    summaryTag: '[步骤 3/4]', summaryShort: '正在扫描悬空镜像与大日志文件',
    triggerTime: '2026-11-29 16:58:12', duration: '16秒',
    detail: {
      summaryTitle: 'AI 实时排查进展',
      summaryText: '已完成节点磁盘挂载点检查，当前正在扫描 /var/lib/docker/overlay2 悬空镜像与大日志文件。',
      kbRefs: ['运维知识库 / 节点磁盘高水位清理规范'],
      rawAlert: { severity: 'Critical', strategy: 'Node Disk Usage > 85%', firedTime: '2026-11-29 16:58:05', message: 'Node disk usage 87.2% on /var/lib/docker' },
      evidence: { logTitle: '磁盘分区扫描输出', logText: '/dev/vdb1 200G Used 174G (87%) Mounted on /var/lib/docker' },
      traces: [{ id: 't1', step: '扫描悬空镜像', tool: 'crictl_unused_images_scan', duration: '执行中', status: 'running', raw: '正在比对本地镜像层引用关系...' }],
      audits: [{ time: '16:58:12', actor: '系统', action: '创建任务', detail: '启动自动排查' }],
    },
  },
  {
    id: 'TASK-20261128-09', type: 'scheduled', status: 'failed', scope: 'platform',
    title: '核心组件证书与配额周度巡检', trigger: '定时触发 (每周一 09:00)', target: 'prod-gpu-cluster-01 (核心组件)', source: '平台巡检 AI 风险研判',
    summaryTag: '[执行失败]', summaryShort: 'Prometheus 查询超时，巡检工作流中断',
    triggerTime: '2026-11-28 09:00:00', duration: '1小时12分31秒',
    detail: {
      summaryTitle: '任务失败原因摘要',
      summaryText: '调用 Prometheus API 连续 3 次 30s 超时，建议检查监控服务连通性后重新运行。',
      kbRefs: ['运维知识库 / Prometheus 查询超时排查'],
      report: {
        meta: [
          { label: '执行结论', value: '执行中断（指标采集超时）' },
          { label: '异常阶段', value: '步骤 1 · 采集配额指标 (prom_query_quota)' },
          { label: '错误代码', value: 'context deadline exceeded (30s timeout)' },
          { label: '完成进度', value: '已检查 12 / 36 项，第 13 项触发连续 3 次超时' },
        ],
        conclusion: '巡检工作流在执行「核心组件证书与配额周度巡检」期间，调用 Prometheus API（prom_query_quota）拉取命名空间配额历史趋势时连续 3 次超过 30s 超时阈值，任务自动熔断终止，未能产出完整巡检结论。',
        tableTitle: '失败异常明细与中断点核查',
        tableColumns: ['检查项', '异常现象 / 返回值', '预期 / 阈值', '原因定位'],
        tableRows: [
          ['指标查询接口', 'context deadline exceeded (30s timeout)', '响应耗时 ≤ 10s', 'Prometheus 查询引擎响应超时，重试 3 次均失败'],
          ['目标数据源', 'prometheus-k8s.monitoring.svc:9090', 'HTTP 200', '同期集群指标查询并发偏高，存在长窗口聚合慢查询'],
          ['已完成巡检项', '12 / 36 项（证书校验已通过）', '36 / 36 项', '配额聚合阶段中断，后续 24 项未继续执行'],
        ],
        recommendations: [
          { priority: 'P0', title: '核查 Prometheus 服务负载与连通性', detail: '检查 monitoring 命名空间下 Prometheus 实例 CPU/内存水位及慢查询日志，确认服务已恢复正常响应。' },
          { priority: 'P1', title: '恢复后重新运行本次巡检任务', detail: '数据源恢复后点击顶部「重新运行」补跑本次周度巡检，确保证书与配额检查覆盖完整。' },
        ],
      },
      kpi: [{ label: '检查项', value: '12 / 36' }, { label: '高危风险', value: '-' }, { label: '优化建议', value: '-' }, { label: '覆盖节点', value: '12' }],
      traces: [{ id: 't1', step: '采集配额指标', tool: 'prom_query_quota', duration: '30.2s', status: 'failed', raw: 'ERROR context deadline exceeded (30s timeout)' }],
      audits: [{ time: '09:00:31', actor: '系统', action: '任务失败', detail: 'prom_query_quota 超时' }],
    },
  },
  {
    id: 'TASK-20261130-05', type: 'scheduled', status: 'completed', scope: 'project',
    title: '推理服务 P99 延迟与异常日报', trigger: '定时触发 (每天 09:00)', target: 'magic-pd2 / ai-serving', source: '推理服务性能与异常日报',
    summaryTag: '[含 2 项异常]', summaryShort: 'vllm-qwen-72b 晚高峰 P99 上升 18%，5xx 错误率 0.3%',
    triggerTime: '2026-11-30 09:00:00', duration: '28秒',
    detail: {
      summaryTitle: 'AI 业务分析结论',
      summaryText: '近 24 小时本项目 4 个在线推理服务整体可用率 99.7%，其中 vllm-qwen-72b 晚高峰 P99 延迟升至 680ms（环比 +18%），建议低峰期清理 KV-Cache 碎片并检查批量并发上限。',
      kbRefs: ['推理服务最佳实践 / vLLM 延迟调优指南'],
      report: {
        meta: [
          { label: '分析范围', value: 'magic-pd2 / ai-serving（4 个推理服务）' },
          { label: '数据窗口', value: '近 24 小时（2026-11-29 09:00 ~ 11-30 09:00）' },
          { label: '核心发现', value: '1 项 P99 延迟升高，1 项 5xx 偶发超时' },
          { label: '整体评分', value: '良好（可用率 99.7%）' },
        ],
        conclusion: '本项目 4 个推理服务中，vllm-qwen-72b 在 20:00-22:00 晚高峰请求排队明显，P99 延迟由 576ms 升至 680ms；bge-m3-embed 与 reranker-v2 表现稳定。建议适当调高 max-num-seqs 或开启前缀缓存。',
        tableTitle: '推理服务核心指标对比',
        tableColumns: ['服务名称', 'P99 延迟', '5xx 错误率', '显存水位'],
        tableRows: [
          ['vllm-qwen-72b', '680 ms (+18%)', '0.3%', '91.2%'],
          ['bge-m3-embed', '42 ms (-3%)', '0.0%', '48.5%'],
          ['reranker-v2', '65 ms (+1%)', '0.0%', '52.0%'],
        ],
        recommendations: [
          { priority: 'P1', title: '为 vllm-qwen-72b 开启前缀缓存', detail: '针对重复系统提示词场景可降低约 20% 首字延迟并减少显存抖动。' },
          { priority: 'P2', title: '复核晚高峰限流与超时阈值', detail: '将网关下游读超时由 30s 调整至 45s，减少长文本生成触发的偶发 504。' },
        ],
      },
      kpi: [{ label: '推理服务', value: '4 个' }, { label: '整体可用率', value: '99.7%' }, { label: 'P99 峰值', value: '680ms' }, { label: '优化建议', value: '2 条' }],
      traces: [
        { id: 't1', step: '采集推理服务延迟与错误率', tool: 'prom_query_serving_metrics', duration: '3.2s', status: 'completed', raw: '{"services":4,"max_p99_ms":680}' },
        { id: 't2', step: '聚合结构化日报', tool: 'llm_summarize_report', duration: '12.4s', status: 'completed', raw: '{"anomalies":2}' },
      ],
      audits: [{ time: '09:00:28', actor: '系统', action: '生成报告', detail: '定时触发完成，已推送至企业微信' }],
    },
  },
  {
    id: 'TASK-20261129-06', type: 'scheduled', status: 'completed', scope: 'project',
    title: '下班前开发机 GPU 闲置提醒', trigger: '定时触发 (每天 18:00)', target: 'magic-pd2 / dev-workspace', source: '个人算力实例闲置提醒',
    summaryTag: '[发现 1 台闲置]', summaryShort: 'jupyter-exp-04 已连续 26 小时 GPU 利用率 < 2%',
    triggerTime: '2026-11-29 18:00:00', duration: '19秒',
    detail: {
      summaryTitle: '个人算力闲置排查结论',
      summaryText: '检测到本人名下开发机 jupyter-exp-04（占用 2 张 A100）自昨日 16:00 起 GPU 利用率持续低于 2%，无活跃训练进程，建议下班前保存代码并暂停实例以释放项目配额。',
      kbRefs: ['开发机使用规范 / 容器实例自动关机说明'],
      kpi: [{ label: '扫描实例', value: '3 台' }, { label: '闲置实例', value: '1 台' }, { label: '可释放卡数', value: '2 卡' }, { label: '连续闲置', value: '26h' }],
      traces: [
        { id: 't1', step: '查询本人容器实例与 GPU 利用率', tool: 'dcgm_query_user_instances', duration: '2.1s', status: 'completed', raw: '{"idle":["jupyter-exp-04"]}' },
      ],
      audits: [{ time: '18:00:19', actor: '系统', action: '发送提醒', detail: '已通过蓝信发送闲置提醒' }],
    },
  },
]
