# Folio

|                      |                         |
| -------------------- | ----------------------- |
| [English](README.md) | [简体中文](README.zh-CN.md) |

一款轻量、可自托管的个人记账应用。Folio 记录日常交易，支持多种数据源导入，并提供搜索、筛选、图表与自定义查询来可视化收支。它可以轻松运行在家用服务器、NAS 或树莓派上，提供桌面端与移动端界面并支持 PWA。

## 截图

以下桌面端截图都来自同一个演示账号，灌入了一个月的示例流水，覆盖现金、储蓄卡、三张信用卡和一个分期负债账户。移动端截图摄于一台系统语言为日语的 iPhone —— 所有界面在全部 6 种语言下都可用。

### 桌面端

**总览** —— 当月支出与收入、总资产／总负债／净资产、交易日历热力图、交易日历、支出分类排行与趋势。

![Folio 桌面端总览](docs/images/desktop-overview.png)

**负债页面（账户列表 → 总负债）** —— 按上期／本期账单分别显示未结清金额，汇总待还款卡片数量，并在每张卡片上显示还款状态徽标：红色 **已逾期 12 天** 与琥珀色 **剩 7 天／剩 1 天**。下方列出「装修分期」等负债账户。

![Folio 桌面端负债页面](docs/images/desktop-liabilities.png)

**信用卡列表** —— 汇总全部信用卡的未清余额与可用额度，每张卡显示相同的还款状态徽标以及各自的未清余额／可用额度。

![Folio 桌面端信用卡列表](docs/images/desktop-credit-cards.png)

### 移动端（iOS）

|                        添加交易                        |                        总览                        |                        交易列表                       |
| :------------------------------------------------: | :----------------------------------------------: | :-----------------------------------------------: |
| ![移动端添加交易](docs/images/mobile-add-transaction.jpg) |     ![移动端总览](docs/images/mobile-overview.jpg)    |  ![移动端交易列表](docs/images/mobile-transactions.jpg)  |
|                    **账户 — 卡片网格**                   |                    **账户 — 列表**                   |                     **分类支出图表**                    |
| ![移动端账户卡片网格](docs/images/mobile-accounts-grid.jpg) | ![移动端账户列表](docs/images/mobile-accounts-list.jpg) | ![移动端分类图表](docs/images/mobile-category-chart.jpg) |

## 主要特点

Folio 是基于 [ezBookkeeping](https://github.com/mayswind/ezbookkeeping) 的独立定制版本，fork 点为提交 `a92a1081`（2026-11-10）。以下是新增的主要特点，通用功能见下文。

### 信用卡

- **共享额度池** —— 一个信用卡账户作为共享额度容器，其下的子账户是各张实体卡。池内所有卡的已用额度汇总后计算剩余可用额度，并按各币种的池额度推导汇率完成跨币种换算。「实体卡」开关用于标记该账户是真实卡片还是仅作额度容器；本卡币种银行额度仅作记录参考，不参与额度计算。隐藏余额模式同样生效。
- **包含账单日当天交易** —— 可决定账单日当天发生的交易计入本期账单还是下期账单。该选择会同时作用于账单周期边界、日期范围筛选与统计，桌面端和移动端一致。
- **负债与还款状态** —— 独立的负债视图按上期／本期账单归集未结清金额，统计待还款卡片数，并在每张卡上以逾期（红色 **已逾期 N 天**）、临近到期（琥珀色 **剩 N 天**）或已结清显示状态；负债页与账户卡片一致。
- **卡片资料** —— 发卡银行名称、卡片名称、卡号后四位、持卡人姓名、有效期月份／年份，以及单独上传的卡面图片（独立文件存储，并提供清理未使用图片的接口）。附加字段收在「更多卡片信息」折叠区。
- **还款日规则** —— 支持「账单日后 N 天」或「每月固定日期」两种模式。
- **信用卡邮件通知** —— 账单日提醒、账单邮件（包含刚结束账单周期的全部交易）、还款日提醒（可设置提前天数）。每位用户可指定所在时区的通知时间与 15 分钟至 12 小时的检查间隔；每 15 分钟的定时任务负责计划投递并补发遗漏的通知。

### 自动化

- **每日记账日报推送飞书** —— 通过飞书自定义机器人 Webhook 把每日收支汇总推送到群聊。逐用户设置包含 Webhook、签名密钥（保存前用服务器密钥加密）、自定义关键字、发送时间与「发送测试消息」。每 15 分钟的定时任务在设定本地时间或其之后投递（最多延迟 15 分钟），并记录投递日志。

### AI 识别与消息机器人

- **LLM 文本自动入账接口** —— `POST /api/v1/llm/transactions/recognize_and_add_text.json` 把自由文本交给已配置的大模型识别，并在指定账户上自动创建交易；`recognize_text.json` 只返回识别结果、不落库。可选的显式金额、类型、分类与备注会覆盖模型结果或作为其缺省回退。
- **飞书／Lark 收据机器人** —— 自建飞书／Lark 应用通过 SDK 长连接接收事件（无需公网 HTTPS 回调）。在私聊里发送付款截图，机器人用图像大模型识别后自动入账并回复结果；可通过 `open_id` 白名单限制使用者。
- **现成的 iOS 快捷指令** —— [`shortcuts/Folio-Text.shortcut`](shortcuts/Folio-Text.shortcut)（分享文本或剪贴板）与 [`shortcuts/Folio-Screenshot-OCR.shortcut`](shortcuts/Folio-Screenshot-OCR.shortcut)（先截屏，用系统本地 OCR 识别文字，确认后只把文本提交给大模型以节省 token）。模板内为占位凭据，导入后需自行替换，操作见下文「iOS 快捷指令」。
- **自动入账标签** —— LLM 文本／图片接口和飞书机器人创建的交易会自动打上 **自动入账** 标签；该标签在首次使用时自动创建（无分组、排在末尾），之后直接复用。网页端 AI 识别预填也会带上同一标签，用户确认后保存的识别交易同样带标。
- **可配置的大模型提供商** —— 支持 `openai`、`openai_compatible`、`openai_responses_compatible`、`anthropic`、`anthropic_compatible`、`openrouter`、`ollama`、`lm_studio` 与 `google_ai`，文本识别、图像识别与 Insights Explorer 编程助手分别配置。只有同时配置了对应小节的 `llm_provider` 与 `[ai]` 开关时，相关 AI 路由才会注册；详见下文「配置大语言模型」。

### 界面

- **账户图标统一徽章** —— 账户卡片统一使用 40×40 圆形徽章，24px 图标 `contain` 等比居中，配主题色令牌；移除了覆盖整张卡片的大尺寸半透明水印。明暗主题共用同一套设计令牌。
- **移动端重设计** —— 移动端界面按 iOS 26 玻璃风格重构：悬浮胶囊导航、半透明卡片与控件，并提供专用的 Web Clip 布局。
- **洞察探索按钮显隐偏好** —— 可显示或隐藏桌面端导航栏的 Insights Explorer 入口（上游始终显示）。
- **Folio 品牌** —— 应用名、PWA 图标、导出文件名前缀、二进制／配置／数据库名与环境变量统一为 Folio；「关于」页面链接到 Folio 仓库。

### 安全

- **Argon2id 密码哈希** —— 新密码以 Argon2id 存储；旧版 PBKDF2 哈希仍可校验，已有账号可继续登录。
- **自动生成签名密钥** —— `[security] secret_key` 留空时，首次启动会在 `data/secret.key` 生成随机密钥。请把它与数据库一起备份；更换密钥会使令牌失效并丢失两步验证设置。

### 构建与部署

- 提供拉取式原地升级脚本 `deploy/folio-update.sh`、systemd 单元与 MySQL 初始化 SQL。
- CI 打包工作流；发布资源命名为 `folio-<版本>-<架构>.tar.gz`，使用不带 `v` 前缀的纯 semver 标签，避免与上游 `v*.*.*` 冲突。
- 构建脚本、Dockerfile 与 PWA 工具链针对改名后的发布产物做了相应调整。

### 上游基线

本 fork 固定在上游 a92a1081（2026-11-10）。上游之后的改动 —— MT940 的 ING :86: 结构化字段解析、QIF 带空格日期与 Beancount 导入修复、MCP 工具注解、下拉菜单／文本框样式调整及翻译更新 —— 尚未合并。这是版本差距，不是有意移除功能。

## 操作指南

以下是最常用配置的操作步骤。配置项从 `conf/folio.ini` 读取，也可以用 `FOLIO_<节名>_<键名>` 环境变量覆盖（例如 `FOLIO_LARK_BOT_ENABLED=true`）；修改配置后需要重启 `folio` 进程生效。

### 1. API 令牌

iOS 快捷指令和任何调用 Folio API 的脚本都需要它。

1. 在 `conf/folio.ini` 中启用 API 令牌并重启 Folio：
   ```ini
   [security]
   enable_api_token = true
   # 可选：限制允许使用 API 令牌的来源 IP（逗号分隔，支持 * 通配）
   api_token_allowed_remote_ips =
   ```
2. 在网页端进入 **设置 → 安全 → 令牌**（Settings → Security → Token），点击 **生成令牌**，令牌类型选择 **API 令牌**，有效期选择 **永不过期**。生成的令牌形如 `folio-ak-…`，只显示一次，请妥善保存。
3. 调用时在请求头中带上 `Authorization: Bearer folio-ak-…`，并带上 `X-Timezone-Name: Asia/Shanghai` 或 `X-Timezone-Offset: 480`。

查询快捷指令和 API 需要的账户数字 ID（即 `sourceAccountId`）：

```sh
curl -s \
  -H "Authorization: Bearer folio-ak-..." \
  -H "X-Timezone-Name: Asia/Shanghai" \
  "https://your-folio-host/api/v1/accounts/list.json" | python3 -m json.tool
```

返回的 `result` 数组中每项包含 `id` 与 `name`，使用其中的 `id`（如 `"3860638380568084480"`）。

### 2. 配置大语言模型（Google Gemini / Google AI Studio）

1. 在 [Google AI Studio](https://aistudio.google.com/apikey) 创建 API Key。
2. 编辑 `conf/folio.ini`：
   ```ini
   [ai]
   transaction_from_ai_text_recognition = true
   transaction_from_ai_image_recognition = true

   [llm_text_recognition]
   llm_provider = google_ai
   enable_thinking = off
   google_ai_api_key = AIza...
   google_ai_model_id = gemini-2.5-flash

   [llm_image_recognition]
   llm_provider = google_ai
   enable_thinking = off
   google_ai_api_key = AIza...
   google_ai_model_id = gemini-2.5-flash
   ```
3. 重启 Folio。

说明：

- `[llm_text_recognition]` 用于 `recognize_text.json` 与 `recognize_and_add_text.json`（文本 → 交易，iOS 快捷指令使用）。`[llm_image_recognition]` 用于 `recognize_receipt_image.json`、`recognize_and_add_receipt_image.json`（飞书机器人使用）以及界面里的图像识别。
- `enable_thinking = off` 让响应更快、更省 token。留空表示使用提供商默认值；支持推理强度的提供商也可设为 `low`／`medium`／`high`／`xhigh`。
- `google_ai_model_id` 可填该 Key 有权调用的任意模型，收据和短文本用 Gemini Flash 级别模型即可。同样的小节还支持 `openai`、`openai_compatible`、`anthropic`、`openrouter`、`ollama`、`lm_studio` 等提供商，分别填写各自的密钥与模型字段（详见 `conf/folio.ini` 注释）。
- `request_timeout` 默认 60000 毫秒，`proxy` 默认为 `system`；服务器需要代理才能访问模型服务时，在对应 LLM 小节内修改。
- 若缺少 `llm_provider` 或对应的 `[ai]` 开关，相关 API 路由不会注册，请求会得到 HTTP 404。
- 文本自动入账请求体：`text`（必填，不能为空）、`sourceAccountId`（**JSON 字符串**，必填，必须是可用账户）；可选 `sourceAmount`（大于 0 时覆盖模型识别金额）、`type`（`0` 由模型判断，`2` 收入，`3` 支出，`4` 转账）、`categoryId`（JSON 字符串，仅在模型未给出分类时作为回退）、`comment`（仅在模型未给出备注时作为回退）。模型给出的分类与备注优先；账户始终以请求为准。

手动测试：

```sh
curl -s -X POST "https://your-folio-host/api/v1/llm/transactions/recognize_and_add_text.json" \
  -H "Authorization: Bearer folio-ak-..." \
  -H "X-Timezone-Name: Asia/Shanghai" \
  -H "Content-Type: application/json" \
  -d '{"text":"午餐 星巴克 38 元","sourceAccountId":"3860638380568084480"}'
```

### 3. 飞书／Lark 机器人

在私聊里给机器人发送付款截图，Folio 用图像大模型识别并自动入账。使用前需先完成 `[ai] transaction_from_ai_image_recognition = true` 与可用的 `[llm_image_recognition]` 配置。

1. 在飞书开放平台（`https://open.feishu.cn`）或 Lark（`https://open.larksuite.com`）创建企业自建应用。
2. 添加 **机器人** 能力（应用能力 → 添加应用能力 → 机器人）。
3. 在 权限管理 → API 权限 中开通以下应用身份权限：
   - `im:message.p2p_msg:readonly` —— 读取用户发给机器人的单聊消息
   - `im:message:send_as_bot` —— 以应用的身份发消息
   - `im:resource` —— 获取消息中的图片资源
4. 先在 `conf/folio.ini` 中启用机器人并重启 Folio，**再**去保存事件订阅，因为保存长连接订阅方式时飞书会校验连接：
   ```ini
   [lark_bot]
   enabled = true
   # 中国飞书填 "feishu"，国际版 Lark 填 "lark"
   domain = feishu
   app_id = cli_xxxxxxxxxxxx
   app_secret = xxxxxxxxxxxx
   # 0 表示忽略；入账用户解析顺序：user_id（数字，大于 0 优先）、username、否则第一个活跃用户
   user_id = 0
   username = your_folio_login_name
   # 可选：逗号分隔的发送者 open_id 白名单，留空允许所有人
   allowed_open_ids =
   timezone = Asia/Shanghai
   ```
5. 回到开发者后台，进入 事件与回调 → 事件配置，订阅方式选择 **使用长连接接收事件**（无需公网 HTTPS 回调）并保存；再添加事件 `im.message.receive_v1`（接收消息）。
6. 在 版本管理与发布 创建版本并发布，确认你的飞书账号在应用的可用范围内。
7. 在飞书搜索该应用，进入私聊并发送交易截图（JPEG、PNG、GIF 或 WebP）。机器人会下载图片、识别并入账，然后回复入账结果或失败原因。图片大小上限为 `[ai] max_ai_recognition_picture_size`（默认 10 MiB）。
8. 可选白名单：先留空 `allowed_open_ids`，发一张图后在 `log/folio.log` 中找到 `received image message ... from open_id "ou_..."`，把该 `open_id`（多人用逗号分隔）填入 `allowed_open_ids` 并重启。

行为说明：群聊消息一律忽略（只处理私聊）；非图片消息会回复「请直接发送交易截图图片，我会自动识别并入账。」；不在白名单中的发送者消息会被忽略并记录日志。

### 4. iOS 快捷指令

[`shortcuts/`](shortcuts/) 目录提供两个现成的快捷指令：

| 文件                              | 触发方式                                        | 工作流程                                                 |
| ------------------------------- | ------------------------------------------- | ---------------------------------------------------- |
| `Folio-Text.shortcut`           | 从任意 App 分享文本给它，或复制文本后运行                     | 读取快捷指令输入；输入为空时改读剪贴板，然后把文本提交给文本自动入账接口                 |
| `Folio-Screenshot-OCR.shortcut` | 停留在付款／收据页面时运行（可绑定背面轻点、操作按钮、控制中心、Siri、主屏幕图标） | 自行截取当前屏幕，用苹果本地 OCR 提取文字并弹出确认框，确认后只把识别出的文本提交给文本自动入账接口 |

截屏版比把图片直接交给模型更省 token：苹果 OCR 在本地免费完成，只有文本会发给 Gemini。图片识别路径仍然可通过飞书机器人或 `recognize_and_add_receipt_image.json` 使用。

**导入与配置**

1. 先完成第 1、2 节：生成 API 令牌，并启用文本大模型（`transaction_from_ai_text_recognition = true`）。
2. 把快捷指令文件传到 iPhone（隔空投送、文件、iCloud 云盘或直接下载），点击后在「快捷指令」App 中添加。未签名的快捷指令需要先在 设置 → 快捷指令 中打开一次「允许不受信任的快捷指令」。
3. 在快捷指令中点击 `…` 编辑包含占位符的动作：
   - `YOUR_API_TOKEN` —— 位于 **获取 URL 内容** 动作的 `Authorization` 请求头（`Bearer YOUR_API_TOKEN`），替换为你的 `folio-ak-…` 令牌。
   - `YOUR_SOURCE_ACCOUNT_ID` —— 位于为 `accountId` 变量赋值的 **文本** 动作，替换为第 1 节查到的账户数字 ID。
   - URL `https://abig.us.ci/fo/api/v1/llm/transactions/recognize_and_add_text.json` —— 如果 Folio 部署在其他地址，修改主机与路径前缀；需要时同时修改 `X-Timezone-Name: Asia/Shanghai` 请求头。
4. JSON 请求体保持模板原样：`text`（输入文本或 OCR 结果）、`sourceAccountId`（上面改好的变量）、`sourceAmount: 0`、`categoryId: "0"`、`type: 0` —— 即账户由你固定，金额、分类、类型和备注交给模型识别。

**使用**

- 文本版：选中付款文本／通知 → 分享 → 选择 Folio 快捷指令（或复制文本后在主屏幕／小组件运行）。成功时弹出「Folio 记账」提示并显示入账结果，失败时弹出「Folio 记账失败」并显示服务端错误。
- 截屏版：打开付款详情或收据页面，**停留在该页面**触发快捷指令；在「Folio 截屏记账 · 确认文字」提示框中核对文字后点「好」。若没有识别到文字，会提示「没有从截屏里识别到任何文字，未提交入账。」

### 5. 每日记账日报推送到飞书群

1. 在目标飞书群里打开 设置 → 群机器人 → 添加机器人 → 自定义机器人，复制 Webhook 地址（`https://open.feishu.cn/open-apis/bot/v2/hook/...`），并至少配置一项安全设置：签名密钥（签名校验）或自定义关键词。
2. 在 Folio 网页端进入 **设置 → 基本设置 → 每日记账日报**，勾选 **启用日报推送**，填写 Webhook、签名密钥和／或自定义关键词（Folio 会自动在消息前加上 `[关键词]`），设置所在时区的日报发送时间，点击 **保存日报设置**，再用 **发送测试消息** 验证。
3. 投递由每 15 分钟的定时检查驱动：到达设定本地时间后的第一个检查点发送，因此最多可能延迟 15 分钟；遗漏的发送会重试并记录投递日志。

可选的服务器级回退配置（仅作用于列出的用户 ID，与网页端的逐用户设置互不影响），写在 `/etc/folio.env`：

```ini
FOLIO_DAILY_REPORT_ENABLE=true
FOLIO_DAILY_REPORT_WEBHOOK_URL=https://open.feishu.cn/open-apis/bot/v2/hook/xxx
FOLIO_DAILY_REPORT_SIGNING_SECRET=...
FOLIO_DAILY_REPORT_KEYWORD=...
FOLIO_DAILY_REPORT_UIDS=1
```


### 6. 信用卡账单与还款提醒邮件

1. 在 `conf/folio.ini` 中启用 SMTP 并重启：

   ```ini
   [mail]
   enable_smtp = true
   smtp_host = smtp.example.com:465
   smtp_user = you@example.com
   smtp_passwd = your-smtp-password
   from_address = Folio <folio@example.com>

   [cron]
   enable_credit_card_notification = true
   ```

2. 编辑每张信用卡账户（账户列表 → 编辑），在 **邮件通知** 中勾选需要的方式：**账单日提醒**、**账单邮件**（包含刚结束账单周期的全部交易）、**还款日提醒**，并选择 **通知时间**（按你自己的时区）。
3. 在 **设置 → 基本设置** 中选择 **信用卡通知检查间隔**（15 分钟至 12 小时）。请确保用户资料里的邮箱已验证，否则无法投递。

### 7. 部署、升级与迁移到新机器

**需要备份的内容**（路径相对 Folio 安装目录，通常是 `/opt/folio`）：

| 项目 | 路径 | 说明 |
| --- | --- | --- |
| 数据库（SQLite） | `data/folio.db`（或 `[database] db_path`） | 全部记账数据 |
| 数据库（MySQL/PostgreSQL） | `mysqldump … folio > folio.sql` | 或你惯用的备份工具 |
| 签名密钥 | `data/secret.key` | `[security] secret_key` 留空时自动生成；丢失或变更会使令牌、两步验证与已保存的 Webhook 密钥失效 |
| 配置 | `conf/folio.ini` | 数据库凭据、LLM 密钥、机器人凭据、`[security]` 设置 |
| 上传文件 | `storage/` | 交易图片、头像、卡面图片 |
| 日志 | `log/` | 可选，排查问题用 |

**迁移到新服务器**

1. 停止旧服务（`sudo systemctl stop folio`），把 `conf/folio.ini`、`data/`（数据库与 `secret.key`）和 `storage/` 复制到新主机。
2. 在新主机把发布包（`folio-<版本>-linux-<架构>.tar.gz`）解压到 `/opt/folio`，创建 `folio` 系统用户，把上面复制的文件还原到相同的相对路径，并安装服务单元：`sudo install -m 0644 deploy/folio.service /etc/systemd/system/folio.service`。
3. 执行 `sudo systemctl daemon-reload && sudo systemctl enable --now folio`，然后检查 `curl http://127.0.0.1:6060/healthz.json`（示例单元假设 nginx 反向代理到 6060 端口；若你的端口是 8080，调整 `[server]` 或服务单元）。原有 nginx 反向代理配置保持不变。
4. 只要 `conf/folio.ini`、数据库与 `secret.key` 未变，原有登录、API 令牌和快捷指令无需重新配置即可继续使用。迁移后请复查飞书机器人与日报，因为它们依赖服务器访问飞书的外网连通性。

**原地升级**

```sh
sudo install -m 0755 deploy/folio-update.sh /usr/local/sbin/folio-update.sh
sudo install -m 0600 deploy/folio-update.env.example /etc/folio-update.env
# 编辑 /etc/folio-update.env：GITHUB_TOKEN（仅私有仓库需要）、DB_BACKUP_CMD、路径
sudo folio-update.sh --check      # 只读检查：打印所有解析后的路径，不做任何修改
sudo folio-update.sh --check-db   # 只测试数据库导出，不触碰服务
sudo folio-update.sh latest       # 或指定标签，例如 1.6.1
sudo folio-update.sh --rollback   # 回滚到最近一次应用备份
```

升级脚本只替换二进制、`public/`、`templates/` 与 `LICENSE`，绝不触碰 `conf/`、`data/`、`storage/` 与 `log/`。它在停止服务前备份并校验数据库导出，服务启动失败或健康探测失败时会自动回滚。MySQL 备份账号需要 `deploy/folio-update.env.example` 中说明的最小权限；mysqldump 关于 `column_masking_policy` 的无害告警会被容忍。发布标签是纯数字版本号，`.github/workflows/deploy-package.yml` 只对这类标签触发 —— 推送 `main` 不会发包。

**排查速查**

- *飞书机器人不回消息*：确认 `enabled = true` 且已发布应用版本；机器人与你都在应用可用范围内；长连接事件订阅是在 Folio 启用机器人并启动之后保存的；已订阅 `im.message.receive_v1`；`timezone`、`username`／`user_id` 能解析到真实 Folio 用户；查看 `log/folio.log` 中的 `[larkbot]` 日志。
- *快捷指令提示失败*：API 令牌有效且 `enable_api_token = true`；`sourceAccountId` 已替换为真实账户 ID；`transaction_from_ai_text_recognition = true` 且 `[llm_text_recognition] llm_provider` 已配置（否则 404）；文本为空会被拒绝；以弹窗或服务端日志中的具体错误为准。
- *没有收到每日日报*：Webhook、签名密钥／关键词与群机器人的安全设置匹配；在设置卡片里点一次发送测试消息；发送时间按报表时区计算且由 15 分钟定时任务触发；查看投递日志。
- *没有收到信用卡邮件*：`[mail] enable_smtp = true` 且 SMTP 可用；账户级「邮件通知」已勾选；用户邮箱存在且已验证；`[cron] enable_credit_card_notification = true`。

## 功能

- **自托管与隐私** —— 数据留在自己的服务器上
- **轻量** —— 支持 SQLite、MySQL、PostgreSQL，资源占用小
- **跨平台** —— Windows、macOS、Linux、FreeBSD；x86、amd64 与 ARM
- **桌面端 + 移动端** —— PWA 安装、深色模式、可自定义总览布局
- **记账** —— 两级账户与分类、图片附件、地图、计划交易、高级筛选
- **导入导出** —— CSV、Excel、OFX、QFX、QIF、IIF、Camt.052/053、MT940、GnuCash、Firefly III、Beancount 等；自定义列映射、规则与脚本
- **本地化** —— 6 种语言、多币种、多种汇率来源、多时区、自定义日期与数字格式
- **安全** —— 两步验证、OIDC 外部登录、登录限速、应用锁（PIN / WebAuthn）
- **自动化** —— 每日记账日报、信用卡账单与还款提醒、飞书 / SMTP 通知、LLM 识别、MCP 与 API 工具

## 从源码构建

需要 Go、GCC（SQLite 用）、Node.js 和 npm。

```sh
# 前端 + 后端构建
./build.sh all

# 发布包（生成 folio-<版本>-<架构>.tar.gz）
./build.sh package --release -o folio.tar.gz

# Docker 镜像
./build.sh docker
```

Windows 下对应 `build.bat` 和 `build.ps1`。

构建成功后，前端产物写入 `dist/`，后端可执行文件为 `folio`（Windows 下为 `folio.exe`）。

## 运行

```sh
./folio server run
```

默认监听 8080 端口：`http://{你的主机地址}:8080/`。

配置文件位于 `conf/folio.ini`。本地开发时复制为 `conf/folio.local.ini` 后运行：

```sh
go run folio.go server run --conf-path=conf/folio.local.ini
```

所有配置项都可以用 `FOLIO_<节名>_<键名>` 环境变量覆盖，`FOLIO_WORK_DIR` 可以整体迁移 data／log／storage 目录。

### Docker

```sh
docker run -p8080:8080 -v /path/to/data:/folio/data folio:local
```

为 `data/`、`log/`、`storage/` 挂载持久化卷，保证容器重建后数据不丢。

## 部署辅助工具

`deploy/folio-update.sh` 可对 systemd 安装执行拉取式原地升级。它只替换后端二进制、`public/`、`templates/` 和 `LICENSE`，不会覆盖真实配置、数据库或日志。目录约定见 `deploy/folio-update.env.example` 和 `deploy/folio.service`，完整步骤见上文第 7 节。

发布标签使用不带 `v` 前缀的纯 semver（`1.0.3`），避免与上游 `v*.*.*` 发布流程冲突。标签同时作为二进制与网页界面显示的版本号，发布资源命名为 `folio-<标签>-linux-<架构>.tar.gz`。

## 许可证

MIT。本项目是基于 MIT 许可的 ezBookkeeping 的独立定制版本；原始版权声明与第三方许可文本保留在 [LICENSE](LICENSE) 和 `third-party-dependencies.json` 中，并同时展示在应用的「关于」对话框里。

**第三方弱著佐权声明：**交易图片上传所用的可选 HEIC/HEIF 解码器 [heic-to 1.6.7](https://github.com/hoppergee/heic-to)（内嵌 libheif 与 libde265）采用 **GNU 较宽松通用公共许可证第 3 版或更高版本（LGPL-3.0-or-later）**，并非 MIT。它以未经修改的独立懒加载 JavaScript chunk 形式分发；Folio 自身源码仍为 MIT。GPL-3.0 与 LGPL-3.0 许可证全文、上游许可声明以及完整合规声明（含替换解码器的方法）位于 [`public/licenses/`](public/licenses/)，会随 `dist/licenses/` 进入每个发布包、Docker 镜像与自托管部署；对应版权声明也会显示在「关于」对话框中。

如需构建**完全不含 LGPL 代码**的产物，执行 `FOLIO_HEIC_DECODER=none npm run build`。该构建下 HEIC 上传仅在浏览器原生支持 HEIC 解码时可用（例如 iOS/macOS 的 Safari），其他浏览器会显示明确的错误提示。HEVC/H.265 专利与著作权许可是两回事，详见 `public/licenses/NOTICE.txt` 中的专利说明。
