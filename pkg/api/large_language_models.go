package api

import (
	"bytes"
	"encoding/json/v2"
	"html/template"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/llm"
	"github.com/mayswind/ezbookkeeping/pkg/llm/data"
	"github.com/mayswind/ezbookkeeping/pkg/log"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/services"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
	"github.com/mayswind/ezbookkeeping/pkg/templates"
	"github.com/mayswind/ezbookkeeping/pkg/utils"
)

// autoAddTransactionTagName is the tag attached to every transaction created (or prefilled) by AI recognition
const autoAddTransactionTagName = "自动入账"

// LargeLanguageModelsApi represents large language models api
type LargeLanguageModelsApi struct {
	ApiUsingConfig
	transactionCategories *services.TransactionCategoryService
	transactionTags       *services.TransactionTagService
	transactions          *services.TransactionService
	accounts              *services.AccountService
	users                 *services.UserService
}

// Initialize a large language models api singleton instance
var (
	LargeLanguageModels = &LargeLanguageModelsApi{
		ApiUsingConfig: ApiUsingConfig{
			container: settings.Container,
		},
		transactionCategories: services.TransactionCategories,
		transactionTags:       services.TransactionTags,
		transactions:          services.Transactions,
		accounts:              services.Accounts,
		users:                 services.Users,
	}
)

// RecognizeTransactionTextHandler returns the recognized transaction text result
func (a *LargeLanguageModelsApi) RecognizeTransactionTextHandler(c *core.WebContext) (any, *errs.Error) {
	if a.CurrentConfig().TextRecognitionLLMConfig == nil || a.CurrentConfig().TextRecognitionLLMConfig.LLMProvider == "" || !a.CurrentConfig().TransactionFromAITextRecognition {
		return nil, errs.ErrLargeLanguageModelProviderNotEnabled
	}

	clientTimezone, err := c.GetClientTimezone()

	if err != nil {
		log.Warnf(c, "[large_language_models.RecognizeTransactionTextHandler] cannot get client timezone, because %s", err.Error())
		return nil, errs.ErrClientTimezoneOffsetInvalid
	}

	uid := c.GetCurrentUid()
	user, err := a.users.GetUserById(c, uid)

	if err != nil {
		if !errs.IsCustomError(err) {
			log.Warnf(c, "[large_language_models.RecognizeTransactionTextHandler] failed to get user for user \"uid:%d\", because %s", uid, err.Error())
		}

		return false, errs.ErrUserNotFound
	}

	if user.FeatureRestriction.Contains(core.USER_FEATURE_RESTRICTION_TYPE_CREATE_TRANSACTION_FROM_AI_TEXT_RECOGNITION) {
		return false, errs.ErrNotPermittedToPerformThisAction
	}

	var textRecognitionReq models.TransactionTextRecognitionRequest
	err = c.ShouldBindJSON(&textRecognitionReq)

	if err != nil {
		log.Warnf(c, "[large_language_models.RecognizeTransactionTextHandler] parse request failed, because %s", err.Error())
		return nil, errs.NewIncompleteOrIncorrectSubmissionError(err)
	}

	if len(textRecognitionReq.Text) == 0 {
		log.Warnf(c, "[large_language_models.RecognizeTransactionTextHandler] there is no text in request for user \"uid:%d\"", uid)
		return nil, errs.ErrNoAIRecognitionText
	}

	text := strings.TrimSpace(textRecognitionReq.Text)

	if len(text) == 0 {
		log.Warnf(c, "[large_language_models.RecognizeTransactionTextHandler] the text in request is empty for user \"uid:%d\"", uid)
		return nil, errs.ErrAIRecognitionTextIsEmpty
	}

	return a.recognizeTransactionText(c, uid, clientTimezone, text)
}

// RecognizeReceiptImageHandler returns the recognized receipt image result
func (a *LargeLanguageModelsApi) RecognizeReceiptImageHandler(c *core.WebContext) (any, *errs.Error) {
	if a.CurrentConfig().ReceiptImageRecognitionLLMConfig == nil || a.CurrentConfig().ReceiptImageRecognitionLLMConfig.LLMProvider == "" || !a.CurrentConfig().TransactionFromAIImageRecognition {
		return nil, errs.ErrLargeLanguageModelProviderNotEnabled
	}

	clientTimezone, err := c.GetClientTimezone()

	if err != nil {
		log.Warnf(c, "[large_language_models.RecognizeReceiptImageHandler] cannot get client timezone, because %s", err.Error())
		return nil, errs.ErrClientTimezoneOffsetInvalid
	}

	uid := c.GetCurrentUid()
	user, err := a.users.GetUserById(c, uid)

	if err != nil {
		if !errs.IsCustomError(err) {
			log.Warnf(c, "[large_language_models.RecognizeReceiptImageHandler] failed to get user for user \"uid:%d\", because %s", uid, err.Error())
		}

		return false, errs.ErrUserNotFound
	}

	if user.FeatureRestriction.Contains(core.USER_FEATURE_RESTRICTION_TYPE_CREATE_TRANSACTION_FROM_AI_IMAGE_RECOGNITION) {
		return false, errs.ErrNotPermittedToPerformThisAction
	}

	imageData, contentType, apiErr := a.readReceiptImageFromRequest(c, uid, false)

	if apiErr != nil {
		return nil, apiErr
	}

	return a.recognizeReceiptImage(c, uid, clientTimezone, imageData, contentType)
}

// ReceiptImageTransactionAddHandler recognizes the receipt image and adds the transaction automatically
func (a *LargeLanguageModelsApi) ReceiptImageTransactionAddHandler(c *core.WebContext) (any, *errs.Error) {
	if a.CurrentConfig().ReceiptImageRecognitionLLMConfig == nil || a.CurrentConfig().ReceiptImageRecognitionLLMConfig.LLMProvider == "" || !a.CurrentConfig().TransactionFromAIImageRecognition {
		return nil, errs.ErrLargeLanguageModelProviderNotEnabled
	}

	uid := c.GetCurrentUid()
	user, err := a.users.GetUserById(c, uid)

	if err != nil {
		if !errs.IsCustomError(err) {
			log.Warnf(c, "[large_language_models.ReceiptImageTransactionAddHandler] failed to get user for user \"uid:%d\", because %s", uid, err.Error())
		}

		return nil, errs.ErrUserNotFound
	}

	if user.FeatureRestriction.Contains(core.USER_FEATURE_RESTRICTION_TYPE_CREATE_TRANSACTION_FROM_AI_IMAGE_RECOGNITION) {
		return nil, errs.ErrNotPermittedToPerformThisAction
	}

	clientTimezone, err := c.GetClientTimezone()

	if err != nil {
		clientTimezone = a.defaultAutoAddTimezone()
	}

	imageData, contentType, apiErr := a.readReceiptImageFromRequest(c, uid, true)

	if apiErr != nil {
		return nil, apiErr
	}

	return a.AutoAddTransactionFromReceiptImage(c, uid, user, clientTimezone, imageData, contentType)
}

// TransactionTextAutoAddHandler recognizes transaction text and adds the transaction automatically
func (a *LargeLanguageModelsApi) TransactionTextAutoAddHandler(c *core.WebContext) (any, *errs.Error) {
	if !a.isTextAutoAddEnabled() {
		return nil, errs.ErrLargeLanguageModelProviderNotEnabled
	}

	uid := c.GetCurrentUid()
	user, err := a.users.GetUserById(c, uid)

	if err != nil {
		if !errs.IsCustomError(err) {
			log.Warnf(c, "[large_language_models.TransactionTextAutoAddHandler] failed to get user for user \"uid:%d\", because %s", uid, err.Error())
		}

		return nil, errs.ErrUserNotFound
	}

	if user.FeatureRestriction.Contains(core.USER_FEATURE_RESTRICTION_TYPE_CREATE_TRANSACTION_FROM_AI_TEXT_RECOGNITION) {
		return nil, errs.ErrNotPermittedToPerformThisAction
	}

	clientTimezone, err := c.GetClientTimezone()

	if err != nil {
		clientTimezone = a.defaultAutoAddTimezone()
	}

	var textAutoAddReq models.TransactionTextAutoAddRequest
	err = c.ShouldBindJSON(&textAutoAddReq)

	if err != nil {
		log.Warnf(c, "[large_language_models.TransactionTextAutoAddHandler] parse request failed, because %s", err.Error())
		return nil, errs.NewIncompleteOrIncorrectSubmissionError(err)
	}

	text := strings.TrimSpace(textAutoAddReq.Text)

	if text == "" {
		log.Warnf(c, "[large_language_models.TransactionTextAutoAddHandler] the text in request is empty for user \"uid:%d\"", uid)
		return nil, errs.ErrAIRecognitionTextIsEmpty
	}

	if textAutoAddReq.Type != 0 && textAutoAddReq.Type != models.TRANSACTION_TYPE_INCOME && textAutoAddReq.Type != models.TRANSACTION_TYPE_EXPENSE && textAutoAddReq.Type != models.TRANSACTION_TYPE_TRANSFER {
		return nil, errs.ErrTransactionTypeInvalid
	}

	if textAutoAddReq.SourceAmount < 0 {
		return nil, errs.ErrAmountInvalid
	}

	return a.AutoAddTransactionFromText(c, uid, user, clientTimezone, text, textAutoAddReq.SourceAccountId, textAutoAddReq.SourceAmount, textAutoAddReq.CategoryId, textAutoAddReq.Type, textAutoAddReq.Comment)
}

// AutoAddTransactionFromReceiptImage recognizes the receipt image and creates a transaction with the resolved account and category
func (a *LargeLanguageModelsApi) AutoAddTransactionFromReceiptImage(c core.Context, uid int64, user *models.User, clientTimezone *time.Location, imageData []byte, contentType string) (*models.AutoAddTransactionResponse, *errs.Error) {
	if a.CurrentConfig().ReceiptImageRecognitionLLMConfig == nil || a.CurrentConfig().ReceiptImageRecognitionLLMConfig.LLMProvider == "" || !a.CurrentConfig().TransactionFromAIImageRecognition {
		return nil, errs.ErrLargeLanguageModelProviderNotEnabled
	}

	if user == nil {
		return nil, errs.ErrUserNotFound
	}

	if user.FeatureRestriction.Contains(core.USER_FEATURE_RESTRICTION_TYPE_CREATE_TRANSACTION_FROM_AI_IMAGE_RECOGNITION) {
		return nil, errs.ErrNotPermittedToPerformThisAction
	}

	recognized, apiErr := a.recognizeReceiptImage(c, uid, clientTimezone, imageData, contentType)

	if apiErr != nil {
		return nil, apiErr
	}

	return a.createAutoAddedTransaction(c, uid, user, clientTimezone, recognized, autoAddTransactionOptions{})
}

// AutoAddTransactionFromText recognizes transaction text and creates a transaction with the resolved account and category
func (a *LargeLanguageModelsApi) AutoAddTransactionFromText(c core.Context, uid int64, user *models.User, clientTimezone *time.Location, text string, sourceAccountId int64, sourceAmount int64, categoryId int64, transactionType models.TransactionType, comment string) (*models.AutoAddTransactionResponse, *errs.Error) {
	if !a.isTextAutoAddEnabled() {
		return nil, errs.ErrLargeLanguageModelProviderNotEnabled
	}

	if user == nil {
		return nil, errs.ErrUserNotFound
	}

	if user.FeatureRestriction.Contains(core.USER_FEATURE_RESTRICTION_TYPE_CREATE_TRANSACTION_FROM_AI_TEXT_RECOGNITION) {
		return nil, errs.ErrNotPermittedToPerformThisAction
	}

	if sourceAccountId <= 0 {
		return nil, errs.ErrAccountNotFound
	}

	if sourceAmount < 0 {
		return nil, errs.ErrAmountInvalid
	}

	if transactionType != 0 && transactionType != models.TRANSACTION_TYPE_INCOME && transactionType != models.TRANSACTION_TYPE_EXPENSE && transactionType != models.TRANSACTION_TYPE_TRANSFER {
		return nil, errs.ErrTransactionTypeInvalid
	}

	recognized, apiErr := a.recognizeTransactionText(c, uid, clientTimezone, text)

	if apiErr != nil {
		return nil, apiErr
	}

	return a.createAutoAddedTransaction(c, uid, user, clientTimezone, recognized, autoAddTransactionOptions{
		sourceAccountId: sourceAccountId,
		sourceAmount:    sourceAmount,
		categoryId:      categoryId,
		transactionType: transactionType,
		comment:         comment,
	})
}

type autoAddTransactionOptions struct {
	sourceAccountId int64
	sourceAmount    int64
	categoryId      int64
	transactionType models.TransactionType
	comment         string
}

func applyAutoAddTransactionOptions(recognizedResult *models.RecognizedTransactionResponse, options autoAddTransactionOptions) models.RecognizedTransactionResponse {
	recognized := *recognizedResult

	if options.transactionType != 0 {
		recognized.Type = options.transactionType
	}

	if options.sourceAmount > 0 {
		recognized.SourceAmount = options.sourceAmount
	}

	if recognized.CategoryId <= 0 && options.categoryId > 0 {
		recognized.CategoryId = options.categoryId
	}

	if recognized.Comment == "" && options.comment != "" {
		recognized.Comment = options.comment
	}

	return recognized
}

func (a *LargeLanguageModelsApi) createAutoAddedTransaction(c core.Context, uid int64, user *models.User, clientTimezone *time.Location, recognizedResult *models.RecognizedTransactionResponse, options autoAddTransactionOptions) (*models.AutoAddTransactionResponse, *errs.Error) {
	if recognizedResult == nil {
		return nil, errs.ErrNoTransactionInformation
	}

	recognized := applyAutoAddTransactionOptions(recognizedResult, options)

	if recognized.SourceAmount <= 0 {
		log.Warnf(c, "[large_language_models.createAutoAddedTransaction] recognized source amount is invalid for user \"uid:%d\"", uid)
		return nil, errs.ErrAmountInvalid
	}

	accounts, err := a.accounts.GetAllAccountsByUid(c, uid)

	if err != nil {
		log.Errorf(c, "[large_language_models.createAutoAddedTransaction] failed to get accounts for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	categories, err := a.transactionCategories.GetAllCategoriesByUid(c, uid, 0, -1)

	if err != nil {
		log.Errorf(c, "[large_language_models.createAutoAddedTransaction] failed to get categories for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	var sourceAccount *models.Account

	if options.sourceAccountId > 0 {
		sourceAccount = resolveAutoAddAccountById(options.sourceAccountId, accounts)

		if sourceAccount == nil {
			log.Warnf(c, "[large_language_models.createAutoAddedTransaction] source account \"id:%d\" is not available for user \"uid:%d\"", options.sourceAccountId, uid)
			return nil, errs.ErrAccountNotFound
		}
	} else {
		sourceAccount = resolveAutoAddDefaultAccount(user, accounts, 0)
	}

	if sourceAccount == nil {
		log.Warnf(c, "[large_language_models.createAutoAddedTransaction] no available source account for user \"uid:%d\"", uid)
		return nil, errs.ErrNoAvailableAccountForAITransaction
	}

	category := resolveAutoAddCategory(&recognized, categories)

	if category == nil {
		log.Warnf(c, "[large_language_models.createAutoAddedTransaction] no available category for user \"uid:%d\"", uid)
		return nil, errs.ErrNoAvailableCategoryForAITransaction
	}

	if options.categoryId > 0 && recognizedResult.CategoryId <= 0 && category.CategoryId != options.categoryId {
		log.Warnf(c, "[large_language_models.createAutoAddedTransaction] category \"id:%d\" is not available for user \"uid:%d\"", options.categoryId, uid)
		return nil, errs.ErrTransactionCategoryNotFound
	}

	transactionTime := recognized.Time

	if transactionTime <= 0 {
		transactionTime = time.Now().Unix()
	}

	transactionCreateReq := &models.TransactionCreateRequest{
		Type:            recognized.Type,
		CategoryId:      category.CategoryId,
		Time:            transactionTime,
		UtcOffset:       getTimezoneUtcOffsetMinutes(clientTimezone, transactionTime),
		SourceAccountId: sourceAccount.AccountId,
		SourceAmount:    recognized.SourceAmount,
		Comment:         recognized.Comment,
	}

	var destinationAccount *models.Account

	if recognized.Type == models.TRANSACTION_TYPE_TRANSFER {
		destinationAccount = resolveAutoAddRecognizedAccount(recognized.DestinationAccountId, accounts, sourceAccount.AccountId)

		if destinationAccount == nil {
			destinationAccount = resolveAutoAddDefaultAccount(user, accounts, sourceAccount.AccountId)
		}

		if destinationAccount == nil {
			log.Warnf(c, "[large_language_models.createAutoAddedTransaction] no available destination account for user \"uid:%d\"", uid)
			return nil, errs.ErrNoAvailableAccountForAITransaction
		}

		transactionCreateReq.DestinationAccountId = destinationAccount.AccountId
		transactionCreateReq.DestinationAmount = recognized.DestinationAmount

		if transactionCreateReq.DestinationAmount <= 0 {
			transactionCreateReq.DestinationAmount = recognized.SourceAmount
		}
	}

	tagIds, err := utils.StringArrayToInt64Array(recognized.TagIds)

	if err != nil {
		log.Warnf(c, "[large_language_models.createAutoAddedTransaction] parse tag ids failed for user \"uid:%d\", because %s", uid, err.Error())
		tagIds = nil
	}

	autoAddTagId, err := a.getOrCreateAutoAddTransactionTagId(c, uid)

	if err != nil {
		log.Errorf(c, "[large_language_models.createAutoAddedTransaction] failed to get or create auto-add tag for user \"uid:%d\", because %s", uid, err.Error())
	} else {
		tagIds = mergeAutoAddTransactionTagId(tagIds, autoAddTagId)
	}

	transaction := Transactions.createNewTransactionModel(uid, transactionCreateReq, "127.0.0.1")

	if !user.CanEditTransactionByTransactionTime(transaction.TransactionTime, clientTimezone, sourceAccount, destinationAccount) {
		log.Warnf(c, "[large_language_models.createAutoAddedTransaction] cannot create transaction with recognized transaction time for user \"uid:%d\"", uid)
		return nil, errs.ErrCannotCreateTransactionWithThisTransactionTime
	}

	err = a.transactions.CreateTransaction(c, transaction, tagIds, nil)

	if err != nil {
		log.Errorf(c, "[large_language_models.createAutoAddedTransaction] failed to create transaction for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	log.Infof(c, "[large_language_models.createAutoAddedTransaction] user \"uid:%d\" has created a new transaction \"id:%d\" from AI recognition successfully", uid, transaction.TransactionId)

	transactionInfo := &models.AutoAddTransactionInfo{
		TransactionId:     transaction.TransactionId,
		Type:              recognized.Type,
		Time:              transactionTime,
		CategoryId:        category.CategoryId,
		CategoryName:      category.Name,
		SourceAccountId:   sourceAccount.AccountId,
		SourceAccountName: sourceAccount.Name,
		SourceAmount:      recognized.SourceAmount,
		Comment:           recognized.Comment,
	}

	if destinationAccount != nil {
		transactionInfo.DestinationAccountId = destinationAccount.AccountId
		transactionInfo.DestinationAccountName = destinationAccount.Name
		transactionInfo.DestinationAmount = transactionCreateReq.DestinationAmount
	}

	return &models.AutoAddTransactionResponse{
		Transactions: []*models.AutoAddTransactionInfo{transactionInfo},
		Message:      formatAutoAddTransactionMessage(transactionInfo, sourceAccount.Currency, clientTimezone),
	}, nil
}

func (a *LargeLanguageModelsApi) isTextAutoAddEnabled() bool {
	config := a.CurrentConfig()
	return config != nil && config.TextRecognitionLLMConfig != nil && config.TextRecognitionLLMConfig.LLMProvider != "" && config.TransactionFromAITextRecognition
}

// applyAutoAddTransactionTag appends the auto-add tag id to the recognized transaction response
func (a *LargeLanguageModelsApi) applyAutoAddTransactionTag(c core.Context, uid int64, recognized *models.RecognizedTransactionResponse) {
	if recognized == nil {
		return
	}

	autoAddTagId, err := a.getOrCreateAutoAddTransactionTagId(c, uid)

	if err != nil {
		log.Errorf(c, "[large_language_models.applyAutoAddTransactionTag] failed to get or create auto-add tag for user \"uid:%d\", because %s", uid, err.Error())
		return
	}

	recognized.TagIds = mergeAutoAddTransactionTagIdString(recognized.TagIds, autoAddTagId)
}

// getOrCreateAutoAddTransactionTagId returns the tag id of the auto-add tag, creating the tag for the user if needed
func (a *LargeLanguageModelsApi) getOrCreateAutoAddTransactionTagId(c core.Context, uid int64) (int64, error) {
	tags, err := a.transactionTags.GetAllTagsByUid(c, uid)

	if err != nil {
		return 0, err
	}

	if tagId := findTransactionTagIdByName(tags, autoAddTransactionTagName); tagId > 0 {
		return tagId, nil
	}

	maxDisplayOrder, err := a.transactionTags.GetMaxDisplayOrder(c, uid, 0)

	if err != nil {
		return 0, err
	}

	tag := &models.TransactionTag{
		Uid:          uid,
		TagGroupId:   0,
		Name:         autoAddTransactionTagName,
		DisplayOrder: maxDisplayOrder + 1,
	}

	// CreateTags with skipExists reuses an existing tag with the same name created concurrently
	err = a.transactionTags.CreateTags(c, uid, []*models.TransactionTag{tag}, true)

	if err != nil {
		return 0, err
	}

	if tag.TagId <= 0 {
		return 0, errs.ErrOperationFailed
	}

	log.Infof(c, "[large_language_models.getOrCreateAutoAddTransactionTagId] user \"uid:%d\" has got the auto-add tag \"id:%d\" (display order %d)", uid, tag.TagId, tag.DisplayOrder)

	return tag.TagId, nil
}

func findTransactionTagIdByName(tags []*models.TransactionTag, name string) int64 {
	for i := 0; i < len(tags); i++ {
		if tags[i] != nil && tags[i].Name == name {
			return tags[i].TagId
		}
	}

	return 0
}

func mergeAutoAddTransactionTagId(tagIds []int64, autoAddTagId int64) []int64 {
	if autoAddTagId <= 0 {
		return tagIds
	}

	for i := 0; i < len(tagIds); i++ {
		if tagIds[i] == autoAddTagId {
			return tagIds
		}
	}

	return append(tagIds, autoAddTagId)
}

func mergeAutoAddTransactionTagIdString(tagIds []string, autoAddTagId int64) []string {
	if autoAddTagId <= 0 {
		return tagIds
	}

	autoAddTagIdString := utils.Int64ToString(autoAddTagId)

	for i := 0; i < len(tagIds); i++ {
		if tagIds[i] == autoAddTagIdString {
			return tagIds
		}
	}

	return append(tagIds, autoAddTagIdString)
}

func (a *LargeLanguageModelsApi) readReceiptImageFromRequest(c *core.WebContext, uid int64, allowContentTypeDetection bool) ([]byte, string, *errs.Error) {
	form, err := c.MultipartForm()

	if err != nil {
		log.Errorf(c, "[large_language_models.readReceiptImageFromRequest] failed to get multi-part form data for user \"uid:%d\", because %s", uid, err.Error())
		return nil, "", errs.ErrParameterInvalid
	}

	imageFiles := form.File["image"]

	if len(imageFiles) < 1 {
		log.Warnf(c, "[large_language_models.readReceiptImageFromRequest] there is no image in request for user \"uid:%d\"", uid)
		return nil, "", errs.ErrNoAIRecognitionImage
	}

	if imageFiles[0].Size < 1 {
		log.Warnf(c, "[large_language_models.readReceiptImageFromRequest] the size of image in request is zero for user \"uid:%d\"", uid)
		return nil, "", errs.ErrAIRecognitionImageIsEmpty
	}

	if imageFiles[0].Size > int64(a.CurrentConfig().MaxAIRecognitionPictureFileSize) {
		log.Warnf(c, "[large_language_models.readReceiptImageFromRequest] the upload file size \"%d\" exceeds the maximum size \"%d\" of image for user \"uid:%d\"", imageFiles[0].Size, a.CurrentConfig().MaxAIRecognitionPictureFileSize, uid)
		return nil, "", errs.ErrExceedMaxAIRecognitionImageFileSize
	}

	fileExtension := utils.GetFileNameExtension(imageFiles[0].Filename)
	contentType := utils.GetImageContentType(fileExtension)

	imageFile, err := imageFiles[0].Open()

	if err != nil {
		log.Errorf(c, "[large_language_models.readReceiptImageFromRequest] failed to get image file from request for user \"uid:%d\", because %s", uid, err.Error())
		return nil, "", errs.ErrOperationFailed
	}

	defer imageFile.Close()

	imageData, err := io.ReadAll(imageFile)

	if err != nil {
		log.Errorf(c, "[large_language_models.readReceiptImageFromRequest] failed to read image file from request for user \"uid:%d\", because %s", uid, err.Error())
		return nil, "", errs.ErrOperationFailed
	}

	if contentType == "" && allowContentTypeDetection {
		contentType = detectSupportedImageContentType(imageData)
	}

	if contentType == "" {
		log.Warnf(c, "[large_language_models.readReceiptImageFromRequest] the file extension \"%s\" of image in request is not supported for user \"uid:%d\"", fileExtension, uid)
		return nil, "", errs.ErrImageTypeNotSupported
	}

	return imageData, contentType, nil
}

func (a *LargeLanguageModelsApi) recognizeReceiptImage(c core.Context, uid int64, clientTimezone *time.Location, imageData []byte, contentType string) (*models.RecognizedTransactionResponse, *errs.Error) {
	accountNames, accountMap, incomeCategoryNames, expenseCategoryNames, transferCategoryNames, incomeCategoryMap, expenseCategoryMap, transferCategoryMap, tagNames, tagMap, err := a.getUserEssentialData(c, uid)

	if err != nil {
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	systemPrompt, err := templates.GetTemplate(templates.SYSTEM_PROMPT_RECEIPT_IMAGE_RECOGNITION)

	if err != nil {
		log.Errorf(c, "[large_language_models.recognizeReceiptImage] failed to get system prompt template for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	systemPromptParams := map[string]any{
		"CurrentDateTime":          utils.FormatUnixTimeToLongDateTime(time.Now().Unix(), clientTimezone),
		"AllExpenseCategoryNames":  strings.Join(expenseCategoryNames, "\n"),
		"AllIncomeCategoryNames":   strings.Join(incomeCategoryNames, "\n"),
		"AllTransferCategoryNames": strings.Join(transferCategoryNames, "\n"),
		"AllAccountNames":          strings.Join(accountNames, "\n"),
		"AllTagNames":              strings.Join(tagNames, "\n"),
		"AdditionalNotes":          "",
	}

	var bodyBuffer bytes.Buffer
	err = systemPrompt.Execute(&bodyBuffer, systemPromptParams)

	if err != nil {
		log.Errorf(c, "[large_language_models.recognizeReceiptImage] failed to get final system prompt from template for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	llmRequest := &data.LargeLanguageModelRequest{
		Stream:                false,
		SystemPrompt:          strings.ReplaceAll(bodyBuffer.String(), "\r\n", "\n"),
		UserPrompt:            imageData,
		UserPromptType:        data.LARGE_LANGUAGE_MODEL_REQUEST_PROMPT_TYPE_IMAGE_URL,
		UserPromptContentType: contentType,
	}

	llmResponse, err := llm.Container.GetJsonResponseByReceiptImageRecognitionModel(c, uid, a.CurrentConfig(), llmRequest)

	if err != nil {
		log.Errorf(c, "[large_language_models.recognizeReceiptImage] failed to get llm response user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	if llmResponse == nil || len(llmResponse.Content) == 0 || strings.HasPrefix(llmResponse.Content, "{}") {
		return nil, errs.ErrNoTransactionInformation
	}

	var result *models.RecognizedTransactionResult

	if err := json.Unmarshal([]byte(llmResponse.Content), &result); err != nil {
		log.Errorf(c, "[large_language_models.recognizeReceiptImage] failed to unmarshal recognized receipt image result from llm response \"%s\" for user \"uid:%d\", because %s", llmResponse.Content, uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	recognizedTransaction, apiErr := a.parseRecognizedTransactionResponse(c, uid, clientTimezone, result, accountMap, expenseCategoryMap, incomeCategoryMap, transferCategoryMap, tagMap)

	if apiErr != nil {
		return nil, apiErr
	}

	a.applyAutoAddTransactionTag(c, uid, recognizedTransaction)

	return recognizedTransaction, nil
}

func (a *LargeLanguageModelsApi) recognizeTransactionText(c core.Context, uid int64, clientTimezone *time.Location, text string) (*models.RecognizedTransactionResponse, *errs.Error) {
	accountNames, accountMap, incomeCategoryNames, expenseCategoryNames, transferCategoryNames, incomeCategoryMap, expenseCategoryMap, transferCategoryMap, tagNames, tagMap, err := a.getUserEssentialData(c, uid)

	if err != nil {
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	systemPrompt, err := templates.GetTemplate(templates.SYSTEM_PROMPT_TRANSACTION_TEXT_RECOGNITION)

	if err != nil {
		log.Errorf(c, "[large_language_models.recognizeTransactionText] failed to get system prompt template for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	systemPromptParams := map[string]any{
		"CurrentDateTime":          utils.FormatUnixTimeToLongDateTime(time.Now().Unix(), clientTimezone),
		"AllExpenseCategoryNames":  strings.Join(expenseCategoryNames, "\n"),
		"AllIncomeCategoryNames":   strings.Join(incomeCategoryNames, "\n"),
		"AllTransferCategoryNames": strings.Join(transferCategoryNames, "\n"),
		"AllAccountNames":          strings.Join(accountNames, "\n"),
		"AllTagNames":              strings.Join(tagNames, "\n"),
	}

	var bodyBuffer bytes.Buffer
	err = systemPrompt.Execute(&bodyBuffer, systemPromptParams)

	if err != nil {
		log.Errorf(c, "[large_language_models.recognizeTransactionText] failed to get final system prompt from template for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	llmRequest := &data.LargeLanguageModelRequest{
		Stream:         false,
		SystemPrompt:   strings.ReplaceAll(bodyBuffer.String(), "\r\n", "\n"),
		UserPrompt:     []byte(text),
		UserPromptType: data.LARGE_LANGUAGE_MODEL_REQUEST_PROMPT_TYPE_TEXT,
	}

	llmResponse, err := llm.Container.GetJsonResponseByTextRecognitionModel(c, uid, a.CurrentConfig(), llmRequest)

	if err != nil {
		log.Errorf(c, "[large_language_models.recognizeTransactionText] failed to get llm response user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	if llmResponse == nil || len(llmResponse.Content) == 0 || strings.HasPrefix(llmResponse.Content, "{}") {
		return nil, errs.ErrNoTransactionInformation
	}

	var result *models.RecognizedTransactionResult

	if err := json.Unmarshal([]byte(llmResponse.Content), &result); err != nil {
		log.Errorf(c, "[large_language_models.recognizeTransactionText] failed to unmarshal recognized transaction text result from llm response \"%s\" for user \"uid:%d\", because %s", llmResponse.Content, uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	recognizedTransaction, apiErr := a.parseRecognizedTransactionResponse(c, uid, clientTimezone, result, accountMap, expenseCategoryMap, incomeCategoryMap, transferCategoryMap, tagMap)

	if apiErr != nil {
		return nil, apiErr
	}

	a.applyAutoAddTransactionTag(c, uid, recognizedTransaction)

	return recognizedTransaction, nil
}

func (a *LargeLanguageModelsApi) defaultAutoAddTimezone() *time.Location {
	if config := a.CurrentConfig(); config.LarkBotConfig != nil && config.LarkBotConfig.TimezoneName != "" {
		if location, err := time.LoadLocation(config.LarkBotConfig.TimezoneName); err == nil {
			return location
		}
	}

	return time.Local
}

func isUsableAccountForTransaction(account *models.Account) bool {
	return account != nil && !account.Deleted && !account.Hidden && account.Type == models.ACCOUNT_TYPE_SINGLE_ACCOUNT
}

func resolveAutoAddRecognizedAccount(recognizedAccountId int64, accounts []*models.Account, excludeAccountId int64) *models.Account {
	if recognizedAccountId <= 0 || recognizedAccountId == excludeAccountId {
		return nil
	}

	for i := 0; i < len(accounts); i++ {
		account := accounts[i]

		if account.AccountId == recognizedAccountId && isUsableAccountForTransaction(account) {
			return account
		}
	}

	return nil
}

func resolveAutoAddAccountById(accountId int64, accounts []*models.Account) *models.Account {
	if accountId <= 0 {
		return nil
	}

	for i := 0; i < len(accounts); i++ {
		account := accounts[i]

		if account.AccountId == accountId && isUsableAccountForTransaction(account) {
			return account
		}
	}

	return nil
}

func resolveAutoAddDefaultAccount(user *models.User, accounts []*models.Account, excludeAccountId int64) *models.Account {
	if user != nil && user.DefaultAccountId > 0 && user.DefaultAccountId != excludeAccountId {
		for i := 0; i < len(accounts); i++ {
			account := accounts[i]

			if account.AccountId == user.DefaultAccountId && isUsableAccountForTransaction(account) {
				return account
			}
		}
	}

	for i := 0; i < len(accounts); i++ {
		account := accounts[i]

		if account.Category == models.ACCOUNT_CATEGORY_CASH && isUsableAccountForTransaction(account) && account.AccountId != excludeAccountId {
			return account
		}
	}

	return nil
}

func resolveAutoAddCategory(recognized *models.RecognizedTransactionResponse, categories []*models.TransactionCategory) *models.TransactionCategory {
	var targetCategoryType models.TransactionCategoryType

	if recognized.Type == models.TRANSACTION_TYPE_INCOME {
		targetCategoryType = models.CATEGORY_TYPE_INCOME
	} else if recognized.Type == models.TRANSACTION_TYPE_EXPENSE {
		targetCategoryType = models.CATEGORY_TYPE_EXPENSE
	} else if recognized.Type == models.TRANSACTION_TYPE_TRANSFER {
		targetCategoryType = models.CATEGORY_TYPE_TRANSFER
	} else {
		return nil
	}

	usableCategories := make([]*models.TransactionCategory, 0, len(categories))

	for i := 0; i < len(categories); i++ {
		category := categories[i]

		if category.Hidden || category.ParentCategoryId == models.LevelOneTransactionCategoryParentId || category.Type != targetCategoryType {
			continue
		}

		usableCategories = append(usableCategories, category)
	}

	if recognized.CategoryId > 0 {
		for i := 0; i < len(usableCategories); i++ {
			if usableCategories[i].CategoryId == recognized.CategoryId {
				return usableCategories[i]
			}
		}
	}

	var fallbackNames []string

	if recognized.Type == models.TRANSACTION_TYPE_EXPENSE {
		fallbackNames = []string{"其他支出", "其它支出", "Other Expense", "其他", "其它", "Other"}
	} else if recognized.Type == models.TRANSACTION_TYPE_INCOME {
		fallbackNames = []string{"其他收入", "其它收入", "Other Income", "其他", "其它", "Other"}
	} else if recognized.Type == models.TRANSACTION_TYPE_TRANSFER {
		fallbackNames = []string{"其他转账", "其它转账", "Other Transfer", "其他", "其它", "Other"}
	}

	for i := 0; i < len(fallbackNames); i++ {
		for j := 0; j < len(usableCategories); j++ {
			if strings.EqualFold(strings.TrimSpace(usableCategories[j].Name), fallbackNames[i]) {
				return usableCategories[j]
			}
		}
	}

	if len(usableCategories) > 0 {
		return usableCategories[0]
	}

	return nil
}

func detectSupportedImageContentType(imageData []byte) string {
	contentType := http.DetectContentType(imageData)

	if contentType == "image/jpeg" || contentType == "image/png" || contentType == "image/gif" || contentType == "image/webp" {
		return contentType
	}

	return ""
}

func getTimezoneUtcOffsetMinutes(location *time.Location, unixTime int64) int16 {
	_, offsetSeconds := time.Unix(unixTime, 0).In(location).Zone()
	return int16(offsetSeconds / 60)
}

func formatAutoAddTransactionMessage(info *models.AutoAddTransactionInfo, currency string, clientTimezone *time.Location) string {
	typeName := "支出"

	if info.Type == models.TRANSACTION_TYPE_INCOME {
		typeName = "收入"
	} else if info.Type == models.TRANSACTION_TYPE_TRANSFER {
		typeName = "转账"
	} else if info.Type == models.TRANSACTION_TYPE_MODIFY_BALANCE {
		typeName = "余额调整"
	}

	amountText := utils.FormatAmount(info.SourceAmount)

	if currency != "" {
		amountText = amountText + " " + currency
	}

	message := "已入账：" + typeName + " " + amountText

	if info.CategoryName != "" {
		message += " · " + info.CategoryName
	}

	message += " · " + time.Unix(info.Time, 0).In(clientTimezone).Format("2006-01-02 15:04")

	if info.Type == models.TRANSACTION_TYPE_TRANSFER && info.DestinationAccountName != "" {
		message += " · " + info.SourceAccountName + " → " + info.DestinationAccountName
	} else if info.SourceAccountName != "" {
		message += " · " + info.SourceAccountName
	}

	comment := strings.Join(strings.Fields(info.Comment), " ")

	if comment != "" {
		message += "（" + comment + "）"
	}

	return message
}

// GenerateCodeHandler generates complete code for a supported coding task
func (a *LargeLanguageModelsApi) GenerateCodeHandler(c *core.WebContext) (any, *errs.Error) {
	if a.CurrentConfig().CodingAssistantLLMConfig == nil || a.CurrentConfig().CodingAssistantLLMConfig.LLMProvider == "" {
		return nil, errs.ErrLargeLanguageModelProviderNotEnabled
	}

	uid := c.GetCurrentUid()
	user, err := a.users.GetUserById(c, uid)

	if err != nil {
		if !errs.IsCustomError(err) {
			log.Warnf(c, "[large_language_models.GenerateCodeHandler] failed to get user for user \"uid:%d\", because %s", uid, err.Error())
		}

		return nil, errs.ErrUserNotFound
	}

	var codingAssistantReq models.CodingAssistantRequest
	err = c.ShouldBindJSON(&codingAssistantReq)

	if err != nil {
		log.Warnf(c, "[large_language_models.GenerateCodeHandler] parse request failed, because %s", err.Error())
		return nil, errs.NewIncompleteOrIncorrectSubmissionError(err)
	}

	var systemPromptTemplateName templates.KnownTemplate
	systemPromptParams := map[string]any{}

	if codingAssistantReq.Type == models.CODING_ASSISTANT_TYPE_INSIGHTS_EXPLORER_CUSTOM_CHART {
		if !a.CurrentConfig().InsightsExplorerCodingAssistant {
			return nil, errs.ErrLargeLanguageModelProviderNotEnabled
		}

		if user.FeatureRestriction.Contains(core.USER_FEATURE_RESTRICTION_TYPE_GENERATE_CUSTOM_CHART_SCRIPTS_BY_AI_CODING_ASSISTANT) {
			return nil, errs.ErrNotPermittedToPerformThisAction
		}

		systemPromptTemplateName = templates.SYSTEM_PROMPT_INSIGHTS_EXPLORER_CUSTOM_CHART
		systemPromptParams["CurrentCode"] = template.HTML(codingAssistantReq.Code)
	} else {
		return nil, errs.ErrParameterInvalid
	}

	userPrompt := strings.TrimSpace(codingAssistantReq.UserPrompt)

	if len(userPrompt) == 0 {
		log.Warnf(c, "[large_language_models.GenerateCodeHandler] the text in user prompt is empty for user \"uid:%d\"", uid)
		return nil, errs.ErrNoAICodingPrompt
	}

	systemPrompt, err := templates.GetTemplate(systemPromptTemplateName)

	if err != nil {
		log.Errorf(c, "[large_language_models.GenerateCodeHandler] failed to get coding prompt template, because %s", err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	var bodyBuffer bytes.Buffer
	err = systemPrompt.Execute(&bodyBuffer, systemPromptParams)

	if err != nil {
		log.Errorf(c, "[large_language_models.GenerateCodeHandler] failed to get final system prompt from template for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	llmRequest := &data.LargeLanguageModelRequest{
		Stream:         false,
		SystemPrompt:   strings.ReplaceAll(bodyBuffer.String(), "\r\n", "\n"),
		UserPrompt:     []byte(userPrompt),
		UserPromptType: data.LARGE_LANGUAGE_MODEL_REQUEST_PROMPT_TYPE_TEXT,
	}

	llmResponse, err := llm.Container.GetJsonResponseByCodingAssistantModel(c, c.GetCurrentUid(), a.CurrentConfig(), llmRequest)

	if err != nil {
		log.Errorf(c, "[large_language_models.GenerateCodeHandler] failed to get llm response for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.Or(err, errs.ErrOperationFailed)
	}

	if llmResponse == nil || len(llmResponse.Content) == 0 || strings.HasPrefix(llmResponse.Content, "{}") {
		return nil, errs.ErrNoAICodingResult
	}

	var result *models.CodingAssistantResult

	if err := json.Unmarshal([]byte(llmResponse.Content), &result); err != nil {
		log.Errorf(c, "[large_language_models.GenerateCodeHandler] failed to parse coding response for user \"uid:%d\", because %s", uid, err.Error())
		return nil, errs.ErrNoAICodingResult
	}

	if result == nil {
		return nil, errs.ErrNoAICodingResult
	}

	code := strings.TrimSpace(result.Code)
	failureReason := strings.TrimSpace(result.FailureReason)

	if (len(code) == 0 && len(failureReason) == 0) || (len(code) > 0 && len(failureReason) > 0) {
		log.Warnf(c, "[large_language_models.GenerateCodeHandler] the response of coding assistant is invalid for user \"uid:%d\"", uid)
		return nil, errs.ErrNoAICodingResult
	}

	return &models.CodingAssistantResponse{
		Code:          code,
		FailureReason: failureReason,
	}, nil
}

func (a *LargeLanguageModelsApi) getUserEssentialData(c core.Context, uid int64) ([]string, map[string]*models.Account, []string, []string, []string, map[string]*models.TransactionCategory, map[string]*models.TransactionCategory, map[string]*models.TransactionCategory, []string, map[string]*models.TransactionTag, error) {
	accounts, err := a.accounts.GetAllAccountsByUid(c, uid)

	if err != nil {
		log.Errorf(c, "[large_language_models.getUserEssentialData] failed to get all accounts for user \"uid:%d\", because %s", uid, err.Error())
		return nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, err
	}

	accountMap := a.accounts.GetVisibleAccountNameMapByList(accounts)
	accountNames := make([]string, 0, len(accounts))

	for i := 0; i < len(accounts); i++ {
		if accounts[i].Hidden || accounts[i].Type == models.ACCOUNT_TYPE_MULTI_SUB_ACCOUNTS {
			continue
		}

		accountNames = append(accountNames, accounts[i].Name)
	}

	categories, err := a.transactionCategories.GetAllCategoriesByUid(c, uid, 0, -1)

	if err != nil {
		log.Errorf(c, "[large_language_models.getUserEssentialData] failed to get categories for user \"uid:%d\", because %s", uid, err.Error())
		return nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, err
	}

	incomeCategoryMap := make(map[string]*models.TransactionCategory)
	incomeCategoryNames := make([]string, 0)

	expenseCategoryMap := make(map[string]*models.TransactionCategory)
	expenseCategoryNames := make([]string, 0)

	transferCategoryMap := make(map[string]*models.TransactionCategory)
	transferCategoryNames := make([]string, 0)

	for i := 0; i < len(categories); i++ {
		category := categories[i]

		if category.Hidden || category.ParentCategoryId == models.LevelOneTransactionCategoryParentId {
			continue
		}

		if category.Type == models.CATEGORY_TYPE_INCOME {
			incomeCategoryMap[category.Name] = category
			incomeCategoryNames = append(incomeCategoryNames, category.Name)
		} else if category.Type == models.CATEGORY_TYPE_EXPENSE {
			expenseCategoryMap[category.Name] = category
			expenseCategoryNames = append(expenseCategoryNames, category.Name)
		} else if category.Type == models.CATEGORY_TYPE_TRANSFER {
			transferCategoryMap[category.Name] = category
			transferCategoryNames = append(transferCategoryNames, category.Name)
		}
	}

	tags, err := a.transactionTags.GetAllTagsByUid(c, uid)

	if err != nil {
		log.Errorf(c, "[large_language_models.getUserEssentialData] failed to get tags for user \"uid:%d\", because %s", uid, err.Error())
		return nil, nil, nil, nil, nil, nil, nil, nil, nil, nil, err
	}

	tagMap := a.transactionTags.GetVisibleTagNameMapByList(tags)
	tagNames := make([]string, 0, len(tags))

	for i := 0; i < len(tags); i++ {
		if tags[i].Hidden {
			continue
		}

		tagNames = append(tagNames, tags[i].Name)
	}

	return accountNames, accountMap, incomeCategoryNames, expenseCategoryNames, transferCategoryNames, incomeCategoryMap, expenseCategoryMap, transferCategoryMap, tagNames, tagMap, nil
}

func (a *LargeLanguageModelsApi) parseRecognizedTransactionResponse(c core.Context, uid int64, clientTimezone *time.Location, recognizedResult *models.RecognizedTransactionResult, accountMap map[string]*models.Account, expenseCategoryMap map[string]*models.TransactionCategory, incomeCategoryMap map[string]*models.TransactionCategory, transferCategoryMap map[string]*models.TransactionCategory, tagMap map[string]*models.TransactionTag) (*models.RecognizedTransactionResponse, *errs.Error) {
	recognizedTransactionResponse := &models.RecognizedTransactionResponse{
		Type: models.TRANSACTION_TYPE_EXPENSE,
	}

	if recognizedResult == nil {
		log.Errorf(c, "[large_language_models.parseRecognizedTransactionResponse] recoginzed result is null")
		return nil, errs.ErrNoTransactionInformation
	}

	if recognizedResult.Type == "income" {
		recognizedTransactionResponse.Type = models.TRANSACTION_TYPE_INCOME

		if len(recognizedResult.CategoryName) > 0 {
			category, exists := incomeCategoryMap[recognizedResult.CategoryName]

			if exists {
				recognizedTransactionResponse.CategoryId = category.CategoryId
			}
		}
	} else if recognizedResult.Type == "expense" {
		recognizedTransactionResponse.Type = models.TRANSACTION_TYPE_EXPENSE

		if len(recognizedResult.CategoryName) > 0 {
			category, exists := expenseCategoryMap[recognizedResult.CategoryName]

			if exists {
				recognizedTransactionResponse.CategoryId = category.CategoryId
			}
		}
	} else if recognizedResult.Type == "transfer" {
		recognizedTransactionResponse.Type = models.TRANSACTION_TYPE_TRANSFER

		if len(recognizedResult.CategoryName) > 0 {
			category, exists := transferCategoryMap[recognizedResult.CategoryName]

			if exists {
				recognizedTransactionResponse.CategoryId = category.CategoryId
			}
		}
	} else if len(recognizedResult.Type) == 0 {
		return nil, errs.ErrNoTransactionInformation
	} else {
		log.Errorf(c, "[large_language_models.parseRecognizedTransactionResponse] recoginzed transaction type \"%s\" is invalid", recognizedResult.Type)
		return nil, errs.ErrOperationFailed
	}

	if len(recognizedResult.Time) > 0 {
		longDateTime := a.getLongDateTime(recognizedResult.Time)
		timestamp, err := utils.ParseFromLongDateTimeInTimeZone(longDateTime, clientTimezone)

		if err != nil {
			log.Warnf(c, "[large_language_models.parseRecognizedTransactionResponse] recoginzed time \"%s\" is invalid", recognizedResult.Time)
		} else {
			recognizedTransactionResponse.Time = timestamp.Unix()
		}
	}

	if len(recognizedResult.Amount) > 0 {
		amount, err := utils.ParseAmount(recognizedResult.Amount)

		if err != nil {
			log.Errorf(c, "[large_language_models.parseRecognizedTransactionResponse] recoginzed amount \"%s\" is invalid", recognizedResult.Amount)
			return nil, errs.ErrOperationFailed
		}

		recognizedTransactionResponse.SourceAmount = amount

		if recognizedTransactionResponse.Type == models.TRANSACTION_TYPE_TRANSFER && len(recognizedResult.DestinationAmount) > 0 {
			destinationAmount, err := utils.ParseAmount(recognizedResult.DestinationAmount)

			if err != nil {
				log.Errorf(c, "[large_language_models.parseRecognizedTransactionResponse] recoginzed destination amount \"%s\" is invalid", recognizedResult.DestinationAmount)
				return nil, errs.ErrOperationFailed
			}

			recognizedTransactionResponse.DestinationAmount = destinationAmount
		}
	}

	if len(recognizedResult.AccountName) > 0 {
		account, exists := accountMap[recognizedResult.AccountName]

		if exists {
			recognizedTransactionResponse.SourceAccountId = account.AccountId
		}
	}

	if len(recognizedResult.DestinationAccountName) > 0 {
		account, exists := accountMap[recognizedResult.DestinationAccountName]

		if exists {
			recognizedTransactionResponse.DestinationAccountId = account.AccountId
		}
	}

	if len(recognizedResult.TagNames) > 0 {
		tagIds := make([]string, 0, len(recognizedResult.TagNames))

		for i := 0; i < len(recognizedResult.TagNames); i++ {
			tagName := recognizedResult.TagNames[i]
			tag, exists := tagMap[tagName]

			if exists {
				tagIds = append(tagIds, utils.Int64ToString(tag.TagId))
			}
		}

		recognizedTransactionResponse.TagIds = tagIds
	}

	if len(recognizedResult.Description) > 0 {
		recognizedTransactionResponse.Comment = recognizedResult.Description
	}

	return recognizedTransactionResponse, nil
}

func (a *LargeLanguageModelsApi) getLongDateTime(dateTime string) string {
	if utils.IsValidLongDateTimeFormat(dateTime) {
		return dateTime
	}

	if utils.IsValidLongDateTimeWithoutSecondFormat(dateTime) {
		return dateTime + ":00"
	}

	if utils.IsValidLongDateFormat(dateTime) {
		return dateTime + " 00:00:00"
	}

	return dateTime
}
