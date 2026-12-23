/**
 * 镜像目录（数据与纯函数）
 *
 * 镜像管理页与推理实例创建页共用这份目录，避免两处各维护一套口径：
 *   - 官方镜像：容器 / 主机 / 推理，由平台管理员上传，带系统架构与加速卡厂商；
 *   - 私有镜像：用户自行上传，元数据可能有也可能没有（缺失即展示 -）。
 *
 * 元数据优先级：版本（tag）级 > 镜像级。同一个仓库可以同时存在多架构、多卡型的版本，
 * 因此 UI 一律按「当前选中的 tag」解析架构与厂商，而不是按仓库名猜。
 */
import type { ReactNode } from 'react'

export type MirrorSource = 'container' | 'host' | 'inference' | 'private'
export type GlyphKind = 'miniconda' | 'tensorflow' | 'docker' | 'ubuntu'
/** 推理框架：与推理实例创建页的「推理框架」下拉保持同一份枚举 */
export type InferenceFramework = 'vLLM' | 'SGLang' | 'KTransformer'
/** CPU 系统架构 */
export type CpuArch = 'amd64' | 'arm64'

/** 一个镜像的某个 tag（大小 / 地址 / 推送时间随 tag 变化） */
export interface MirrorTag {
  tag: string
  size: string
  address: string
  createdAt: string
  /** 制品 ID（私有镜像的版本信息表需要展示 sha256） */
  digest?: string
  /** 版本级系统架构（缺省则回落到镜像级） */
  arch?: CpuArch
  /** 版本级加速卡厂商（缺省则回落到镜像级） */
  vendor?: string
}

export interface Mirror {
  id: string
  name: string
  source: MirrorSource
  /** 描述信息（详情页「描述信息」Tab） */
  description?: string
  /** 镜像级系统架构，可缺省（私有镜像可能未标注） */
  arch?: CpuArch
  /** 镜像级加速卡厂商，可缺省 */
  vendor?: string
  /** 推理镜像的适用框架（仅 source 为 inference 时存在） */
  framework?: InferenceFramework
  glyph: GlyphKind
  tags: MirrorTag[]
}

/** 私有镜像仓库凭证：展示在「私有镜像」Tab 的工具栏左侧 */
export const PRIVATE_REPO_ACCOUNT = 'robot$cap-system+default-robot'
export const PRIVATE_REPO_SECRET = '******'
/** 私有仓库域名（推送命令用） */
export const PRIVATE_REPO_HOST = '10.62.48.94:30085/cap-system'

/** 容器镜像仓库（容器镜像 Tab 使用） */
export const CONTAINER_REGISTRY = '10.62.48.94:30085/public-ai-infra-container'
/** 主机镜像仓库（主机镜像 Tab 使用） */
export const HOST_REGISTRY = 'harbor.10.102.78.254.nip.io/public-ai-infra-vm'
/** 推理镜像仓库（推理镜像 Tab 使用） */
export const INFERENCE_REGISTRY = '10.62.48.94:30085/public-ai-infra-inference'

export const MIRRORS: Mirror[] = [
  {
    id: 'm-miniconda',
    name: 'miniconda',
    source: 'container',
    description: '',
    arch: 'amd64',
    vendor: '英伟达',
    glyph: 'miniconda',
    tags: [
      {
        tag: 'conda3-python3.10-cuda11.8.0-cudnn8-devel-ubuntu22.04',
        size: '5.42 GB',
        address: `${CONTAINER_REGISTRY}/miniconda:conda3-python3.10-cuda11.8.0-cudnn8-devel-ubuntu22.04`,
        createdAt: '2026-09-12 10:24:31',
      },
      {
        tag: 'conda3-python3.9-cuda11.8.0-cudnn8-devel-ubuntu20.04',
        size: '5.11 GB',
        address: `${CONTAINER_REGISTRY}/miniconda:conda3-python3.9-cuda11.8.0-cudnn8-devel-ubuntu20.04`,
        createdAt: '2026-08-30 16:05:12',
      },
    ],
  },
  {
    id: 'm-tensorflow',
    name: 'tensorflow',
    source: 'container',
    description:
      '预装 TensorFlow 深度学习框架与 CUDA / cuDNN 运行环境，适用于模型训练、微调与分布式计算场景。',
    arch: 'amd64',
    vendor: '英伟达',
    glyph: 'tensorflow',
    tags: [
      {
        tag: '2.15.0-python3.10-cuda12.1.0-cudnn8-devel-ubuntu22.04-fix1',
        size: '8.53 GB',
        address: `${CONTAINER_REGISTRY}/tensorflow:2.15.0-python3.10-cuda12.1.0-cudnn8-devel-ubuntu22.04-fix1`,
        createdAt: '2026-09-18 09:41:07',
      },
      {
        tag: '2.14.0-python3.10-cuda11.8.0-cudnn8-devel-ubuntu22.04',
        size: '8.31 GB',
        address: `${CONTAINER_REGISTRY}/tensorflow:2.14.0-python3.10-cuda11.8.0-cudnn8-devel-ubuntu22.04`,
        createdAt: '2026-08-21 14:12:55',
      },
    ],
  },
  {
    id: 'm-pytorch-h100',
    name: 'pytorch-h100',
    source: 'container',
    description:
      '面向 H100 GPU 集群优化的 PyTorch 容器镜像，集成 CUDA 与常用科学计算库，开箱即用。',
    arch: 'amd64',
    vendor: '英伟达',
    glyph: 'docker',
    tags: [
      {
        tag: '2.5.1-python3.10-cuda11.8.0-cudnn8-devel-ubuntu22.04',
        size: '8.15 GB',
        address: `${CONTAINER_REGISTRY}/pytorch-h100:2.5.1-python3.10-cuda11.8.0-cudnn8-devel-ubuntu22.04`,
        createdAt: '2026-09-20 11:33:48',
      },
      {
        tag: '2.4.0-python3.10-cuda12.1.0-cudnn8-devel-ubuntu22.04',
        size: '7.96 GB',
        address: `${CONTAINER_REGISTRY}/pytorch-h100:2.4.0-python3.10-cuda12.1.0-cudnn8-devel-ubuntu22.04`,
        createdAt: '2026-09-02 08:57:20',
      },
    ],
  },
  {
    id: 'm-ubuntu-host',
    name: 'ubuntu',
    source: 'host',
    description:
      '该镜像是一个轻量级、高兼容性的 Linux 发行版环境，适用于开发、测试和生产部署。预装常用系统工具和基础库，广泛应用于云计算、容器化部署和服务器管理等场景。',
    arch: 'amd64',
    glyph: 'ubuntu',
    tags: [
      {
        tag: '22.04.5-LTS-amd64',
        size: '634.06 MB',
        address: `${HOST_REGISTRY}/ubuntu:22.04.5-LTS-amd64`,
        createdAt: '2026-07-28 17:02:44',
      },
      {
        tag: '22.04.4-LTS-amd64',
        size: '631.82 MB',
        address: `${HOST_REGISTRY}/ubuntu:22.04.4-LTS-amd64`,
        createdAt: '2026-06-19 10:18:03',
      },
    ],
  },
  {
    id: 'm-inference-vllm',
    name: 'vllm',
    source: 'inference',
    description:
      '基于 vLLM 的大模型推理镜像，内置 PagedAttention 与连续批处理能力，适用于高吞吐在线推理服务部署。',
    framework: 'vLLM',
    arch: 'amd64',
    vendor: '英伟达',
    glyph: 'docker',
    tags: [
      {
        tag: 'v0.7.3-cuda12.4-amd64',
        size: '11.42 GB',
        address: `${INFERENCE_REGISTRY}/vllm:v0.7.3-cuda12.4-amd64`,
        createdAt: '2026-09-24 14:15:30',
        arch: 'amd64',
        vendor: '英伟达',
      },
      {
        tag: 'v0.6.6-cuda12.1-amd64',
        size: '10.88 GB',
        address: `${INFERENCE_REGISTRY}/vllm:v0.6.6-cuda12.1-amd64`,
        createdAt: '2026-08-29 11:04:18',
        arch: 'amd64',
        vendor: '英伟达',
      },
      {
        tag: 'v0.7.3-maca2.29-amd64',
        size: '12.06 GB',
        address: `${INFERENCE_REGISTRY}/vllm:v0.7.3-maca2.29-amd64`,
        createdAt: '2026-09-21 10:32:05',
        arch: 'amd64',
        vendor: '沐曦',
      },
      {
        tag: 'v0.7.3-maca2.29-arm64',
        size: '12.06 GB',
        address: `${INFERENCE_REGISTRY}/vllm:v0.7.3-maca2.29-arm64`,
        createdAt: '2026-09-21 10:38:44',
        arch: 'arm64',
        vendor: '沐曦',
      },
      {
        tag: 'v0.7.2-cann8.0-arm64',
        size: '13.28 GB',
        address: `${INFERENCE_REGISTRY}/vllm:v0.7.2-cann8.0-arm64`,
        createdAt: '2026-09-10 16:22:11',
        arch: 'arm64',
        vendor: '华为昇腾',
      },
      {
        tag: 'v0.7.1-dtk24.04-amd64',
        size: '11.94 GB',
        address: `${INFERENCE_REGISTRY}/vllm:v0.7.1-dtk24.04-amd64`,
        createdAt: '2026-08-18 09:12:37',
        arch: 'amd64',
        vendor: '海光',
      },
    ],
  },
  {
    id: 'm-inference-sglang',
    name: 'sglang',
    source: 'inference',
    description:
      '基于 SGLang 的高性能推理镜像，支持 RadixAttention 前缀缓存与结构化输出，适合多轮对话与批量推理场景。',
    framework: 'SGLang',
    arch: 'amd64',
    vendor: '英伟达',
    glyph: 'docker',
    tags: [
      {
        tag: 'v0.4.3-cuda12.4-amd64',
        size: '12.18 GB',
        address: `${INFERENCE_REGISTRY}/sglang:v0.4.3-cuda12.4-amd64`,
        createdAt: '2026-09-25 16:40:12',
        arch: 'amd64',
        vendor: '英伟达',
      },
      {
        tag: 'v0.4.1-cuda12.1-amd64',
        size: '11.76 GB',
        address: `${INFERENCE_REGISTRY}/sglang:v0.4.1-cuda12.1-amd64`,
        createdAt: '2026-09-04 09:22:47',
        arch: 'amd64',
        vendor: '英伟达',
      },
      {
        tag: 'v0.4.3-maca2.29-amd64',
        size: '12.32 GB',
        address: `${INFERENCE_REGISTRY}/sglang:v0.4.3-maca2.29-amd64`,
        createdAt: '2026-09-22 13:07:59',
        arch: 'amd64',
        vendor: '沐曦',
      },
      {
        tag: 'v0.4.2-cann8.0-arm64',
        size: '13.51 GB',
        address: `${INFERENCE_REGISTRY}/sglang:v0.4.2-cann8.0-arm64`,
        createdAt: '2026-09-08 11:45:26',
        arch: 'arm64',
        vendor: '华为昇腾',
      },
    ],
  },
  {
    id: 'm-inference-ktransformers',
    name: 'ktransformers',
    source: 'inference',
    description:
      '基于 KTransformers 的推理镜像，针对 MoE 大模型做 CPU / GPU 混合推理优化，可在有限显存下运行超大参数模型。',
    framework: 'KTransformer',
    arch: 'amd64',
    vendor: '英伟达',
    glyph: 'docker',
    tags: [
      {
        tag: 'v0.7.0-cuda12.4-amd64',
        size: '16.56 GB',
        address: `${INFERENCE_REGISTRY}/ktransformers:v0.7.0-cuda12.4-amd64`,
        createdAt: '2026-09-24 15:26:19',
        arch: 'amd64',
        vendor: '英伟达',
      },
      {
        tag: 'v0.6.1-cuda12.1-amd64',
        size: '15.94 GB',
        address: `${INFERENCE_REGISTRY}/ktransformers:v0.6.1-cuda12.1-amd64`,
        createdAt: '2026-08-14 09:47:36',
        arch: 'amd64',
        vendor: '英伟达',
      },
    ],
  },
  {
    id: 'm-ktransformers',
    name: 'ktransformers',
    source: 'private',
    description: '',
    glyph: 'docker',
    tags: [
      {
        tag: 'v0.7.0-py312-cu129',
        size: '16.56 GB',
        address: `${PRIVATE_REPO_HOST}/ktransformers:v0.7.0-py312-cu129`,
        createdAt: '2026-09-24 15:26:19',
        arch: 'amd64',
        vendor: '英伟达',
        digest: 'sha256:61fe401d4a396dfdae6d486b3266b2186cde3bc4a8d73cb8feb4a62fd97e0dac',
      },
      {
        tag: 'v0.6.1-py311-cu126',
        size: '15.94 GB',
        address: `${PRIVATE_REPO_HOST}/ktransformers:v0.6.1-py311-cu126`,
        createdAt: '2026-08-14 09:47:36',
        arch: 'amd64',
        digest: 'sha256:2c8a54f19b7d34e0fa1c6b8d29e7f4a35c90d1e6b8f27a4c05d3e918b7a6f2cd',
      },
    ],
  },
  {
    id: 'm-vllm-custom',
    name: 'vllm-custom',
    source: 'private',
    description: '',
    glyph: 'docker',
    tags: [
      {
        tag: 'qwen3-patch-v1',
        size: '11.87 GB',
        address: `${PRIVATE_REPO_HOST}/vllm-custom:qwen3-patch-v1`,
        createdAt: '2026-09-26 09:18:40',
        arch: 'arm64',
        vendor: '沐曦',
        digest: 'sha256:8f21cd4b7e05a9631d2c48fa9b31e7d0548c6b2a91de37f4b8c5a0d6e2f1a7c3',
      },
      {
        tag: 'latest',
        size: '11.02 GB',
        address: `${PRIVATE_REPO_HOST}/vllm-custom:latest`,
        createdAt: '2026-09-26 09:05:12',
        digest: 'sha256:c3b9a4e7f251d0689ba3c17e5d4f8206a1b7c93e04d8f5a2b6c1d9e7f3048b5a',
      },
    ],
  },
  {
    id: 'm-cadvisor',
    name: 'cadvisor',
    source: 'private',
    description: '',
    glyph: 'docker',
    tags: [
      {
        tag: 'v0.49.1-dirty',
        size: '31.31 MB',
        address: `${PRIVATE_REPO_HOST}/cadvisor:v0.49.1-dirty`,
        createdAt: '2026-09-23 20:11:58',
        arch: 'amd64',
        digest: 'sha256:9d4b7e1a05c3f826ab47d90e5c1f38b7a2e64d0f91c7b53ae8f4206c1d9b7e35',
      },
      {
        tag: 'v0.47.2',
        size: '28.06 MB',
        address: `${PRIVATE_REPO_HOST}/cadvisor:v0.47.2`,
        createdAt: '2026-08-05 13:29:40',
        arch: 'amd64',
        digest: 'sha256:4e7c1a98d2053bf7e6a14c9d08273fb5c69e1d4708a3f2be95c7d0641a3b8f2e',
      },
    ],
  },
  {
    id: 'm-cap-porta',
    name: 'cap-porta',
    source: 'private',
    description: '',
    glyph: 'docker',
    tags: [
      {
        tag: 'v2.0-Dev-20260924-fef4463f0',
        size: '58.55 MB',
        address: `${PRIVATE_REPO_HOST}/cap-porta:v2.0-Dev-20260924-fef4463f0`,
        createdAt: '2026-09-24 11:08:22',
        digest: 'sha256:b17f0c9d5a2e8436dc90e1f7a45b28c3d9e60a4f17b8c52ed3096f4a8c1b7d20',
      },
      {
        tag: 'v2.0-Dev-20260910-2f8a41c9e',
        size: '57.91 MB',
        address: `${PRIVATE_REPO_HOST}/cap-porta:v2.0-Dev-20260910-2f8a41c9e`,
        createdAt: '2026-09-10 18:44:07',
        digest: 'sha256:6a3c92e5db17a048f2c8e35d1b7a90e6c45f28d3a1b79e04c6f8d5a3e271b48c',
      },
    ],
  },
]

/* --------------------------------- 纯函数 --------------------------------- */

/** 把 x86_64 一类的写法收敛成 UI 统一使用的 amd64 / arm64 */
export function normalizeArch(raw?: string): CpuArch | undefined {
  if (!raw) return undefined
  const value = raw.toLowerCase()
  if (value.includes('arm') || value.includes('aarch')) return 'arm64'
  if (value.includes('x86') || value.includes('amd64')) return 'amd64'
  return undefined
}

/** 当前 tag 的系统架构：版本级优先，其次镜像级 */
export function getTagArch(mirror: Mirror, tag: MirrorTag): CpuArch | undefined {
  return tag.arch ?? mirror.arch
}

/** 当前 tag 的加速卡厂商：版本级优先，其次镜像级 */
export function getTagVendor(mirror: Mirror, tag: MirrorTag): string | undefined {
  return tag.vendor ?? mirror.vendor
}

/** 算力规格名 -> 加速卡厂商（用于与镜像的厂商标签对齐） */
const SPEC_VENDOR_RULES: { match: string[]; vendor: string }[] = [
  { match: ['英伟达', 'nvidia'], vendor: '英伟达' },
  { match: ['华为昇腾', '昇腾', 'ascend'], vendor: '华为昇腾' },
  { match: ['沐曦', 'metax'], vendor: '沐曦' },
  { match: ['寒武纪', 'cambricon'], vendor: '寒武纪' },
  { match: ['海光', 'hygon'], vendor: '海光' },
  { match: ['天数智芯', 'iluvatar'], vendor: '天数智芯' },
]

export function vendorOfSpecModel(specModel?: string | null): string | undefined {
  if (!specModel) return undefined
  const value = specModel.toLowerCase()
  return SPEC_VENDOR_RULES.find((rule) => rule.match.some((m) => value.includes(m)))?.vendor
}

/** 一个可选的镜像版本（推理实例创建页的「推理镜像」字段按这个结构展示） */
export interface ImageCandidate {
  /** mirrorId + tag 唯一标识 */
  key: string
  mirrorId: string
  name: string
  tag: string
  address: string
  arch?: CpuArch
  vendor?: string
  framework?: InferenceFramework
}

/**
 * 列出可选镜像版本。
 *   - source 为 official 时只取推理镜像，并按框架 / 厂商 / 架构过滤；
 *   - source 为 private 时取全部私有镜像版本，不做任何过滤（不拦截用户选择）。
 */
export function listInferenceCandidates(
  source: 'official' | 'private',
  filters: { framework?: string; vendor?: string; arch?: CpuArch } = {},
): ImageCandidate[] {
  const target: MirrorSource = source === 'official' ? 'inference' : 'private'
  const out: ImageCandidate[] = []
  for (const mirror of MIRRORS) {
    if (mirror.source !== target) continue
    if (source === 'official' && filters.framework && mirror.framework !== filters.framework) continue
    for (const tag of mirror.tags) {
      const arch = getTagArch(mirror, tag)
      const vendor = getTagVendor(mirror, tag)
      if (source === 'official') {
        if (filters.arch && arch !== filters.arch) continue
        if (filters.vendor && vendor !== filters.vendor) continue
      }
      out.push({
        key: `${mirror.id}::${tag.tag}`,
        mirrorId: mirror.id,
        name: mirror.name,
        tag: tag.tag,
        address: tag.address,
        arch,
        vendor,
        framework: mirror.framework,
      })
    }
  }
  return out
}

/** 推理实例上落库的镜像信息 */
export interface SelectedImage {
  source: 'official' | 'private'
  mirrorId: string
  name: string
  tag: string
  address: string
  arch?: CpuArch
  vendor?: string
  framework?: InferenceFramework
}

/** 徽标渲染辅助：把「有值才展示」的判断收敛到一处 */
export function orDash(value?: string | null): ReactNode {
  return value && value.trim() ? value : '-'
}
