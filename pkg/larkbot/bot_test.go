package larkbot

import (
	"context"
	"testing"
	"time"

	larkim "github.com/larksuite/oapi-sdk-go/v3/service/im/v1"
	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
)

var testPngData = []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")

type testBotRecorder struct {
	replies      []string
	replyIds     []string
	autoAddCalls int
	autoAddUid   int64
	autoAddType  string
}

func newTestBot(t *testing.T, allowedOpenIds []string, maxImageSize uint32) (*Bot, *testBotRecorder) {
	t.Helper()

	config := &settings.Config{
		MaxAIRecognitionPictureFileSize: maxImageSize,
		LarkBotConfig: &settings.LarkBotConfig{
			Enabled:        true,
			Domain:         "lark",
			AppId:          "cli_test",
			AppSecret:      "secret_test",
			UserId:         42,
			AllowedOpenIds: allowedOpenIds,
			TimezoneName:   "Asia/Shanghai",
		},
	}

	bot, err := NewBot(config)
	assert.NoError(t, err)
	assert.NotNil(t, bot)

	recorder := &testBotRecorder{}
	bot.goFunc = func(fn func()) { fn() }
	bot.replyTextFunc = func(_ context.Context, messageId string, text string) error {
		recorder.replies = append(recorder.replies, text)
		recorder.replyIds = append(recorder.replyIds, messageId)
		return nil
	}
	bot.downloadImageFunc = func(_ context.Context, _ string, _ string) ([]byte, error) {
		return testPngData, nil
	}
	bot.resolveUserIdFunc = func(_ context.Context) (int64, error) {
		return 42, nil
	}
	bot.autoAddFunc = func(_ context.Context, uid int64, _ *time.Location, imageData []byte, contentType string) (string, error) {
		recorder.autoAddCalls++
		recorder.autoAddUid = uid
		recorder.autoAddType = contentType
		return "已入账：支出 38.50 CNY · 餐饮 · 2026-12-19 12:30 · 现金", nil
	}

	return bot, recorder
}

func testStrPtr(value string) *string {
	return &value
}

func newTestMessageEvent(messageId string, messageType string, chatType string, content string, senderType string, openId string) *larkim.P2MessageReceiveV1 {
	return &larkim.P2MessageReceiveV1{
		Event: &larkim.P2MessageReceiveV1Data{
			Sender: &larkim.EventSender{
				SenderType: testStrPtr(senderType),
				SenderId: &larkim.UserId{
					OpenId: testStrPtr(openId),
				},
			},
			Message: &larkim.EventMessage{
				MessageId:   testStrPtr(messageId),
				ChatType:    testStrPtr(chatType),
				MessageType: testStrPtr(messageType),
				Content:     testStrPtr(content),
			},
		},
	}
}

func TestNewBot_Disabled(t *testing.T) {
	bot, err := NewBot(&settings.Config{})
	assert.NoError(t, err)
	assert.Nil(t, bot)

	bot, err = NewBot(&settings.Config{LarkBotConfig: &settings.LarkBotConfig{Enabled: false}})
	assert.NoError(t, err)
	assert.Nil(t, bot)
}

func TestNewBot_InvalidConfig(t *testing.T) {
	bot, err := NewBot(&settings.Config{LarkBotConfig: &settings.LarkBotConfig{Enabled: true, AppId: "", AppSecret: "secret"}})
	assert.Nil(t, bot)
	assert.Equal(t, errs.ErrInvalidLarkBotConfig, err)

	bot, err = NewBot(&settings.Config{LarkBotConfig: &settings.LarkBotConfig{Enabled: true, AppId: "cli", AppSecret: "secret", TimezoneName: "Invalid/Timezone"}})
	assert.Nil(t, bot)
	assert.Equal(t, errs.ErrInvalidLarkBotTimezone, err)

	bot, err = NewBot(&settings.Config{LarkBotConfig: &settings.LarkBotConfig{Enabled: true, AppId: "cli", AppSecret: "secret", Domain: "lark", TimezoneName: "Asia/Shanghai"}})
	assert.NoError(t, err)
	assert.NotNil(t, bot)
	_, offset := time.Unix(0, 0).In(bot.timezone).Zone()
	assert.Equal(t, 8*3600, offset)
}

func TestHandleEvent_ImageProcessedAndReplied(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)

	event := newTestMessageEvent("om_msg_1", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, 1, recorder.autoAddCalls)
	assert.Equal(t, int64(42), recorder.autoAddUid)
	assert.Equal(t, "image/png", recorder.autoAddType)
	assert.Equal(t, []string{"已入账：支出 38.50 CNY · 餐饮 · 2026-12-19 12:30 · 现金"}, recorder.replies)
	assert.Equal(t, []string{"om_msg_1"}, recorder.replyIds)
}

func TestHandleEvent_NonImageRepliesHint(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)

	event := newTestMessageEvent("om_msg_2", "text", "p2p", `{"text":"hello"}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Equal(t, []string{larkBotNonImageReplyText}, recorder.replies)
}

func TestHandleEvent_DuplicateMessageProcessedOnce(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)

	event := newTestMessageEvent("om_msg_3", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_user_1")
	bot.handleEvent(event)
	bot.handleEvent(event)

	assert.Equal(t, 1, recorder.autoAddCalls)
	assert.Len(t, recorder.replies, 1)
}

func TestHandleEvent_NotAllowedSenderIgnored(t *testing.T) {
	bot, recorder := newTestBot(t, []string{"ou_allowed"}, 10*1024*1024)

	event := newTestMessageEvent("om_msg_4", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_other")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Empty(t, recorder.replies)

	allowedEvent := newTestMessageEvent("om_msg_5", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_allowed")
	bot.handleEvent(allowedEvent)

	assert.Equal(t, 1, recorder.autoAddCalls)
}

func TestHandleEvent_GroupMessageIgnored(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)

	event := newTestMessageEvent("om_msg_6", "image", "group", `{"image_key":"img_key_1"}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Empty(t, recorder.replies)
}

func TestHandleEvent_BotSenderIgnored(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)

	event := newTestMessageEvent("om_msg_7", "image", "p2p", `{"image_key":"img_key_1"}`, "app", "ou_bot")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Empty(t, recorder.replies)
}

func TestHandleEvent_AutoAddFailureRepliesFriendlyMessage(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)
	bot.autoAddFunc = func(_ context.Context, _ int64, _ *time.Location, _ []byte, _ string) (string, error) {
		return "", errs.ErrNoTransactionInformation
	}

	event := newTestMessageEvent("om_msg_8", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, []string{"入账失败：未能从图片中识别到交易信息"}, recorder.replies)
}

func TestHandleEvent_ImageTooLargeRepliesError(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 4)

	event := newTestMessageEvent("om_msg_9", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Equal(t, []string{larkBotImageTooLargeReplyText}, recorder.replies)
}

func TestHandleEvent_DownloadFailureRepliesError(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)
	bot.downloadImageFunc = func(_ context.Context, _ string, _ string) ([]byte, error) {
		return nil, assert.AnError
	}

	event := newTestMessageEvent("om_msg_10", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Equal(t, []string{larkBotDownloadFailedReplyText}, recorder.replies)
}

func TestHandleEvent_InvalidImageContentRepliesHint(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)

	event := newTestMessageEvent("om_msg_11", "image", "p2p", `{}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Equal(t, []string{larkBotNonImageReplyText}, recorder.replies)
}

func TestHandleEvent_UserResolveFailureRepliesError(t *testing.T) {
	bot, recorder := newTestBot(t, nil, 10*1024*1024)
	bot.resolveUserIdFunc = func(_ context.Context) (int64, error) {
		return 0, errs.ErrUserNotFound
	}

	event := newTestMessageEvent("om_msg_12", "image", "p2p", `{"image_key":"img_key_1"}`, "user", "ou_user_1")
	bot.handleEvent(event)

	assert.Equal(t, 0, recorder.autoAddCalls)
	assert.Equal(t, []string{larkBotUserNotFoundReplyText}, recorder.replies)
}

func TestBuildFailureMessage(t *testing.T) {
	assert.Equal(t, "入账失败：未启用图片识别服务，请先配置 [llm_image_recognition]", buildFailureMessage(errs.ErrLargeLanguageModelProviderNotEnabled))
	assert.Equal(t, "入账失败：未能从图片中识别到交易信息", buildFailureMessage(errs.ErrNoTransactionInformation))
	assert.Equal(t, "入账失败：没有可用的入账账户，请先在 User Profile 设置默认账户或创建一个现金账户", buildFailureMessage(errs.ErrNoAvailableAccountForAITransaction))
	assert.Equal(t, "入账失败：识别或入账过程出错，请稍后重试或手动添加", buildFailureMessage(assert.AnError))
}

func TestExtractImageKey(t *testing.T) {
	assert.Equal(t, "img_key_1", extractImageKey(testStrPtr(`{"image_key":"img_key_1"}`)))
	assert.Equal(t, "", extractImageKey(testStrPtr(`{"text":"hello"}`)))
	assert.Equal(t, "", extractImageKey(testStrPtr(`invalid`)))
	assert.Equal(t, "", extractImageKey(nil))
}
