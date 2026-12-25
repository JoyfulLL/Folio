# Folio

[English](README.md) | [简体中文](README.zh-CN.md)

A lightweight, self-hosted personal finance app. Folio records daily transactions, imports data from many sources, and lets you search, filter and visualise spending with built-in charts and custom queries. It runs comfortably on a home server, NAS or Raspberry Pi, and ships tailored desktop and mobile interfaces with PWA support.

## Screenshots

All desktop screenshots come from the same demo account filled with a month of sample transactions across cash, bank accounts, three credit cards and a loan account. The mobile screenshots were taken on an iPhone whose system language is Japanese — every layout is available in all 6 languages.

### Desktop

**Overview** — month spending and income, total assets / liabilities / net worth, spending heatmap, transaction calendar, category ranking and trends.

![Folio desktop overview](docs/images/desktop-overview.png)

**Liabilities page (账户列表 → 总负债)** — unsettled amounts split by last statement and current statement, a summary of how many cards are due, and per-card repayment badges: red **已逾期 12 天** (overdue by 12 days) and amber **剩 7 天 / 剩 1 天** (due in N days). Liability accounts such as the instalment loan are listed underneath.

![Folio desktop liabilities page](docs/images/desktop-liabilities.png)

**Credit cards list** — the aggregated unsettled balance and available credit for all cards, with the same repayment status badge and per-card balance / available credit on each card.

![Folio desktop credit cards list](docs/images/desktop-credit-cards.png)

### Mobile (iOS)

| Add transaction | Overview | Transactions |
| :---: | :---: | :---: |
| <img src="docs/images/mobile-add-transaction.jpg" width="230" alt="Mobile add transaction"> | <img src="docs/images/mobile-overview.jpg" width="230" alt="Mobile overview"> | <img src="docs/images/mobile-transactions.jpg" width="230" alt="Mobile transaction list"> |
| **Accounts — card grid** | **Accounts — list** | **Spending by category** |
| <img src="docs/images/mobile-accounts-grid.jpg" width="230" alt="Mobile accounts card grid"> | <img src="docs/images/mobile-accounts-list.jpg" width="230" alt="Mobile accounts list"> | <img src="docs/images/mobile-category-chart.jpg" width="230" alt="Mobile category chart"> |

## Highlights

Folio is an independent custom build forked from [ezBookkeeping](https://github.com/mayswind/ezbookkeeping) at commit `a92a1081` (2026-11-10). The highlights below are what it adds; general features follow.

### Credit cards

- **Shared credit-limit pools** — one credit-card account acts as a shared-limit container and its sub-accounts are the individual cards. Used amounts across every card in the pool are aggregated to compute the remaining credit, with cross-currency conversion derived from the per-currency pool limits. The *Physical Card* switch marks whether an account is a real card or only a limit container; the per-card bank limit is stored for reference and does not drive the calculation. Hidden-balance mode is respected.
- **Statement-date transaction toggle** — choose whether transactions made *on* the statement date belong to the current billing cycle or the next one. The choice propagates through billing-cycle boundaries, date-range filters and statistics, on both desktop and mobile.
- **Liabilities & repayment status** — a dedicated liabilities view groups unsettled amounts by last/current statement, counts cards waiting for repayment, and shows each card's state as overdue (red **已逾期 N 天**), due soon (amber **剩 N 天**) or settled, on both the liabilities page and the account cards.
- **Card profiles** — bank name, card name, last four digits, cardholder name, expiration month/year, and an uploaded card picture stored as a separate file (with an endpoint that purges unused pictures). Extra fields are tucked into an expandable *Advanced Card Details* section.
- **Repayment-date rules** — either "N days after the statement date" or a fixed day each month.
- **Credit-card email notifications** — statement-date reminders, a statement email containing every transaction of the billing cycle that just ended, and repayment reminders with a configurable number of days in advance. Each user picks a notification time in their own timezone and a check interval from 15 minutes to 12 hours; a 15-minute cron job plans deliveries and catches up on missed ones.

### Automation

- **Daily transaction reports to Feishu** — push a daily income/expense summary to a Feishu group through a custom bot webhook. Per-user settings cover the webhook, signing secret (encrypted with the server secret key before storage), custom keyword, send time, and a "send test message" action. A 15-minute cron job delivers at or after the configured local time (up to 15 minutes late) and records a delivery log.

### AI recognition & messaging

- **LLM text auto-add API** — `POST /api/v1/llm/transactions/recognize_and_add_text.json` sends free-form text to a configured LLM and creates the resulting transaction on a chosen account; `recognize_text.json` returns the parsed result without saving anything. Optional explicit amount, type, category and comment either override or act as fallback for the model's output.
- **Lark / Feishu receipt bot** — a self-built Feishu/Lark app connects through the SDK's long connection (no public HTTPS callback needed). Send a payment screenshot to the bot in a private chat and it recognises the receipt with the image LLM and adds the transaction, then replies with the result. An optional `open_id` whitelist restricts who may use it.
- **Ready-made iOS Shortcuts** — [`shortcuts/Folio-Text.shortcut`](shortcuts/Folio-Text.shortcut) (shared text or clipboard) and [`shortcuts/Folio-Screenshot-OCR.shortcut`](shortcuts/Folio-Screenshot-OCR.shortcut) (takes a screenshot, runs Apple's on-device OCR, confirms the text, then submits only text to save tokens). Both ship with placeholder credentials that you replace after importing; see [iOS Shortcuts](#4-ios-shortcuts) below.
- **Auto-added tag** — transactions created by the LLM text/image endpoints and the Feishu bot are tagged **自动入账** (auto-added); the tag is created automatically on first use (ungrouped, at the end of the list) and reused afterwards. In-app AI recognition previews prefill the same tag so manually confirmed AI-filled transactions carry it too.
- **Configurable LLM providers** — `openai`, `openai_compatible`, `openai_responses_compatible`, `anthropic`, `anthropic_compatible`, `openrouter`, `ollama`, `lm_studio` and `google_ai`, configured separately for text recognition, image recognition and the Insights Explorer coding assistant. AI routes are registered only when both the section's `llm_provider` and the matching `[ai]` switch are enabled; see [Configure an LLM](#2-configure-an-llm-google-gemini--google-ai-studio).

### Interface

- **Uniform account icon badges** — account cards use a single 40×40 circular badge with a 24px `contain`-fitted icon and theme-aware tint tokens, replacing the large translucent card watermarks. Light and dark themes share the same design tokens.
- **Mobile redesign** — the mobile UI was rebuilt with an iOS 26 glass look: floating pill navigation, translucent cards and controls, and a dedicated Web Clip layout.
- **Insights Explorer visibility preference** — show or hide the Insights Explorer entry in the desktop navbar (upstream always shows it).
- **Folio branding** — app name, PWA icons, export filename prefixes, binary/config/database names and environment variables all use *Folio*; the About screens link to the Folio repository.

### Security

- **Argon2id password hashing** — new passwords are stored as Argon2id hashes; legacy PBKDF2 hashes still verify so existing accounts keep working.
- **Auto-generated signing key** — if `[security] secret_key` is left empty, a random key is generated into `data/secret.key` on first start. Back that file up with the database; changing the key invalidates tokens and 2FA settings.

### Build & deployment

- Pull-based in-place upgrade script (`deploy/folio-update.sh`), a systemd unit and MySQL bootstrap SQL.
- CI packaging workflow; release assets named `folio-<version>-<arch>.tar.gz` with plain semver tags that do not collide with upstream `v*.*.*` tags.
- Build scripts, Dockerfile and PWA tooling adjusted for the renamed release artifacts.

### Upstream baseline

The fork is pinned to upstream `a92a1081` (2026-11-10). Later upstream work — MT940 ING `:86:` field parsing, QIF padded-date and Beancount import fixes, MCP tool annotations, dropdown/textarea polish and translation updates — has not been merged yet. This is a version gap, not an intentional feature removal.

## Operations guide

Short recipes for everything that needs configuration. Settings are read from `conf/folio.ini` or overridden with `FOLIO_<SECTION>_<KEY>` environment variables (for example `FOLIO_LARK_BOT_ENABLED=true`), and config changes take effect after restarting the `folio` process.

### 1. API token

Needed by the iOS shortcuts and any script that calls Folio's API.

1. Enable API tokens in `conf/folio.ini` and restart Folio:

   ```ini
   [security]
   enable_api_token = true
   # Optional: restrict which remote IPs may use API tokens (comma separated, * wildcards allowed)
   api_token_allowed_remote_ips =
   ```

2. In the web UI open **Settings → Security → Token** (`设置 → 安全 → 令牌`), click **Generate Token** (`生成令牌`), choose **API Token** and **No Expiration** (`永不过期`). The token looks like `folio-ak-…` and is shown only once — store it safely.
3. Send it as `Authorization: Bearer folio-ak-…`, together with either `X-Timezone-Name: Asia/Shanghai` or `X-Timezone-Offset: 480`.

To find the numeric account ID used as `sourceAccountId` by the shortcuts and the API:

```sh
curl -s \
  -H "Authorization: Bearer folio-ak-..." \
  -H "X-Timezone-Name: Asia/Shanghai" \
  "https://your-folio-host/api/v1/accounts/list.json" | python3 -m json.tool
```

Every entry in `result` has `id` and `name`; use `id` (a numeric string such as `"3860638380568084480"`).

### 2. Configure an LLM (Google Gemini / Google AI Studio)

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Edit `conf/folio.ini`:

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

3. Restart Folio.

Notes:

- `[llm_text_recognition]` powers `recognize_text.json` and `recognize_and_add_text.json` (text → transaction, used by the iOS shortcuts). `[llm_image_recognition]` powers `recognize_receipt_image.json`, `recognize_and_add_receipt_image.json` (used by the Feishu bot) and image recognition in the UI.
- `enable_thinking = off` keeps replies fast and cheap. Leave it blank to use the provider default, or set `low` / `medium` / `high` / `xhigh` on providers that support reasoning effort.
- `google_ai_model_id` can be any model your key is allowed to call; a Gemini Flash-class model is a good default for receipts and short text. The same sections also accept `openai`, `openai_compatible`, `anthropic`, `openrouter`, `ollama`, `lm_studio` and others with their own key/model fields (see the comments in `conf/folio.ini`).
- `request_timeout` defaults to 60000 ms and `proxy` defaults to `system`; change them inside the LLM section if the server needs a proxy to reach the provider.
- If either `llm_provider` or the matching `[ai]` flag is missing, the corresponding API routes are not registered at all and return HTTP 404.
- Text auto-add request body: `text` (required, non-empty), `sourceAccountId` (**JSON string**, required, must be a usable account), optional `sourceAmount` (override when > 0), `type` (`0` let the model decide, `2` income, `3` expense, `4` transfer), `categoryId` (JSON string, fallback only when the model returns none), `comment` (fallback only). The model's category and comment win when present; the account always comes from the request.

Manual test:

```sh
curl -s -X POST "https://your-folio-host/api/v1/llm/transactions/recognize_and_add_text.json" \
  -H "Authorization: Bearer folio-ak-..." \
  -H "X-Timezone-Name: Asia/Shanghai" \
  -H "Content-Type: application/json" \
  -d '{"text":"午餐 星巴克 38 元","sourceAccountId":"3860638380568084480"}'
```

### 3. Feishu / Lark bot

Send a payment screenshot to the bot in a private chat, and Folio recognises it with the image LLM and creates the transaction. The bot needs `[ai] transaction_from_ai_image_recognition = true` and a working `[llm_image_recognition]` section first.

1. Create a self-built app on the Feishu Open Platform (`https://open.feishu.cn`) or Lark (`https://open.larksuite.com`).
2. Add the **Bot** capability (应用能力 → 添加应用能力 → 机器人).
3. Under permissions (权限管理 → API 权限), add these app-identity scopes:
   - `im:message.p2p_msg:readonly` — read private messages sent to the bot
   - `im:message:send_as_bot` — reply as the app
   - `im:resource` — download images from messages
4. In `conf/folio.ini` enable the bot and restart Folio **before** saving the event subscription, because Feishu verifies the long connection when you save:

   ```ini
   [lark_bot]
   enabled = true
   # "feishu" for Feishu (China), "lark" for Lark (international)
   domain = feishu
   app_id = cli_xxxxxxxxxxxx
   app_secret = xxxxxxxxxxxx
   # 0 = ignore; otherwise resolves the Folio user receiving transactions:
   # user_id (numeric) wins when > 0, then username, then the first active user
   user_id = 0
   username = your_folio_login_name
   # Optional comma-separated sender open_id whitelist; blank allows everyone
   allowed_open_ids =
   timezone = Asia/Shanghai
   ```

5. Back in the developer console, open 事件与回调 → 事件配置, choose **使用长连接接收事件** (receive events via long connection — no public HTTPS callback needed), save, then add the event `im.message.receive_v1` (接收消息).
6. Create a version and publish the app (版本管理与发布); make sure your Feishu account is inside the app's availability scope.
7. In Feishu search the app, start a private chat and send a transaction screenshot (JPEG, PNG, GIF or WebP). The bot downloads it, recognises it and replies with the created transaction (or a failure reason). The image size limit is `[ai] max_ai_recognition_picture_size` (default 10 MiB).
8. Optional whitelist: leave `allowed_open_ids` blank at first, send one image, then look in `log/folio.log` for `received image message ... from open_id "ou_..."`. Put that `open_id` (comma separated for several users) into `allowed_open_ids` and restart.

Behaviour worth knowing: messages in group chats are ignored (private chat only); non-image messages get the reply `请直接发送交易截图图片，我会自动识别并入账。`; messages from senders outside the whitelist are ignored and logged.

### 4. iOS Shortcuts

Two ready-made shortcuts live in [`shortcuts/`](shortcuts/):

| File | Trigger | How it works |
| --- | --- | --- |
| `Folio-Text.shortcut` | Share text to it from any app, or run it after copying text | Takes the shortcut input; if the input is empty it reads the clipboard, then posts the text to the text auto-add API |
| `Folio-Screenshot-OCR.shortcut` | Run it while the payment / receipt screen is on display (Back Tap, Action Button, Control Center, Siri, Home Screen) | Takes a screenshot, extracts text on-device with Apple's OCR, shows a confirmation alert, then posts only the recognised text to the text auto-add API |

The screenshot shortcut is cheaper in tokens than sending the picture to the model: Apple's OCR is local and free, and only text reaches Gemini. The image path is still available through the Feishu bot or `recognize_and_add_receipt_image.json`.

**Import and configure**

1. First complete sections 1 and 2: an API token, and the text LLM enabled with `transaction_from_ai_text_recognition = true`.
2. Get the shortcut file onto the iPhone (AirDrop, Files, iCloud Drive or download) and tap it to add it in the Shortcuts app. Unsigned shortcuts require enabling *Allow Untrusted Shortcuts* (设置 → 快捷指令 → 允许不受信任的快捷指令) once.
3. Open the shortcut → `…` → edit the actions that contain the placeholders:
   - `YOUR_API_TOKEN` — in the **Get Contents of URL** action's `Authorization` header (`Bearer YOUR_API_TOKEN`); replace with your `folio-ak-…` token.
   - `YOUR_SOURCE_ACCOUNT_ID` — in the **Text** action feeding the `accountId` variable; replace with the numeric account ID from section 1.
   - URL `https://abig.us.ci/fo/api/v1/llm/transactions/recognize_and_add_text.json` — change the host/path if your Folio is deployed elsewhere, and adjust the `X-Timezone-Name: Asia/Shanghai` header if needed.
4. Keep the JSON body as shipped: `text` (input text or OCR output), `sourceAccountId` (the edited variable), `sourceAmount: 0`, `categoryId: "0"`, `type: 0` — meaning the account is fixed while amount, category, type and comment come from the model.

**Use**

- Text: select the payment text/notification → Share → the Folio shortcut (or copy it to the clipboard and run the shortcut from the Home Screen/Widget). A "Folio 记账" alert shows the created transaction, or "Folio 记账失败" with the server error.
- Screenshot: open the payment detail or receipt page, trigger the shortcut without leaving that screen; confirm the recognised text in the "Folio 截屏记账 · 确认文字" alert and tap 好. If nothing was recognised it alerts "没有从截屏里识别到任何文字，未提交入账。"

### 5. Daily report to a Feishu group

1. In the target Feishu group open 设置 → 群机器人 → 添加机器人 → 自定义机器人, copy the webhook URL (`https://open.feishu.cn/open-apis/bot/v2/hook/...`) and configure at least one security option: a signing secret (签名校验) or a custom keyword (自定义关键词).
2. In Folio open **Settings → Basic Settings → Daily Transaction Report** (`设置 → 基本设置 → 每日记账日报`), enable **Enable Daily Report** (`启用日报推送`), fill in the webhook, the signing secret and/or the custom keyword (Folio automatically prepends `[keyword]` to the message), set the send time in your timezone, then **Save** and **Send Test Message**.
3. Delivery runs on a 15-minute cron check: the report is sent at the first check at or after your chosen local time, so it can arrive up to 15 minutes late; missed sends are retried and logged.

Optional server-wide fallback (only for the listed user IDs, per-user settings above work independently) via `/etc/folio.env`:

```ini
FOLIO_DAILY_REPORT_ENABLE=true
FOLIO_DAILY_REPORT_WEBHOOK_URL=https://open.feishu.cn/open-apis/bot/v2/hook/xxx
FOLIO_DAILY_REPORT_SIGNING_SECRET=...
FOLIO_DAILY_REPORT_KEYWORD=...
FOLIO_DAILY_REPORT_UIDS=1
```

### 6. Credit-card reminders and statements by email

1. Enable SMTP in `conf/folio.ini` and restart:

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

2. Edit each credit-card account (`账户列表` → edit) and tick the wanted options under **Email Notifications** (`邮件通知`): **Statement Date Reminder** (`账单日提醒`), **Statement Email** (`账单邮件`, includes every transaction of the billing cycle that just ended) and **Repayment Date Reminder** (`还款日提醒`), and pick a **Notification Time** (`通知时间`, in your own timezone).
3. In **Settings → Basic Settings** choose the **Credit Card Notification Check Interval** (`信用卡通知检查间隔`, 15 minutes to 12 hours). Keep a verified email address on your user profile, otherwise nothing can be delivered.

### 7. Deploy, upgrade and move to a new machine

**What to back up** (all paths relative to the Folio directory, typically `/opt/folio`):

| Item | Path | Notes |
| --- | --- | --- |
| Database (SQLite) | `data/folio.db` (or `[database] db_path`) | all bookkeeping data |
| Database (MySQL/PostgreSQL) | `mysqldump … folio > folio.sql` | or your usual dump tool |
| Signing key | `data/secret.key` | exists when `[security] secret_key` is empty; losing or changing it invalidates tokens, 2FA and stored webhook secrets |
| Config | `conf/folio.ini` | DB credentials, LLM keys, bot credentials, `[security]` settings |
| Uploads | `storage/` | transaction pictures, avatars, card images |
| Logs | `log/` | optional, useful for troubleshooting |

**Moving to a new server**

1. Stop the old service (`sudo systemctl stop folio`), then copy `conf/folio.ini`, `data/` (database and `secret.key`) and `storage/` to the new host.
2. On the new host, unpack a release archive (`folio-<version>-linux-<arch>.tar.gz`) into `/opt/folio`, create the `folio` OS user, restore the copied files to the same relative paths, and install the unit: `sudo install -m 0644 deploy/folio.service /etc/systemd/system/folio.service`.
3. `sudo systemctl daemon-reload && sudo systemctl enable --now folio`, then check `curl http://127.0.0.1:6060/healthz.json` (the example unit assumes port 6060 behind nginx; adjust `[server]` or the unit if yours is 8080). Keep the existing nginx reverse proxy configuration.
4. If `conf/folio.ini`, the database and `secret.key` are unchanged, existing logins, API tokens and shortcuts keep working without reconfiguration. Re-check Feishu bot and daily report after the move because they depend on outbound network access to Feishu.

**Upgrades in place**

```sh
sudo install -m 0755 deploy/folio-update.sh /usr/local/sbin/folio-update.sh
sudo install -m 0600 deploy/folio-update.env.example /etc/folio-update.env
# edit /etc/folio-update.env: GITHUB_TOKEN (only for a private repo), DB_BACKUP_CMD, paths
sudo folio-update.sh --check      # dry run: print every resolved path, change nothing
sudo folio-update.sh --check-db   # test the DB dump only, service untouched
sudo folio-update.sh latest       # or a tag, e.g. 1.6.1
sudo folio-update.sh --rollback   # restore the most recent app backup
```

The updater only replaces the binary, `public/`, `templates/` and `LICENSE`; `conf/`, `data/`, `storage/` and `log/` are never touched. It backs up and verifies the database dump before stopping the service, and automatically rolls back if the service fails to start or the health probe fails. The MySQL backup account needs the least-privilege grants documented in `deploy/folio-update.env.example`; the harmless `column_masking_policy` warning from mysqldump is tolerated. Release tags are plain numeric versions, and `.github/workflows/deploy-package.yml` only runs for such tags — pushing to `main` does not publish anything.

**Troubleshooting quick checks**

- *Feishu bot does not reply*: `enabled = true` and an app version is published; the bot and the user share the app's availability scope; long-connection event subscription was saved after Folio started with the bot enabled; `im.message.receive_v1` is subscribed; `timezone`, `username`/`user_id` resolve to a real Folio user; check `log/folio.log` for `[larkbot]` lines.
- *Shortcut shows an error*: API token valid and `enable_api_token = true`; `sourceAccountId` replaced with a real account ID; `transaction_from_ai_text_recognition = true` and `[llm_text_recognition] llm_provider` set (otherwise 404); empty text is rejected; check the exact message in the alert or the server log.
- *No daily report*: webhook, signing secret/keyword matches the group bot's security setting; send a test message from the settings card; send time uses the report timezone and the 15-minute cron; check the delivery log.
- *No credit-card email*: `[mail] enable_smtp = true` with working SMTP; account-level **Email Notifications** switches; user email present and verified; `[cron] enable_credit_card_notification = true`.

## Features

- **Self-hosted & private** — your data stays on your own server
- **Lightweight** — SQLite, MySQL and PostgreSQL; small resource footprint
- **Cross-platform** — Windows, macOS, Linux, FreeBSD; x86, amd64 and ARM
- **Desktop + mobile UI** — PWA install, dark mode, customisable overview layouts
- **Bookkeeping** — two-level accounts and categories, picture attachments, maps, scheduled transactions, advanced filters
- **Import & export** — CSV, Excel, OFX, QFX, QIF, IIF, Camt.052/053, MT940, GnuCash, Firefly III, Beancount and more; custom column mapping, rules and scripts
- **Localisation** — 6 languages, multi-currency, multiple exchange-rate sources, multi-timezone, custom date/number formats
- **Security** — 2FA, OIDC external authentication, login rate limiting, app lock (PIN / WebAuthn)
- **Automation** — daily reports, credit-card statement and repayment reminders, Feishu / SMTP notifications, LLM recognition, MCP and API tools

## Build from source

Requires Go, GCC (for SQLite), Node.js and npm.

```sh
# Frontend + backend build
./build.sh all

# Release package (produces folio-<version>-<arch>.tar.gz)
./build.sh package --release -o folio.tar.gz

# Docker image
./build.sh docker
```

Windows equivalents: `build.bat` and `build.ps1`.

A successful build writes the frontend into `dist/` and the backend executable to `folio` (`folio.exe` on Windows).

## Run

```sh
./folio server run
```

By default Folio listens on port 8080: `http://{YOUR_HOST_ADDRESS}:8080/`.

Configuration lives in `conf/folio.ini`. For local development, copy it to `conf/folio.local.ini` and run:

```sh
go run folio.go server run --conf-path=conf/folio.local.ini
```

Every setting can be overridden with a `FOLIO_<SECTION>_<KEY>` environment variable, and `FOLIO_WORK_DIR` relocates the data/log/storage directories.

### Docker

```sh
docker run -p8080:8080 -v /path/to/data:/folio/data folio:local
```

Mount a persistent volume for `data/`, `log/` and `storage/` so data survives container replacement.

## Deployment helpers

`deploy/folio-update.sh` performs an in-place, pull-based upgrade of a systemd installation. It replaces only the backend binary, `public/`, `templates/` and `LICENSE`, and never overwrites the real config, database or logs. See `deploy/folio-update.env.example` and `deploy/folio.service` for the expected layout, and [section 7](#7-deploy-upgrade-and-move-to-a-new-machine) above for the full procedure.

Release tags are plain semver (`1.0.3`, no `v` prefix, so they never collide with the upstream `v*.*.*` release workflow). The tag is also the version string reported by the binary and the web UI. Release assets are named `folio-<tag>-linux-<arch>.tar.gz`.

## License

MIT. This is an independent custom build based on the MIT-licensed ezBookkeeping project; the original copyright notice and third-party license texts are preserved in [LICENSE](LICENSE) and `third-party-dependencies.json`, and are also shown in the app's About dialog.

**Third-party copyleft notice:** the optional HEIC/HEIF decoder used by transaction picture uploads is [heic-to 1.6.7](https://github.com/hoppergee/heic-to) (embedding libheif and libde265) and is licensed under the **GNU Lesser General Public License, version 3 or later (LGPL-3.0-or-later)**, not MIT. It is shipped unmodified as a separate lazily loaded JavaScript chunk; Folio's own source code remains MIT. Verbatim copies of the GPL-3.0 and LGPL-3.0 texts, the upstream license notice and the full compliance notice (including how to replace the decoder) are in [`public/licenses/`](public/licenses/), which is copied into `dist/licenses/` in every release archive, Docker image and self-hosted deployment; the corresponding copyright notice also appears in the About dialog.

To build an artifact that contains **no LGPL code at all**, run `FOLIO_HEIC_DECODER=none npm run build`. In that build HEIC uploads work only in browsers with native HEIC decoding (e.g. Safari on iOS/macOS); other browsers show a clear error message. HEVC/H.265 patents are separate from the copyright license — see the patent note in `public/licenses/NOTICE.txt`.
