package api

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/models"
)

func TestResolveAutoAddDefaultAccount(t *testing.T) {
	accounts := []*models.Account{
		{AccountId: 1, Name: "Cash", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT},
		{AccountId: 2, Name: "Credit", Category: models.ACCOUNT_CATEGORY_CREDIT_CARD, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT},
		{AccountId: 3, Name: "Hidden Cash", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT, Hidden: true},
		{AccountId: 4, Name: "Multi", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_MULTI_SUB_ACCOUNTS},
		{AccountId: 5, Name: "Cash 2", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT},
	}

	tests := []struct {
		name     string
		user     *models.User
		accounts []*models.Account
		exclude  int64
		expected int64
	}{
		{"configured default account", &models.User{DefaultAccountId: 2}, accounts, 0, 2},
		{"no default account falls back to cash", &models.User{}, accounts, 0, 1},
		{"non-existent default account falls back to cash", &models.User{DefaultAccountId: 999}, accounts, 0, 1},
		{"hidden default account falls back to cash", &models.User{DefaultAccountId: 3}, accounts, 0, 1},
		{"multi sub account default falls back to cash", &models.User{DefaultAccountId: 4}, accounts, 0, 1},
		{"excluded account skipped", &models.User{}, accounts, 1, 5},
		{"no usable account", &models.User{DefaultAccountId: 2}, []*models.Account{accounts[2], accounts[3]}, 0, 0},
	}

	for _, testCase := range tests {
		t.Run(testCase.name, func(t *testing.T) {
			account := resolveAutoAddDefaultAccount(testCase.user, testCase.accounts, testCase.exclude)

			if testCase.expected == 0 {
				assert.Nil(t, account)
			} else {
				assert.NotNil(t, account)
				assert.Equal(t, testCase.expected, account.AccountId)
			}
		})
	}
}

func TestResolveAutoAddRecognizedAccount(t *testing.T) {
	accounts := []*models.Account{
		{AccountId: 1, Name: "Cash", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT},
		{AccountId: 2, Name: "Credit", Category: models.ACCOUNT_CATEGORY_CREDIT_CARD, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT},
		{AccountId: 3, Name: "Hidden", Category: models.ACCOUNT_CATEGORY_CHECKING_ACCOUNT, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT, Hidden: true},
		{AccountId: 4, Name: "Multi", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_MULTI_SUB_ACCOUNTS},
	}

	assert.Equal(t, int64(2), resolveAutoAddRecognizedAccount(2, accounts, 1).AccountId)
	assert.Nil(t, resolveAutoAddRecognizedAccount(1, accounts, 1))
	assert.Nil(t, resolveAutoAddRecognizedAccount(3, accounts, 1))
	assert.Nil(t, resolveAutoAddRecognizedAccount(4, accounts, 1))
	assert.Nil(t, resolveAutoAddRecognizedAccount(999, accounts, 1))
	assert.Nil(t, resolveAutoAddRecognizedAccount(0, accounts, 1))
}

func TestResolveAutoAddAccountById(t *testing.T) {
	accounts := []*models.Account{
		{AccountId: 1, Name: "Cash", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT},
		{AccountId: 2, Name: "Credit", Category: models.ACCOUNT_CATEGORY_CREDIT_CARD, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT},
		{AccountId: 3, Name: "Hidden", Category: models.ACCOUNT_CATEGORY_CHECKING_ACCOUNT, Type: models.ACCOUNT_TYPE_SINGLE_ACCOUNT, Hidden: true},
		{AccountId: 4, Name: "Multi", Category: models.ACCOUNT_CATEGORY_CASH, Type: models.ACCOUNT_TYPE_MULTI_SUB_ACCOUNTS},
	}

	assert.Equal(t, int64(2), resolveAutoAddAccountById(2, accounts).AccountId)
	assert.Nil(t, resolveAutoAddAccountById(3, accounts))
	assert.Nil(t, resolveAutoAddAccountById(4, accounts))
	assert.Nil(t, resolveAutoAddAccountById(999, accounts))
	assert.Nil(t, resolveAutoAddAccountById(0, accounts))
}

func TestApplyAutoAddTransactionOptions(t *testing.T) {
	original := &models.RecognizedTransactionResponse{
		Type:         models.TRANSACTION_TYPE_INCOME,
		SourceAmount: 1200,
		CategoryId:   101,
		Comment:      "模型识别备注",
	}

	modified := applyAutoAddTransactionOptions(original, autoAddTransactionOptions{
		transactionType: models.TRANSACTION_TYPE_EXPENSE,
		sourceAmount:    3850,
		categoryId:      102,
		comment:         "快捷指令备注",
	})

	assert.Equal(t, models.TRANSACTION_TYPE_EXPENSE, modified.Type)
	assert.Equal(t, int64(3850), modified.SourceAmount)
	assert.Equal(t, int64(101), modified.CategoryId)
	assert.Equal(t, "模型识别备注", modified.Comment)

	assert.Equal(t, models.TRANSACTION_TYPE_INCOME, original.Type)
	assert.Equal(t, int64(1200), original.SourceAmount)
	assert.Equal(t, int64(101), original.CategoryId)
	assert.Equal(t, "模型识别备注", original.Comment)

	fallback := applyAutoAddTransactionOptions(&models.RecognizedTransactionResponse{
		Type: models.TRANSACTION_TYPE_EXPENSE,
	}, autoAddTransactionOptions{
		categoryId: 102,
		comment:    "快捷指令备注",
	})
	assert.Equal(t, int64(102), fallback.CategoryId)
	assert.Equal(t, "快捷指令备注", fallback.Comment)

	unchanged := applyAutoAddTransactionOptions(original, autoAddTransactionOptions{})
	assert.Equal(t, *original, unchanged)
}

func TestResolveAutoAddCategory(t *testing.T) {
	categories := []*models.TransactionCategory{
		{CategoryId: 100, Name: "Food & Drink", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 0},
		{CategoryId: 101, Name: "Food", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 100},
		{CategoryId: 102, Name: "Other Expense", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 100},
		{CategoryId: 103, Name: "Hidden", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 100, Hidden: true},
		{CategoryId: 201, Name: "Other Income", Type: models.CATEGORY_TYPE_INCOME, ParentCategoryId: 200},
		{CategoryId: 301, Name: "Other Transfer", Type: models.CATEGORY_TYPE_TRANSFER, ParentCategoryId: 300},
	}

	expenseWithCategory := &models.RecognizedTransactionResponse{Type: models.TRANSACTION_TYPE_EXPENSE, CategoryId: 101}
	category := resolveAutoAddCategory(expenseWithCategory, categories)
	assert.NotNil(t, category)
	assert.Equal(t, int64(101), category.CategoryId)

	expenseWithoutCategory := &models.RecognizedTransactionResponse{Type: models.TRANSACTION_TYPE_EXPENSE}
	category = resolveAutoAddCategory(expenseWithoutCategory, categories)
	assert.NotNil(t, category)
	assert.Equal(t, int64(102), category.CategoryId)

	expenseWithMismatchedCategory := &models.RecognizedTransactionResponse{Type: models.TRANSACTION_TYPE_EXPENSE, CategoryId: 201}
	category = resolveAutoAddCategory(expenseWithMismatchedCategory, categories)
	assert.NotNil(t, category)
	assert.Equal(t, int64(102), category.CategoryId)

	incomeWithoutCategory := &models.RecognizedTransactionResponse{Type: models.TRANSACTION_TYPE_INCOME}
	category = resolveAutoAddCategory(incomeWithoutCategory, categories)
	assert.NotNil(t, category)
	assert.Equal(t, int64(201), category.CategoryId)

	transferWithoutCategory := &models.RecognizedTransactionResponse{Type: models.TRANSACTION_TYPE_TRANSFER}
	category = resolveAutoAddCategory(transferWithoutCategory, categories)
	assert.NotNil(t, category)
	assert.Equal(t, int64(301), category.CategoryId)

	expenseOnlyFirstCategory := []*models.TransactionCategory{
		{CategoryId: 100, Name: "Food & Drink", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 0},
		{CategoryId: 101, Name: "Food", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 100},
		{CategoryId: 102, Name: "Hidden", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 100, Hidden: true},
	}
	category = resolveAutoAddCategory(expenseWithoutCategory, expenseOnlyFirstCategory)
	assert.NotNil(t, category)
	assert.Equal(t, int64(101), category.CategoryId)

	invalidType := &models.RecognizedTransactionResponse{Type: models.TRANSACTION_TYPE_MODIFY_BALANCE}
	assert.Nil(t, resolveAutoAddCategory(invalidType, categories))

	assert.Nil(t, resolveAutoAddCategory(expenseWithoutCategory, []*models.TransactionCategory{
		{CategoryId: 100, Name: "Food & Drink", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 0},
		{CategoryId: 103, Name: "Hidden", Type: models.CATEGORY_TYPE_EXPENSE, ParentCategoryId: 100, Hidden: true},
	}))
}

func TestFormatAutoAddTransactionMessage(t *testing.T) {
	timezone := time.FixedZone("UTC+8", 8*3600)
	transactionTime := time.Date(2026, 12, 19, 12, 30, 0, 0, timezone).Unix()

	expenseInfo := &models.AutoAddTransactionInfo{
		Type:              models.TRANSACTION_TYPE_EXPENSE,
		Time:              transactionTime,
		CategoryName:      "餐饮",
		SourceAccountName: "现金",
		SourceAmount:      3850,
		Comment:           "  美团\n外卖 ",
	}
	assert.Equal(t, "已入账：支出 38.50 CNY · 餐饮 · 2026-12-19 12:30 · 现金（美团 外卖）", formatAutoAddTransactionMessage(expenseInfo, "CNY", timezone))

	transferInfo := &models.AutoAddTransactionInfo{
		Type:                   models.TRANSACTION_TYPE_TRANSFER,
		Time:                   transactionTime,
		CategoryName:           "其他转账",
		SourceAccountName:      "现金",
		DestinationAccountName: "招商银行",
		SourceAmount:           10000,
	}
	assert.Equal(t, "已入账：转账 100.00 · 其他转账 · 2026-12-19 12:30 · 现金 → 招商银行", formatAutoAddTransactionMessage(transferInfo, "", timezone))

	incomeInfo := &models.AutoAddTransactionInfo{
		Type:              models.TRANSACTION_TYPE_INCOME,
		Time:              transactionTime,
		SourceAccountName: "现金",
		SourceAmount:      5,
	}
	assert.Equal(t, "已入账：收入 0.05 CNY · 2026-12-19 12:30 · 现金", formatAutoAddTransactionMessage(incomeInfo, "CNY", timezone))
}

func TestDetectSupportedImageContentType(t *testing.T) {
	assert.Equal(t, "image/png", detectSupportedImageContentType([]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")))
	assert.Equal(t, "image/jpeg", detectSupportedImageContentType([]byte{0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 'J', 'F', 'I', 'F', 0x00}))
	assert.Equal(t, "", detectSupportedImageContentType([]byte("not an image")))
}

func TestFindTransactionTagIdByName(t *testing.T) {
	assert.Equal(t, int64(0), findTransactionTagIdByName(nil, "自动入账"))
	assert.Equal(t, int64(0), findTransactionTagIdByName([]*models.TransactionTag{nil}, "自动入账"))
	assert.Equal(t, int64(0), findTransactionTagIdByName([]*models.TransactionTag{
		{TagId: 1001, Name: "餐饮"},
		{TagId: 1002, Name: "自动入账2"},
	}, "自动入账"))
	assert.Equal(t, int64(1003), findTransactionTagIdByName([]*models.TransactionTag{
		{TagId: 1001, Name: "餐饮"},
		{TagId: 1003, Name: "自动入账"},
		{TagId: 1004, Name: "自动入账"},
	}, "自动入账"))
}

func TestMergeAutoAddTransactionTagId(t *testing.T) {
	assert.Equal(t, []int64{1001, 1002}, mergeAutoAddTransactionTagId([]int64{1001, 1002}, 0))
	assert.Equal(t, []int64{1001, 1002}, mergeAutoAddTransactionTagId([]int64{1001, 1002}, -1))
	assert.Equal(t, []int64{1001, 1002}, mergeAutoAddTransactionTagId([]int64{1001, 1002}, 1002))
	assert.Equal(t, []int64{1001, 1002, 1003}, mergeAutoAddTransactionTagId([]int64{1001, 1002}, 1003))
	assert.Equal(t, []int64{1003}, mergeAutoAddTransactionTagId(nil, 1003))
}

func TestMergeAutoAddTransactionTagIdString(t *testing.T) {
	autoAddTagId := int64(3860638509551321125)
	autoAddTagIdString := "3860638509551321125"

	assert.Equal(t, []string{"1001"}, mergeAutoAddTransactionTagIdString([]string{"1001"}, 0))
	assert.Equal(t, []string{"1001", autoAddTagIdString}, mergeAutoAddTransactionTagIdString([]string{"1001"}, autoAddTagId))
	assert.Equal(t, []string{"1001", autoAddTagIdString}, mergeAutoAddTransactionTagIdString([]string{"1001", autoAddTagIdString}, autoAddTagId))
	assert.Equal(t, []string{autoAddTagIdString}, mergeAutoAddTransactionTagIdString(nil, autoAddTagId))
}
