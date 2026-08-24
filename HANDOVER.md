# Stellar Haven — 交接文档

## 项目概述

Stellar Haven 是一个天文器材独立站（Next.js 15 + TypeScript + Tailwind CSS），静态导出部署。当前状态：70个真实产品，140张高清白底产品图，6大分类，99个静态页面。

## 技术栈

- **框架**: Next.js 15.5.22（App Router，静态导出）
- **语言**: TypeScript 5.5
- **样式**: Tailwind CSS 3.4
- **动画**: Framer Motion 11
- **图标**: Lucide React
- **图片处理**: Sharp 0.35
- **浏览器自动化**: Playwright（用于产品图片抓取）
- **构建命令**: `npx next build`
- **开发命令**: `npx next dev -p 3000`

## 项目结构

```
src/
├── app/                    # 页面路由
│   ├── checkout/           # 结账页（占位，无真实支付）
│   ├── product/[slug]/     # 产品详情页（SSG）
│   ├── shop/               # 商店列表页
│   └── ...
├── components/
│   ├── home/               # 首页组件（Hero, CategoryGrid, BestSellers等）
│   ├── layout/             # Header, Footer, CartDrawer
│   └── icons/              # PaymentIcons, SocialIcons（社媒按钮已删除）
├── context/                # CartContext, AuthContext, ToastContext
├── data/
│   └── products.json       # 70个真实产品数据
├── lib/
│   ├── constants.ts        # 公司信息、分类、导航链接、Featured产品
│   ├── products.ts         # 产品查询函数
│   ├── types.ts            # TypeScript类型定义
│   └── utils.ts            # 工具函数
└── services/               # API服务层（占位）
public/
└── images/
    ├── products/           # 140张产品图片（800x800白底JPEG）
    ├── cat-*.jpg           # 旧分类图（已不使用，CategoryGrid改用产品图）
    └── hero-night-sky.jpg  # 首页Hero背景
```

## 产品目录

- **总数**: 70个真实产品
- **图片来源**: Amazon产品详情页抓取（Playwright），800x800白底JPEG
- **图片验证**: 140张唯一图片，0重复（MD5哈希验证）
- **分类分布**:
  - Stargazing Kits: 23个（望远镜：Celestron, Gskyer, Sky-Watcher等）
  - Telescope Accessories: 10个（目镜、滤镜、清洁工具、箱子等）
  - Stargazing Gear: 15个（双筒望远镜、头灯、星图、书籍等）
  - Space Decor: 11个（月球灯、投影灯、挂毯、画布等）
  - Kids Education: 7个（闪卡、书籍、模型套件等）
  - Storage & Organization: 4个（防水袋、望远镜包等）
- **数据字段**: id, slug, sku, title, price, compareAtPrice, description, shortDescription, specifications, materials, variants, images, rating, reviewCount, tags, featured
- **已清理**: 无Amazon/电商平台引用，无sourceUrl，无demo标记

## 已完成的工作

1. ✅ 删除102个虚构产品，替换为70个真实Amazon产品
2. ✅ 通过Playwright从Amazon产品详情页抓取真实产品图片
3. ✅ 图片经Sharp处理为800x800白底JPEG
4. ✅ 产品信息含真实SKU、规格参数、完整描述
5. ✅ 去除所有Amazon/电商平台字眼和sourceUrl
6. ✅ 去除所有demo/test/placeholder标记
7. ✅ 删除社媒按钮（Footer中的SOCIAL_LINKS）
8. ✅ "Find Your Cosmic Path"分类图改用现有产品图
9. ✅ 产品描述清理（去乱码、补完整）
10. ✅ 构建验证通过（99页静态生成）

## 待完成的工作（后续在Codex中处理）

### 部署前必须处理

1. **公司资料替换**: `src/lib/constants.ts` 中 COMPANY 信息为虚构占位
   - 公司名、地址、电话、邮箱、域名需替换为真实信息
2. **支付通道集成**: `src/app/checkout/CheckoutClient.tsx` 中支付为占位
   - 需接入真实支付网关（Stripe/PayPal等）
   - 当前无真实信用卡处理逻辑
3. **商户账号/网关配置**: 无支付配置文件
4. **用户认证**: `src/context/AuthContext.tsx` 中登录为本地会话占位
   - 需接入真实后端API或第三方认证服务
5. **订单系统**: `src/services/checkoutApi.ts` 为占位
   - 需接入真实订单管理后端

### 内容层面

6. **rating/reviewCount**: 随机生成，需接入真实评论系统
7. **compareAtPrice**: 估算值，需根据实际定价策略调整
8. **政策页面**: `/policies/*` 为模板内容，需替换为真实政策
9. **About页面**: 占位内容，需替换真实公司信息
10. **Newsletter订阅**: Footer中订阅功能为前端占位，无后端

### 技术层面

11. **旧分类图片**: `public/images/cat-*.jpg` 已不使用但未删除
12. **SocialIcons组件**: `src/components/icons/SocialIcons.tsx` 仍存在但未被引用
13. **scripts/目录**: 包含多个抓取脚本，部署时可不包含
14. **图片版权**: 产品图片来自Amazon，商业使用需确认授权
15. **sitemap.xml**: 自动生成，需确认域名正确

## 关键文件清单

| 文件 | 说明 |
|------|------|
| `src/data/products.json` | 70个产品数据（核心） |
| `src/lib/constants.ts` | 公司信息、分类、导航、Featured产品 |
| `src/lib/products.ts` | 产品查询函数（getAllProducts, getBestSellers等） |
| `src/lib/types.ts` | Product接口定义 |
| `src/components/home/CategoryGrid.tsx` | 首页分类网格（使用产品图） |
| `src/app/checkout/CheckoutClient.tsx` | 结账页面（占位） |
| `src/context/AuthContext.tsx` | 认证上下文（占位） |
| `src/context/CartContext.tsx` | 购物车上下文 |
| `public/images/products/` | 140张产品图片 |

## 构建 & 运行

```bash
# 安装依赖
npm install

# 开发模式
npx next dev -p 3000

# 生产构建
npx next build

# 生产模式运行（需先build）
npx next start -p 3000
```

## 注意事项

- 不要在网站代码中出现 "demo"、"test"、"placeholder"、"sandbox" 等字眼
- 不要在产品数据中出现 Amazon、AliExpress、eBay 等电商平台引用
- 产品图片必须与产品信息高度相关
- 公司资料、支付通道、商户账号等待部署后替换
