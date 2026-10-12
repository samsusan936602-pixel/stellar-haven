# 项目备份与后续调整

备份日期：2026-10-12（Asia/Shanghai）。当前站点为 Kaviro Trading，历史仓库名为 stellar-haven。

## GitHub 恢复与修改

私有仓库：https://github.com/samsusan936602-pixel/stellar-haven ，分支 `master`。

```powershell
git clone https://github.com/samsusan936602-pixel/stellar-haven.git
cd stellar-haven
npm ci
npm run build
```

修改 `src/`、`public/` 或 `server/` 后提交并推送到仓库。GitHub 推送不会自动更新服务器；本次操作没有配置自动部署。前端为 Next.js 静态导出，构建产物在 `out/`。不要使用 `next start` 来运行静态导出。

## 服务器入口

- 网站：https://kavirotrading.com
- SSH：`root@47.90.153.25`，端口 22。
- 本地保留密钥：`E:\web\web30\.local-access\web.pem`，仅本地保存，不上传 GitHub。
- 网站入口：`/var/www/kavirotrading/current`，当前指向 `/var/www/kavirotrading/releases/20260911-payment-icons`。
- Nginx：`/etc/nginx/conf.d/kavirotrading.conf`。
- 后端代码：`/opt/kaviro/auth.py`、`/opt/kaviro/backup.py`。
- 服务：`kaviro-auth.service`，内网端口 8091。
- 账号数据：`/var/lib/kaviro/auth.sqlite`；备份：`/var/lib/kaviro/backups`。

```powershell
ssh -i E:\web\web30\.local-access\web.pem -o IdentitiesOnly=yes root@47.90.153.25
```

服务器上目前没有发现该站点的 Git 工作区，也没有检测到 Node/npm/git 命令。可直接调整服务器中的静态文件或 Python 后端；涉及 React 页面、样式和交互的源码修改，应恢复仓库、修改和构建，再上传 `out/`。服务器静态文件中的直接修改不会自动同步回 GitHub。

## 前端部署流程

先 `npm ci` 和 `npm run build`，然后上传 `out/` 到 `/var/www/kavirotrading/releases/<新的唯一版本号>/`。确认上传完整后将 `current` 软链接切换到该版本，保留旧版本以便回滚，并验证首页、产品、登录、结账及移动端。

后端修改需单独上传到 `/opt/kaviro/` 并重启 `kaviro-auth.service`。不要覆盖 `/var/lib/kaviro/`；该目录是线上持久化业务数据。Nginx 和 systemd 配置的只读备份在 `deployment/server-config/`，证书及私钥不在仓库。

## 本次备份范围

保留完整 Git 历史、最新源码、产品数据及图片、Python 后端、构建配置、锁文件、部署文档和本地 output 目录的报告及截图。HANDOVER.md 是早期历史文档，当前线上状态以 DEPLOYMENT.md 及本文为准。

依赖 `node_modules/`、构建产物 `.next/` 和 `out/`、浏览器临时记录 `.playwright-cli/`、Python 字节码和 TypeScript 缓存可重建，不纳入代码备份。部署密钥、账号数据库、服务器证书私钥和第三方服务密钥不上传仓库。线上账号数据库仍由服务器保存，本次不是服务器业务数据异地备份。
