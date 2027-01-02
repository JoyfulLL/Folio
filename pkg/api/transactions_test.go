package api

import (
	"net/url"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/services"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
)

func TestTransactionsApiGetTransactionResponseListResult_NormalToken(t *testing.T) {
	baseAPI, c, user := initializeInternalAvatarApiTest(t, "https://foo.bar/")
	config := baseAPI.CurrentConfig()
	config.EnableTransactionPictures = true
	config.TransactionPictureTokenExpiredTimeDuration = time.Hour
	api := &TransactionsApi{
		ApiUsingConfig: baseAPI.ApiUsingConfig,
		tokens:         baseAPI.tokens,
	}

	transactions := []*models.Transaction{{
		TransactionId: 1,
		Type:          models.TRANSACTION_DB_TYPE_EXPENSE,
	}}
	pictureInfoMap := map[int64][]*models.TransactionPictureInfo{
		1: {{
			PictureId:        456,
			PictureExtension: "png",
		}},
	}

	expectedValue := "https://foo.bar/pictures/456.png?token="
	actualValue, err := api.getTransactionResponseListResult(c, user, transactions, nil, nil, nil, nil, pictureInfoMap, time.UTC, true, true, true, true)
	assert.Equal(t, nil, err)
	assert.Equal(t, 1, len(actualValue))
	assert.Equal(t, 1, len(actualValue[0].Pictures))
	assert.True(t, strings.HasPrefix(actualValue[0].Pictures[0].OriginalUrl, expectedValue))

	pictureUrl, err := url.Parse(actualValue[0].Pictures[0].OriginalUrl)
	assert.Equal(t, nil, err)

	claims, _, err := api.tokens.ParseToken(c, pictureUrl.Query().Get("token"), core.NormalTokenScopeTransactionPicture)
	assert.Equal(t, nil, err)
	assert.Equal(t, user.Uid, claims.Uid)
	assert.Equal(t, c.GetTokenClaims().UserTokenId, claims.UserTokenId)
}

func TestTransactionsApiGetTransactionResponseListResult_APIToken(t *testing.T) {
	baseAPI := initializeAvatarProviderApiTest(t, &settings.Config{
		RootUrl:                   "https://foo.bar/",
		EnableTransactionPictures: true,
	})
	api := &TransactionsApi{ApiUsingConfig: baseAPI.ApiUsingConfig}
	c := core.WrapWebContext(&gin.Context{}, nil)
	c.SetTokenClaims(&core.UserTokenClaims{Type: core.USER_TOKEN_TYPE_API, Uid: 123})

	transactions := []*models.Transaction{{
		TransactionId: 1,
		Type:          models.TRANSACTION_DB_TYPE_EXPENSE,
	}}
	pictureInfoMap := map[int64][]*models.TransactionPictureInfo{
		1: {{
			PictureId:        456,
			PictureExtension: "png",
		}},
	}

	expectedValue := models.TransactionPictureInfoBasicResponseSlice{{
		PictureId:   456,
		OriginalUrl: "https://foo.bar/pictures/456.png",
	}}
	actualValue, err := api.getTransactionResponseListResult(c, &models.User{Uid: 123}, transactions, nil, nil, nil, nil, pictureInfoMap, time.UTC, true, true, true, true)

	assert.Equal(t, nil, err)
	assert.Equal(t, 1, len(actualValue))
	assert.Equal(t, expectedValue, actualValue[0].Pictures)
}

func setupSQLiteTransactionsApi(t *testing.T) (*TransactionsApi, func()) {
	t.Helper()

	oldContainer := datastore.Container
	datastore.Container = &datastore.DataStoreContainer{}

	config := &settings.Config{
		DatabaseConfig: &settings.DatabaseConfig{
			DatabaseType:          settings.Sqlite3DbType,
			DatabasePath:          filepath.Join(t.TempDir(), "transaction_api_test.db"),
			MaxIdleConnection:     1,
			MaxOpenConnection:     1,
			ConnectionMaxLifeTime: 60,
		},
	}

	if err := datastore.InitializeDataStore(config); err != nil {
		datastore.Container = oldContainer
		t.Fatalf("failed to initialize sqlite database: %v", err)
	}

	if err := datastore.Container.UserDataStore.SyncStructs(new(models.Transaction)); err != nil {
		datastore.Container = oldContainer
		t.Fatalf("failed to sync transaction table: %v", err)
	}

	api := &TransactionsApi{
		transactions: &services.TransactionService{
			ServiceUsingDB: services.NewServiceUsingDB(datastore.Container),
		},
	}

	return api, func() {
		datastore.Container = oldContainer
	}
}

func TestTransactionsApiAttachTransactionAccountBalances(t *testing.T) {
	api, cleanup := setupSQLiteTransactionsApi(t)
	defer cleanup()

	c := core.WrapWebContext(&gin.Context{}, nil)
	db := datastore.Container.UserDataStore.Choose(1)

	fixtures := []*models.Transaction{
		{TransactionId: 1, Uid: 1, Type: models.TRANSACTION_DB_TYPE_INCOME, AccountId: 101, TransactionTime: 1000, Amount: 50000},
		{TransactionId: 2, Uid: 1, Type: models.TRANSACTION_DB_TYPE_TRANSFER_OUT, AccountId: 101, TransactionTime: 2000, Amount: 30000, RelatedAccountId: 102, RelatedAccountAmount: 12345},
		{TransactionId: 3, Uid: 1, Type: models.TRANSACTION_DB_TYPE_TRANSFER_IN, AccountId: 102, TransactionTime: 2001, Amount: 12345, RelatedAccountId: 101, RelatedAccountAmount: 30000},
		{TransactionId: 4, Uid: 1, Type: models.TRANSACTION_DB_TYPE_EXPENSE, AccountId: 102, TransactionTime: 3000, Amount: 345},
	}

	for _, fixture := range fixtures {
		_, err := db.NewSession(c).Insert(fixture)
		assert.Nil(t, err)
	}

	transferItem := &models.TransactionInfoResponse{
		Id:                   2,
		TimeSequenceId:       2000,
		Type:                 models.TRANSACTION_TYPE_TRANSFER,
		SourceAccountId:      101,
		DestinationAccountId: 102,
	}
	expenseItem := &models.TransactionInfoResponse{
		Id:              4,
		TimeSequenceId:  3000,
		Type:            models.TRANSACTION_TYPE_EXPENSE,
		SourceAccountId: 102,
	}

	items := models.TransactionInfoResponseSlice{transferItem, expenseItem}
	api.attachTransactionAccountBalances(c, 1, items)

	assert.Equal(t, "20000", transferItem.SourceAccountBalance)
	assert.Equal(t, "12345", transferItem.DestinationAccountBalance)
	assert.Equal(t, "12000", expenseItem.SourceAccountBalance)
	assert.Equal(t, "", expenseItem.DestinationAccountBalance)
}
