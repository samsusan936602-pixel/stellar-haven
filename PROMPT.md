# Codex 后续工作提示词

## 背景

Stellar Haven 是一个天文器材独立站（Next.js 15 + TypeScript + Tailwind CSS），已完成产品目录搭建：70个真实产品，140张高清白底产品图，6大分类。项目位于 `E:\web\web30`。

详细交接信息见 `HANDOVER.md`。

## 当前状态

- 70个真实产品数据在 `src/data/products.json`
- 140张产品图片在 `public/images/products/`
- 构建通过（99页静态生成）
- 无demo/test/placeholder标记
- 无Amazon等电商平台引用
- 社媒按钮已删除

## 需要完成的工作

### 1. 替换公司资料
文件：`src/lib/constants.ts`
- COMPANY 对象中的公司名、地址、电话、邮箱、域名为虚构占位
- SOCIAL_LINKS 已从 Footer 删除但常量仍在文件中（可清理）
- 替换为真实公司信息

### 2. 接入支付通道
文件：`src/app/checkout/CheckoutClient.tsx`、`src/services/checkoutApi.ts`
- 当前结账页面无真实支付处理
- 需接入 Stripe/PayPal/其他支付网关
- 信用卡输入框为空（无预填值）
- 需要商户账号和API密钥配置

### 3. 接入用户认证
文件：`src/context/AuthContext.tsx`、`src/services/authApi.ts`
- 当前登录/注册为本地会话占位
- 需接入真实后端API或第三方认证（Auth0/Firebase等）

### 4. 订单管理系统
文件：`src/services/checkoutApi.ts`
- 当前无真实订单处理
- 需要后端API处理订单创建、库存管理、物流跟踪

### 5. 政策页面内容
路径：`/policies/shipping`、`/policies/returns`、`/policies/refund`、`/policies/privacy`、`/policies/terms`
- 当前为模板内容
- 需替换为真实政策文本

### 6. 其他
- `rating`/`reviewCount` 为随机值，需接入评论系统
- `compareAtPrice` 为估算值，需调整定价策略
- About页面内容需替换
- Newsletter订阅需后端支持
- `public/images/cat-*.jpg` 旧分类图可删除
- `src/components/icons/SocialIcons.tsx` 未被引用可删除
- `scripts/` 目录下的抓取脚本部署时可不包含

## 约束

- 网站代码中不得出现 "demo"、"test"、"placeholder"、"sandbox" 等字眼
- 产品数据中不得出现 Amazon、AliExpress、eBay 等电商平台引用
- 产品图片必须与产品信息高度相关
- 构建必须通过：`npx next build`
