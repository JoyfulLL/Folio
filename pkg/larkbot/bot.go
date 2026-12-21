package larkbot

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	lark "github.com/larksuite/oapi-sdk-go/v3"
	"github.com/larksuite/oapi-sdk-go/v3/event/dispatcher"
	larkim "github.com/larksuite/oapi-sdk-go/v3/service/im/v1"
	larkws "github.com/larksuite/oapi-sdk-go/v3/ws"

	"github.com/mayswind/ezbookkeeping/pkg/api"
	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/log"
	"github.com/mayswind/ezbookkeeping/pkg/services"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
)

const (
	larkBotDomainLark              = "lark"
	larkBotFeishuBaseUrl           = "https://open.feishu.cn"
	larkBotLarkBaseUrl             = "https://open.larksuite.com"
	larkBotMessageTypeImage        = "image"
	larkBotChatTypeP2P             = "p2p"
	larkBotSenderTypeUser          = "user"
	larkBotNonImageReplyText       = "请直接发送交易截图图片，我会自动识别并入账。"
	larkBotDownloadFailedReplyText = "入账失败：无法下载图片，请稍后重试"
	larkBotImageTooLargeReplyText  = "入账失败：图片超过大小限制"
	larkBotUnsupportedImageText    = "入账失败：不支持的图片格式"
	larkBotUserNotFoundReplyText   = "入账失败：找不到入账用户，请检查 [lark_bot] 的 username 或 user_id 配置"
	larkBotMaxSeenMessages         = 4096
	larkBotSeenMessageTTL          = 24 * time.Hour
	larkBotProcessTimeout          = 3 * time.Minute
	larkBotReplyTimeout            = 15 * time.Second
)

// Bot represents the Lark (Feishu) message bot which creates transactions from receipt images
type Bot struct {
	config         *settings.Config
	botConfig      *settings.LarkBotConfig
	timezone       *time.Location
	allowedOpenIds map[string]bool
	client         *lark.Client
	wsClient       *larkws.Client

	replyTextFunc     func(ctx context.Context, messageId string, text string) error
	downloadImageFunc func(ctx context.Context, messageId string, imageKey string) ([]byte, error)
	resolveUserIdFunc func(ctx context.Context) (int64, error)
	autoAddFunc       func(ctx context.Context, uid int64, timezone *time.Location, imageData []byte, contentType string) (string, error)

	goFunc   func(fn func())
	nowFunc  func() time.Time
	seenMu   sync.Mutex
	seenMsgs map[string]time.Time
}

// NewBot creates a Lark bot according to the config, returns nil if the bot is disabled
func NewBot(config *settings.Config) (*Bot, error) {
	if config == nil || config.LarkBotConfig == nil || !config.LarkBotConfig.Enabled {
		return nil, nil
	}

	botConfig := config.LarkBotConfig

	if strings.TrimSpace(botConfig.AppId) == "" || strings.TrimSpace(botConfig.AppSecret) == "" {
		return nil, errs.ErrInvalidLarkBotConfig
	}

	baseUrl := larkBotLarkBaseUrl

	if strings.ToLower(strings.TrimSpace(botConfig.Domain)) == "feishu" {
		baseUrl = larkBotFeishuBaseUrl
	}

	timezone, err := loadBotTimezone(botConfig.TimezoneName)

	if err != nil {
		return nil, errs.ErrInvalidLarkBotTimezone
	}

	bot := &Bot{
		config:         config,
		botConfig:      botConfig,
		timezone:       timezone,
		allowedOpenIds: make(map[string]bool),
		goFunc: func(fn func()) {
			go fn()
		},
		nowFunc:  time.Now,
		seenMsgs: make(map[string]time.Time),
	}

	for _, openId := range botConfig.AllowedOpenIds {
		openId = strings.TrimSpace(openId)

		if openId != "" {
			bot.allowedOpenIds[openId] = true
		}
	}

	eventHandler := dispatcher.NewEventDispatcher("", "").OnP2MessageReceiveV1(bot.onMessageReceive)
	bot.wsClient = larkws.NewClient(botConfig.AppId, botConfig.AppSecret,
		larkws.WithDomain(baseUrl),
		larkws.WithEventHandler(eventHandler),
		larkws.WithLogger(&larkSdkLogger{}),
	)
	bot.client = lark.NewClient(botConfig.AppId, botConfig.AppSecret, lark.WithOpenBaseUrl(baseUrl))
	bot.replyTextFunc = bot.replyTextViaApi
	bot.downloadImageFunc = bot.downloadImageViaApi
	bot.resolveUserIdFunc = bot.resolveUserIdViaApi
	bot.autoAddFunc = bot.autoAddViaApi

	return bot, nil
}

// Start creates and starts the Lark bot if it is enabled
func Start(c core.Context, config *settings.Config) error {
	bot, err := NewBot(config)

	if err != nil {
		return err
	}

	if bot == nil {
		return nil
	}

	log.BootInfof(c, "[larkbot.Start] starting Lark bot, domain is \"%s\", user id is %d, username is \"%s\"", bot.botConfig.Domain, bot.botConfig.UserId, bot.botConfig.Username)

	go func() {
		if err := bot.wsClient.Start(context.Background()); err != nil {
			log.Errorf(c, "[larkbot.Start] Lark bot stopped with error, because %s", err.Error())
		}
	}()

	return nil
}

func loadBotTimezone(timezoneName string) (*time.Location, error) {
	timezoneName = strings.TrimSpace(timezoneName)

	if timezoneName == "" {
		return time.Local, nil
	}

	return time.LoadLocation(timezoneName)
}

func (b *Bot) onMessageReceive(_ context.Context, event *larkim.P2MessageReceiveV1) error {
	b.handleEvent(event)
	return nil
}

func (b *Bot) handleEvent(event *larkim.P2MessageReceiveV1) {
	if event == nil || event.Event == nil || event.Event.Message == nil {
		return
	}

	message := event.Event.Message
	sender := event.Event.Sender

	if sender == nil || sender.SenderType == nil || *sender.SenderType != larkBotSenderTypeUser || sender.SenderId == nil || sender.SenderId.OpenId == nil {
		return
	}

	if message.MessageId == nil || *message.MessageId == "" || message.MessageType == nil {
		return
	}

	messageId := *message.MessageId
	senderOpenId := *sender.SenderId.OpenId
	logCtx := b.newLogContext()

	if len(b.allowedOpenIds) > 0 && !b.allowedOpenIds[senderOpenId] {
		log.Warnf(logCtx, "[larkbot.handleEvent] message from open_id \"%s\" is not in the allowed list, ignore message \"%s\"", senderOpenId, messageId)
		return
	}

	if message.ChatType == nil || *message.ChatType != larkBotChatTypeP2P {
		chatType := ""
		chatId := ""

		if message.ChatType != nil {
			chatType = *message.ChatType
		}

		if message.ChatId != nil {
			chatId = *message.ChatId
		}

		log.Infof(logCtx, "[larkbot.handleEvent] ignore message \"%s\" in non-p2p chat, chat_type is \"%s\", chat_id is \"%s\", sender open_id is \"%s\"", messageId, chatType, chatId, senderOpenId)
		return
	}

	if !b.markMessageSeen(messageId) {
		log.Debugf(logCtx, "[larkbot.handleEvent] duplicate message \"%s\" received, ignore", messageId)
		return
	}

	if *message.MessageType != larkBotMessageTypeImage {
		log.Infof(logCtx, "[larkbot.handleEvent] received non-image message \"%s\" of type \"%s\" from open_id \"%s\", reply hint", messageId, *message.MessageType, senderOpenId)
		b.goFunc(func() {
			b.replyText(messageId, larkBotNonImageReplyText)
		})
		return
	}

	imageKey := extractImageKey(message.Content)

	if imageKey == "" {
		log.Warnf(logCtx, "[larkbot.handleEvent] cannot get image key from message \"%s\"", messageId)
		b.goFunc(func() {
			b.replyText(messageId, larkBotNonImageReplyText)
		})
		return
	}

	log.Infof(logCtx, "[larkbot.handleEvent] received image message \"%s\" from open_id \"%s\"", messageId, senderOpenId)

	b.goFunc(func() {
		b.processImage(messageId, imageKey)
	})
}

func (b *Bot) processImage(messageId string, imageKey string) {
	ctx, cancel := context.WithTimeout(context.Background(), larkBotProcessTimeout)
	defer cancel()

	logCtx := b.newLogContextWithContext(ctx)

	imageData, err := b.downloadImageFunc(ctx, messageId, imageKey)

	if err != nil {
		log.Errorf(logCtx, "[larkbot.processImage] failed to download image of message \"%s\", because %s", messageId, err.Error())
		b.replyText(messageId, larkBotDownloadFailedReplyText)
		return
	}

	if len(imageData) == 0 {
		log.Warnf(logCtx, "[larkbot.processImage] downloaded image of message \"%s\" is empty", messageId)
		b.replyText(messageId, larkBotDownloadFailedReplyText)
		return
	}

	maxFileSize := uint32(0)

	if b.config != nil {
		maxFileSize = b.config.MaxAIRecognitionPictureFileSize
	}

	if maxFileSize > 0 && uint32(len(imageData)) > maxFileSize {
		log.Warnf(logCtx, "[larkbot.processImage] image of message \"%s\" exceeds maximum size %d", messageId, maxFileSize)
		b.replyText(messageId, larkBotImageTooLargeReplyText)
		return
	}

	contentType := detectImageContentType(imageData)

	if contentType == "" {
		log.Warnf(logCtx, "[larkbot.processImage] image of message \"%s\" has unsupported content type %s", messageId, http.DetectContentType(imageData))
		b.replyText(messageId, larkBotUnsupportedImageText)
		return
	}

	uid, err := b.resolveUserIdFunc(ctx)

	if err != nil {
		log.Errorf(logCtx, "[larkbot.processImage] failed to resolve target user for message \"%s\", because %s", messageId, err.Error())
		b.replyText(messageId, larkBotUserNotFoundReplyText)
		return
	}

	replyText, err := b.autoAddFunc(ctx, uid, b.timezone, imageData, contentType)

	if err != nil {
		log.Errorf(logCtx, "[larkbot.processImage] failed to recognize or add transaction for message \"%s\", because %s", messageId, err.Error())
		b.replyText(messageId, buildFailureMessage(err))
		return
	}

	log.Infof(logCtx, "[larkbot.processImage] message \"%s\" processed successfully", messageId)
	b.replyText(messageId, replyText)
}

func (b *Bot) replyText(messageId string, text string) {
	ctx, cancel := context.WithTimeout(context.Background(), larkBotReplyTimeout)
	defer cancel()

	if err := b.replyTextFunc(ctx, messageId, text); err != nil {
		log.Errorf(b.newLogContextWithContext(ctx), "[larkbot.replyText] failed to reply message \"%s\", because %s", messageId, err.Error())
	}
}

func (b *Bot) replyTextViaApi(ctx context.Context, messageId string, text string) error {
	content, err := json.Marshal(map[string]string{"text": text})

	if err != nil {
		return err
	}

	req := larkim.NewReplyMessageReqBuilder().
		MessageId(messageId).
		Body(larkim.NewReplyMessageReqBodyBuilder().
			MsgType("text").
			Content(string(content)).
			Build()).
		Build()

	resp, err := b.client.Im.V1.Message.Reply(ctx, req)

	if err != nil {
		return err
	}

	if !resp.Success() {
		return fmt.Errorf("lark reply message failed, code=%d, msg=%s", resp.Code, resp.Msg)
	}

	return nil
}

func (b *Bot) downloadImageViaApi(ctx context.Context, messageId string, imageKey string) ([]byte, error) {
	req := larkim.NewGetMessageResourceReqBuilder().
		MessageId(messageId).
		FileKey(imageKey).
		Type("image").
		Build()

	resp, err := b.client.Im.V1.MessageResource.Get(ctx, req)

	if err != nil {
		return nil, err
	}

	if !resp.Success() {
		return nil, fmt.Errorf("lark get message resource failed, code=%d, msg=%s", resp.Code, resp.Msg)
	}

	if resp.File == nil {
		return nil, errors.New("lark get message resource returned empty file")
	}

	limit := int64(0)

	if b.config != nil && b.config.MaxAIRecognitionPictureFileSize > 0 {
		limit = int64(b.config.MaxAIRecognitionPictureFileSize) + 1
	}

	if limit > 0 {
		return io.ReadAll(io.LimitReader(resp.File, limit))
	}

	return io.ReadAll(resp.File)
}

func (b *Bot) resolveUserIdViaApi(ctx context.Context) (int64, error) {
	logCtx := b.newLogContextWithContext(ctx)

	if b.botConfig.UserId > 0 {
		user, err := services.Users.GetUserById(logCtx, b.botConfig.UserId)

		if err != nil {
			return 0, err
		}

		return user.Uid, nil
	}

	if username := strings.TrimSpace(b.botConfig.Username); username != "" {
		user, err := services.Users.GetUserByUsername(logCtx, username)

		if err != nil {
			return 0, err
		}

		return user.Uid, nil
	}

	user, err := services.Users.GetFirstActiveUser(logCtx)

	if err != nil {
		return 0, err
	}

	log.Infof(logCtx, "[larkbot.resolveUserIdViaApi] resolved default user \"uid:%d\", username is \"%s\"", user.Uid, user.Username)

	return user.Uid, nil
}

func (b *Bot) autoAddViaApi(ctx context.Context, uid int64, timezone *time.Location, imageData []byte, contentType string) (string, error) {
	bc := b.newLogContextWithContext(ctx)

	user, err := services.Users.GetUserById(bc, uid)

	if err != nil {
		if !errs.IsCustomError(err) {
			log.Errorf(bc, "[larkbot.autoAddViaApi] failed to get user \"uid:%d\", because %s", uid, err.Error())
		}

		return "", errs.ErrUserNotFound
	}

	result, apiErr := api.LargeLanguageModels.AutoAddTransactionFromReceiptImage(bc, uid, user, timezone, imageData, contentType)

	if apiErr != nil {
		return "", apiErr
	}

	if result == nil {
		return "", errs.ErrNoTransactionInformation
	}

	return result.Message, nil
}

func (b *Bot) markMessageSeen(messageId string) bool {
	now := b.now()

	b.seenMu.Lock()
	defer b.seenMu.Unlock()

	if b.seenMsgs == nil {
		b.seenMsgs = make(map[string]time.Time)
	}

	if _, exists := b.seenMsgs[messageId]; exists {
		return false
	}

	b.seenMsgs[messageId] = now

	if len(b.seenMsgs) > larkBotMaxSeenMessages {
		for id, seenTime := range b.seenMsgs {
			if now.Sub(seenTime) > larkBotSeenMessageTTL {
				delete(b.seenMsgs, id)
			}
		}

		if len(b.seenMsgs) > larkBotMaxSeenMessages {
			b.seenMsgs = map[string]time.Time{messageId: now}
		}
	}

	return true
}

func (b *Bot) now() time.Time {
	if b.nowFunc != nil {
		return b.nowFunc()
	}

	return time.Now()
}

func (b *Bot) newLogContext() core.Context {
	return core.NewNullContext()
}

func (b *Bot) newLogContextWithContext(ctx context.Context) core.Context {
	logCtx := core.NewNullContext()
	logCtx.Context = ctx
	return logCtx
}

type larkSdkLogger struct{}

func (l *larkSdkLogger) Debug(ctx context.Context, args ...interface{}) {
	logSdkMessage(ctx, log.Debugf, args...)
}

func (l *larkSdkLogger) Info(ctx context.Context, args ...interface{}) {
	logSdkMessage(ctx, log.Infof, args...)
}

func (l *larkSdkLogger) Warn(ctx context.Context, args ...interface{}) {
	logSdkMessage(ctx, log.Warnf, args...)
}

func (l *larkSdkLogger) Error(ctx context.Context, args ...interface{}) {
	logSdkMessage(ctx, log.Errorf, args...)
}

func logSdkMessage(ctx context.Context, logFunc func(core.Context, string, ...any), args ...interface{}) {
	logCtx := core.NewNullContext()

	if ctx != nil {
		logCtx.Context = ctx
	}

	parts := make([]string, len(args))

	for i := 0; i < len(args); i++ {
		parts[i] = fmt.Sprint(args[i])
	}

	logFunc(logCtx, "[larkbot.sdk] %s", strings.Join(parts, " "))
}

func extractImageKey(content *string) string {
	if content == nil || *content == "" {
		return ""
	}

	var payload struct {
		ImageKey string `json:"image_key"`
	}

	if err := json.Unmarshal([]byte(*content), &payload); err != nil {
		return ""
	}

	return payload.ImageKey
}

func detectImageContentType(imageData []byte) string {
	contentType := http.DetectContentType(imageData)

	if contentType == "image/jpeg" || contentType == "image/png" || contentType == "image/gif" || contentType == "image/webp" {
		return contentType
	}

	return ""
}

func buildFailureMessage(err error) string {
	var apiErr *errs.Error

	if errors.As(err, &apiErr) {
		switch apiErr {
		case errs.ErrLargeLanguageModelProviderNotEnabled:
			return "入账失败：未启用图片识别服务，请先配置 [llm_image_recognition]"
		case errs.ErrNoTransactionInformation:
			return "入账失败：未能从图片中识别到交易信息"
		case errs.ErrNoAvailableAccountForAITransaction:
			return "入账失败：没有可用的入账账户，请先在 User Profile 设置默认账户或创建一个现金账户"
		case errs.ErrNoAvailableCategoryForAITransaction:
			return "入账失败：没有可用的交易分类，请先创建收支分类"
		case errs.ErrCannotCreateTransactionWithThisTransactionTime:
			return "入账失败：识别到的交易时间超出允许编辑范围"
		case errs.ErrAmountInvalid:
			return "入账失败：识别到的交易金额无效"
		}
	}

	return "入账失败：识别或入账过程出错，请稍后重试或手动添加"
}
