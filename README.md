# CF 优选 IP 查询 Worker（v4.0）

Cloudflare Worker，实时抓取电信 / 联通 / 移动三网的 Cloudflare 优选 IP，提供网页版查询页、纯文本接口和 JSON 接口。

原实例：`https://ip.scy.cc.cd`（源码源自该实例导出的 v4.0 完整包）。

本仓库为修正版，线上实例：`https://ip.0618.us.ci/`。相对原包的两处修正：
1. `timeStr` 显式指定 `Asia/Shanghai`——Worker 运行在 UTC，原版时间会差 8 小时。
2. `wrangler.toml` 改为线上实际配置（Worker 名 `cf-ip`、路由 `ip.0618.us.ci/*`）。路由必须带 `/*` 通配，否则 `?json=1` / `?raw=1` 不会被 Worker 接管。

## 目录结构

```
ip-worker/
├── src/index.js      # Worker 全部代码（单文件，ES module，无需构建）
├── wrangler.toml     # 部署配置：name / compatibility_date / 自定义域名 / 日志
├── package.json      # 依赖 wrangler，提供 dev/deploy 脚本
└── README.md
```

依赖情况：**没有任何 KV、D1、R2、环境变量、Secret 或第三方密钥**，纯出网 fetch，零配置即可部署。

## 访问方式（部署后）

| 请求 | 返回 |
| --- | --- |
| `/`（浏览器访问，Accept 含 text/html） | 蓝青科技风网页面，支持单条复制、按线路复制、复制全部、刷新 |
| `/?html=1` | 同上，强制网页 |
| `/?json=1` | JSON，供页面刷新按钮异步拉取 |
| `/?raw=1` | 纯文本，每行 `IP#线路`，如 `104.16.1.1#电信`（脚本/客户端用） |
| 无 `raw` 且 Accept 不含 text/html | 同 `?raw=1`，保持旧客户端兼容 |

数据源：`cf.090227.xyz`（`/ct` 电信、`/cu` 联通、`/cmcc` 移动，每线路 12 个节点，实时轮换）。

## 方式一：wrangler CLI 部署（推荐）

前置：Node.js 18+、一个 Cloudflare 账号（Worker 免费额度足够）。

```bash
cd ip-worker
npm install

# 登录（浏览器会弹出 Cloudflare 授权页）
npx wrangler login

# 可选：本地预览，默认起在 http://localhost:8787
npm run dev

# 部署
npx wrangler deploy
```

部署前请按自己的环境改 `wrangler.toml`：

1. `name = "cf-ip"` → 改成你喜欢的 Worker 名（决定 `<name>.<子域>.workers.dev` 地址）。
2. `[[routes]]` 里的域名：
   - 有自己的域名且已托管在 Cloudflare：把 `pattern` 改成 `你的域名/*`（**必须保留 `/*` 通配**），`zone_name` 改成你的根域名。
   - 没有域名：把整个 `[[routes]]` 段删掉，直接用 `https://<name>.<子域>.workers.dev`。
3. 若不需要日志：删掉 `[observability]` 相关段（不影响功能）。

## 方式二：控制台网页粘贴部署（不用装 Node）

1. 打开 Cloudflare 控制台 → **Workers 和 Pages** → **创建应用程序** → **创建 Worker**。
2. 命名（如 `ip`）→ 部署。
3. 点 **编辑代码**，把 `src/index.js` 的**全部内容**覆盖进编辑器（注意保留文件末尾的 `export default { async fetch(request) {...} };`，这是 ES module 写法，不要删）。
4. **保存并部署**。
5. 到 Worker 的 **设置 → 域和路由** 里 **添加自定义域名**（如 `ip.你的域名`），等待证书签发（通常 1–5 分钟）。
6. 浏览器打开该域名验证首页，再访问 `/?raw=1` 验证纯文本输出。

## 验证清单

- `https://你的域名/` → 出现三张线路面板（电信 / 联通 / 移动），节点数不为 0。
- `https://你的域名/?raw=1` → 纯文本，行数约 36 行（12×3），每行形如 `1.2.3.4#电信`。
- `https://你的域名/?json=1` → `{"ok":true,"lines":[...]}`。
- 页面上点「刷新数据」有 toast 提示，数字变化即异步接口正常。

## 说明与注意

- 代码为单文件 ES module，无构建步骤；升级到 TypeScript 或拆分文件时，把 `main` 指向入口即可。
- 若上游 `cf.090227.xyz` 失效，页面会返回 502 并展示「获取失败」错误页；改 `LINE_ENDPOINTS` 里的三个 URL 即可换源。
- 该 Worker 无状态、无缓存，每次请求都会实时抓一次上游（三个请求并发），注意免费额度 10 万请求/天。
- 仅用于测试 Cloudflare 节点连通性，请自行评估使用场景合规性。
