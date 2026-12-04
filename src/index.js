/**
 * ip.scy.cc.cd — CF 优选 IP 查询 Worker（页面版 v4.0）
 *
 * v4.0：页面风格改造为蓝青科技明亮风（参考 cookiecloud 前台设计），
 *       功能逻辑不变。
 * v3.1：修复 buildPage 模板字面量内 "\n" 需写成 "\\n"。
 *
 * 数据源：cf.090227.xyz（电信 /ct、联通 /cu、移动 /cmcc，实时测速轮换）
 *
 * 三种响应模式（自动兼容，不影响已有客户端）：
 *   - 浏览器访问 / ?html=1  → 返回美观的浅色科技风网页（含复制、一键复制、刷新）
 *   - ?raw=1 或 Accept 非 text/html → 返回纯文本 "IP#线路"（与旧版一致，供脚本/客户端调用）
 *   - ?json=1 → 返回 JSON 数据（供页面"刷新"按钮异步更新，不刷新整页）
 */
const LINE_ENDPOINTS = [
  { url: "https://cf.090227.xyz/ct?ips=12",   label: "电信", accent: "#d97706" },
  { url: "https://cf.090227.xyz/cu?ips=12",   label: "联通", accent: "#0284c7" },
  { url: "https://cf.090227.xyz/cmcc?ips=12", label: "移动", accent: "#059669" },
];
const RE_IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;
// Worker 运行在 UTC；显式指定北京时间，避免与 time 字段差 8 小时
const beijingStr = (d) => d.toLocaleString("zh-CN", { hour12: false, timeZone: "Asia/Shanghai" });
const PLAIN_HEADERS = {
  "Content-Type": "text/plain; charset=UTF-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
};
async function fetchLine(ep) {
  let resp;
  try {
    resp = await fetch(ep.url, { headers: { "User-Agent": "Mozilla/5.0" } });
  } catch (e) {
    return null;
  }
  if (!resp.ok) return null;
  const text = await resp.text();
  const seen = new Set();
  const ips = [];
  for (const line of text.split("\n")) {
    const s = line.trim();
    if (!s) continue;
    const m = s.match(RE_IPV4);
    if (!m) continue;
    if (seen.has(m[0])) continue;
    seen.add(m[0]);
    ips.push(m[0]);
  }
  if (ips.length === 0) return null;
  return { label: ep.label, accent: ep.accent, ips };
}
// ============ 页面 HTML（蓝青科技明亮风 v4） ============
function buildPage(data) {
  const linesHtml = data.lines
    .map(function (ln) {
      const rows = ln.ips
        .map(function (ip) {
          return (
            '<div class="ip-row">' +
            '<span class="ip-dot" style="background:' + ln.accent + ';"></span>' +
            '<code class="ip">' + ip + "</code>" +
            '<button class="copy-btn" data-ip="' + ip + '" title="复制 IP">复制</button>' +
            "</div>"
          );
        })
        .join("");
      return (
        '<section class="panel" style="--accent:' + ln.accent + ';">' +
        '<div class="panel-head">' +
        '<span class="panel-title"><i class="dot" style="background:' + ln.accent + ';"></i>' + ln.label + "</span>" +
        '<span class="panel-count">' + ln.ips.length + " 个节点</span>" +
        '<button class="copy-line-btn" data-line="' + ln.label + '">复制本线路</button>' +
        "</div>" +
        '<div class="ip-list">' + rows + "</div>" +
        "</section>"
      );
    })
    .join("");
  const total = data.lines.reduce(function (n, ln) { return n + ln.ips.length; }, 0);
  const statCards = data.lines
    .map(function (ln) {
      return (
        '<div class="stat-card" style="--accent:' + ln.accent + ';">' +
        '<div class="stat-num">' + ln.ips.length + "</div>" +
        '<div class="stat-label">' + ln.label + "</div>" +
        "</div>"
      );
    })
    .join("");
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>CF 优选 IP · 实时节点</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>⚡</text></svg>">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { min-height:100%; }
  body {
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
    background:#f0f4ff; color:#1a1d26; line-height:1.6;
    background-image:
      radial-gradient(1000px 600px at 80% -10%, rgba(59,130,246,0.12), transparent 60%),
      radial-gradient(800px 500px at -10% 30%, rgba(6,182,212,0.10), transparent 55%),
      radial-gradient(700px 700px at 50% 120%, rgba(139,92,246,0.08), transparent 60%);
    background-attachment:fixed;
  }
  .grid-bg {
    position:fixed; inset:0; z-index:-1; pointer-events:none;
    background-image:
      linear-gradient(rgba(59,130,246,0.04) 1px, transparent 1px),
      linear-gradient(90deg, rgba(59,130,246,0.04) 1px, transparent 1px);
    background-size:40px 40px;
    mask-image:radial-gradient(circle at 50% 20%, #000 0%, transparent 75%);
    -webkit-mask-image:radial-gradient(circle at 50% 20%, #000 0%, transparent 75%);
  }
  .wrap { max-width:960px; margin:0 auto; padding:32px 20px 60px; }

  /* ===== Header ===== */
  header.top {
    display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap;
    padding:16px 22px; margin-bottom:24px;
    background:rgba(255,255,255,0.82); border:1px solid rgba(59,130,246,0.12); border-radius:18px;
    box-shadow:0 8px 32px rgba(59,130,246,0.10);
    backdrop-filter:blur(12px);
  }
  .brand { display:flex; align-items:center; gap:14px; }
  .brand-logo {
    width:48px; height:48px; border-radius:14px; flex:0 0 auto;
    display:flex; align-items:center; justify-content:center; font-size:26px;
    background:linear-gradient(135deg,#3b82f6,#06b6d4);
    box-shadow:0 6px 20px rgba(59,130,246,0.35);
    animation:pulse 3s ease-in-out infinite;
  }
  @keyframes pulse {
    0%,100% { box-shadow:0 6px 20px rgba(59,130,246,0.35); }
    50% { box-shadow:0 6px 28px rgba(6,182,212,0.45); }
  }
  .brand h1 {
    font-size:20px; font-weight:800; letter-spacing:.5px;
    background:linear-gradient(135deg,#3b82f6,#06b6d4);
    -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text;
  }
  .brand p { font-size:12px; color:#64748b; margin-top:2px; }
  .status-badge {
    display:inline-flex; align-items:center; gap:7px;
    padding:7px 16px; border-radius:20px; font-size:13px; font-weight:600;
    background:rgba(16,185,129,0.10); color:#059669; border:1px solid rgba(16,185,129,0.25);
  }
  .status-dot {
    width:8px; height:8px; border-radius:50%; background:#10b981;
    box-shadow:0 0 0 0 rgba(16,185,129,0.5); animation:ripple 2s infinite;
  }
  @keyframes ripple {
    0% { box-shadow:0 0 0 0 rgba(16,185,129,0.5); }
    70% { box-shadow:0 0 0 8px rgba(16,185,129,0); }
    100% { box-shadow:0 0 0 0 rgba(16,185,129,0); }
  }
  .actions { display:flex; gap:10px; }

  /* ===== Buttons ===== */
  .btn {
    appearance:none; cursor:pointer; border:1px solid rgba(59,130,246,0.20);
    background:#fff; color:#1e293b;
    padding:9px 18px; border-radius:10px; font-size:13px; font-weight:600;
    transition:all .15s ease; display:inline-flex; align-items:center; gap:6px;
  }
  .btn:hover { background:#f0f7ff; border-color:rgba(59,130,246,0.35); }
  .btn.primary {
    background:linear-gradient(135deg,#3b82f6,#06b6d4); border-color:transparent; color:#fff;
    box-shadow:0 4px 14px rgba(59,130,246,0.30);
  }
  .btn.primary:hover { filter:brightness(1.08); box-shadow:0 6px 20px rgba(6,182,212,0.35); }
  .btn:active { transform:translateY(1px); }

  /* ===== Hero ===== */
  .hero {
    text-align:center; padding:28px 20px 24px; margin-bottom:24px;
    background:rgba(255,255,255,0.75); border:1px solid rgba(59,130,246,0.10); border-radius:20px;
    box-shadow:0 4px 24px rgba(59,130,246,0.08); backdrop-filter:blur(8px);
  }
  .hero-icon { font-size:42px; margin-bottom:8px; display:inline-block; animation:float 4s ease-in-out infinite; }
  @keyframes float { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-5px); } }
  .hero h2 { font-size:24px; font-weight:800; margin-bottom:6px; color:#0f172a; }
  .hero p { font-size:13px; color:#64748b; max-width:520px; margin:0 auto; }

  /* ===== Stats ===== */
  .stats { display:flex; gap:14px; flex-wrap:wrap; margin-bottom:24px; }
  .stat-card {
    flex:1 1 120px; min-width:0; padding:18px; border-radius:14px;
    background:rgba(255,255,255,0.88); border:1px solid rgba(59,130,246,0.10);
    position:relative; overflow:hidden; transition:all .2s ease;
  }
  .stat-card::before {
    content:""; position:absolute; top:0; left:0; right:0; height:3px;
    background:linear-gradient(90deg,var(--accent),rgba(59,130,246,0.3));
  }
  .stat-card:hover { transform:translateY(-2px); box-shadow:0 8px 24px rgba(59,130,246,0.12); }
  .stat-card.total { --accent:#3b82f6; }
  .stat-num { font-size:30px; font-weight:800; color:var(--accent); line-height:1.1; }
  .stat-label { font-size:13px; color:#64748b; margin-top:4px; }

  /* ===== Panels ===== */
  .panel {
    background:rgba(255,255,255,0.85); border:1px solid rgba(59,130,246,0.10);
    border-radius:16px; padding:18px 18px 14px; margin-bottom:16px;
    box-shadow:0 4px 16px rgba(59,130,246,0.06); backdrop-filter:blur(8px);
    transition:box-shadow .2s ease;
  }
  .panel:hover { box-shadow:0 6px 24px rgba(59,130,246,0.10); }
  .panel-head { display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px; }
  .panel-title { font-size:16px; font-weight:700; display:flex; align-items:center; gap:8px; color:#0f172a; }
  .dot { width:10px; height:10px; border-radius:50%; display:inline-block; box-shadow:0 0 8px currentColor; }
  .panel-count { font-size:12px; color:#64748b; background:rgba(59,130,246,0.06); padding:2px 10px; border-radius:8px; }
  .copy-line-btn {
    margin-left:auto; cursor:pointer; font-size:12px; font-weight:600; color:var(--accent);
    background:rgba(59,130,246,0.05); border:1px solid color-mix(in srgb, var(--accent) 40%, transparent);
    border-radius:8px; padding:6px 14px; transition:all .15s ease;
  }
  .copy-line-btn:hover { background:var(--accent); color:#fff; }

  /* ===== IP List ===== */
  .ip-list { display:flex; flex-wrap:wrap; gap:8px; }
  .ip-row {
    display:flex; align-items:center; gap:8px; width:calc(33.333% - 6px); min-width:0;
    background:#f8faff; border:1px solid rgba(59,130,246,0.10);
    border-radius:10px; padding:8px 12px; transition:all .15s ease;
  }
  .ip-row:hover { border-color:var(--accent); background:#f0f7ff; transform:translateY(-1px); }
  .ip-dot { width:6px; height:6px; border-radius:50%; flex:0 0 auto; }
  .ip { font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:13px; flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#1e293b; font-weight:500; }
  .copy-btn {
    flex:0 0 auto; cursor:pointer; font-size:11px; font-weight:600; color:#64748b;
    background:transparent; border:1px solid rgba(59,130,246,0.15); border-radius:6px; padding:3px 10px;
    transition:all .15s ease;
  }
  .copy-btn:hover { color:#fff; background:linear-gradient(135deg,#3b82f6,#06b6d4); border-color:transparent; }
  .copy-btn.ok { color:#fff; background:var(--accent); border-color:transparent; }

  footer { margin-top:28px; text-align:center; font-size:12px; color:#94a3b8; }
  footer .sep { margin:0 6px; }

  #toast {
    position:fixed; left:50%; bottom:34px; transform:translate(-50%,20px);
    background:linear-gradient(135deg,#1e293b,#0f172a); border:1px solid rgba(59,130,246,0.3);
    color:#fff; padding:10px 22px; border-radius:12px; font-size:13px; font-weight:500;
    opacity:0; pointer-events:none; transition:all .25s ease; z-index:99;
    box-shadow:0 8px 30px rgba(59,130,246,0.25);
  }
  #toast.show { opacity:1; transform:translate(-50%,0); }

  .meta-line { font-size:12px; color:#64748b; text-align:center; margin-top:10px; }
  .meta-line b { color:#3b82f6; font-weight:600; }

  .spinner {
    width:14px; height:14px; border:2px solid rgba(59,130,246,0.2); border-top-color:#3b82f6;
    border-radius:50%; display:inline-block; animation:spin .7s linear infinite; vertical-align:-2px;
  }
  @keyframes spin { to { transform:rotate(360deg); } }

  @media (max-width:760px) {
    .ip-row { width:calc(50% - 4px); }
    .actions .btn span.lbl { display:none; }
    .hero h2 { font-size:20px; }
  }
  @media (max-width:520px) {
    .ip-row { width:100%; }
    header.top { padding:14px 16px; }
    .brand h1 { font-size:17px; }
    .stats { gap:10px; }
    .stat-card { padding:14px; }
    .stat-num { font-size:24px; }
  }
</style>
</head>
<body>
<div class="grid-bg"></div>
<div class="wrap">
  <header class="top">
    <div class="brand">
      <div class="brand-logo">⚡</div>
      <div>
        <h1>CF 优选 IP</h1>
        <p>Cloudflare 优选节点实时查询</p>
      </div>
    </div>
    <div class="status-badge">
      <span class="status-dot"></span>
      实时更新中
    </div>
    <div class="actions">
      <button class="btn" id="refreshBtn"><span class="spinner" id="refreshSpin" style="display:none;"></span><span class="lbl">刷新数据</span></button>
      <button class="btn primary" id="copyAllBtn">⧉ <span class="lbl">复制全部</span></button>
    </div>
  </header>

  <div class="hero">
    <div class="hero-icon">🌐</div>
    <h2>优选节点，一键获取</h2>
    <p>实时采集电信、联通、移动三大运营商的 Cloudflare 优选 IP，支持单条复制、线路批量复制和一键全量复制。</p>
  </div>

  <div class="stats" id="stats">
    <div class="stat-card total"><div class="stat-num" id="statTotal">${total}</div><div class="stat-label">全部节点</div></div>
    ${statCards}
  </div>

  <div id="panels">${linesHtml}</div>

  <div class="meta-line" id="metaLine">数据抓取耗时 <b id="elapsed">${data.elapsed}</b>s · 生成于 <b id="timeStr">${data.timeStr}</b></div>

  <footer>
    CF 优选 IP · 每 12 个 / 线路 · 刷新自动获取最新测速节点
    <span class="sep">|</span> 仅供测试 Cloudflare 节点连通性使用
  </footer>
</div>

<div id="toast"></div>

<script>
(function () {
  var DATA = ${data.json};
  var fmt = function (ms) {
    var d = new Date(ms);
    function p(x) { return (x < 10 ? "0" : "") + x; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  };
  var toast = document.getElementById("toast");
  var toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 1600);
  }
  function copyText(txt, okMsg) {
    var done = function () { showToast(okMsg); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt, done); });
    } else {
      fallbackCopy(txt, done);
    }
  }
  function fallbackCopy(txt, done) {
    var ta = document.createElement("textarea");
    ta.value = txt;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    if (ta.select) { ta.select(); }
    if (ta.setSelectionRange) {
      try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
    }
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (ok) { done(); } else { showToast("复制失败，请手动选择文本"); }
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".copy-btn");
    if (btn && btn.dataset.ip) {
      copyText(btn.dataset.ip, "已复制 " + btn.dataset.ip);
      var old = btn.textContent;
      btn.textContent = "✓"; btn.classList.add("ok");
      setTimeout(function () { btn.textContent = old; btn.classList.remove("ok"); }, 900);
    }
  });
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".copy-line-btn");
    if (!btn) return;
    var label = btn.dataset.line;
    var line = null;
    for (var i = 0; i < DATA.lines.length; i++) if (DATA.lines[i].label === label) line = DATA.lines[i];
    if (!line) return;
    copyText(line.ips.join("\\n"), "已复制「" + label + "」全部 " + line.ips.length + " 个 IP");
  });
  document.getElementById("copyAllBtn").addEventListener("click", function () {
    var txt = [];
    for (var i = 0; i < DATA.lines.length; i++) {
      var ln = DATA.lines[i];
      for (var j = 0; j < ln.ips.length; j++) txt.push(ln.ips[j] + "#" + ln.label);
    }
    copyText(txt.join("\\n"), "已复制全部 " + txt.length + " 条");
  });
  function render(data) {
    DATA = data;
    var total = 0;
    var panels = "";
    for (var i = 0; i < data.lines.length; i++) {
      var ln = data.lines[i];
      total += ln.ips.length;
      var rows = "";
      for (var j = 0; j < ln.ips.length; j++) {
        rows += '<div class="ip-row"><span class="ip-dot" style="background:' + ln.accent + ';"></span><code class="ip">' + ln.ips[j] + '</code><button class="copy-btn" data-ip="' + ln.ips[j] + '">复制</button></div>';
      }
      panels += '<section class="panel" style="--accent:' + ln.accent + ';"><div class="panel-head"><span class="panel-title"><i class="dot" style="background:' + ln.accent + ';"></i>' + ln.label + '</span><span class="panel-count">' + ln.ips.length + ' 个节点</span><button class="copy-line-btn" data-line="' + ln.label + '">复制本线路</button></div><div class="ip-list">' + rows + '</div></section>';
    }
    document.getElementById("statTotal").textContent = total;
    document.getElementById("panels").innerHTML = panels;
    document.getElementById("elapsed").textContent = data.elapsed;
    document.getElementById("timeStr").textContent = data.timeStr;
    showToast("已更新为最新数据");
  }
  document.getElementById("refreshBtn").addEventListener("click", function () {
    var spin = document.getElementById("refreshSpin");
    spin.style.display = "inline-block";
    var btn = this; btn.disabled = true;
    fetch("?json=1", { headers: { "Accept": "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) throw new Error(d.error || "获取失败");
        render(d);
      })
      .catch(function (err) { showToast("刷新失败：" + err.message); })
      .finally(function () {
        spin.style.display = "none"; btn.disabled = false;
      });
  });
})();
</script>
</body>
</html>`;
}
// ============ 响应分发 ============
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const accept = request.headers.get("Accept") || "";
    const p = url.searchParams;
    const wantHtml = p.get("html") === "1" || (!p.get("raw") && accept.includes("text/html"));
    const wantJson = p.get("json") === "1";
    try {
      const t0 = Date.now();
      const results = await Promise.all(LINE_ENDPOINTS.map(fetchLine));
      const lines = [];
      for (const r of results) if (r) lines.push(r);
      const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
      if (lines.length === 0) {
        if (wantHtml) {
          return new Response(buildErrorPage("获取失败", "所有线路数据源均不可用，请稍后刷新重试。"), {
            status: 502,
            headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-store" },
          });
        }
        return new Response("获取失败", { status: 502, headers: PLAIN_HEADERS });
      }
      if (wantJson) {
        const now = new Date();
        const payload = {
          ok: true,
          elapsed: elapsed,
          time: now.toISOString(),
          timeStr: beijingStr(now),
          lines: lines,
        };
        return new Response(JSON.stringify(payload), {
          headers: { "Content-Type": "application/json; charset=UTF-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" },
        });
      }
      if (wantHtml) {
        const now = new Date();
        const data = {
          lines: lines,
          elapsed: elapsed,
          timeStr: beijingStr(now),
          json: JSON.stringify({ ok: true, elapsed: elapsed, time: now.toISOString(), timeStr: beijingStr(now), lines: lines }),
        };
        return new Response(buildPage(data), {
          headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-store" },
        });
      }
      const out = [];
      for (const ln of lines) for (const ip of ln.ips) out.push(ip + "#" + ln.label);
      return new Response(out.join("\n"), { headers: PLAIN_HEADERS });
    } catch (e) {
      return new Response("错误: " + e, { status: 500, headers: PLAIN_HEADERS });
    }
  },
};
function buildErrorPage(title, msg) {
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${title}</title></head>
<body style="margin:0;font-family:-apple-system,'PingFang SC',sans-serif;background:#f0f4ff;color:#1a1d26;display:flex;min-height:100vh;align-items:center;justify-content:center;">
  <div style="text-align:center;padding:24px;">
    <div style="font-size:40px;">⚠️</div>
    <h1 style="font-size:20px;margin:12px 0 8px;color:#0f172a;">${title}</h1>
    <p style="font-size:14px;color:#64748b;margin:0 0 18px;">${msg}</p>
    <button onclick="location.reload()" style="cursor:pointer;border:none;background:linear-gradient(135deg,#3b82f6,#06b6d4);color:#fff;padding:10px 24px;border-radius:10px;font-size:14px;font-weight:600;">重新加载</button>
  </div>
</body></html>`;
}
