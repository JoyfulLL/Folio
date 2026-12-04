package services

import (
	"fmt"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/datastore"
	"github.com/mayswind/ezbookkeeping/pkg/errs"
	"github.com/mayswind/ezbookkeeping/pkg/models"
	"github.com/mayswind/ezbookkeeping/pkg/utils"
)

type twoFactorRecoveryCodeTestDatabase struct {
	datastore.Database
	records map[string]models.TwoFactorRecoveryCode
}

type twoFactorRecoveryCodeTestSession struct {
	datastore.DatabaseSession
	database *twoFactorRecoveryCodeTestDatabase
	args     []any
}

func (db *twoFactorRecoveryCodeTestDatabase) NewSession(c core.Context) datastore.DatabaseSession {
	return &twoFactorRecoveryCodeTestSession{database: db}
}

func (db *twoFactorRecoveryCodeTestDatabase) DoTransaction(c core.Context, fn func(datastore.DatabaseSession) error) error {
	return fn(db.NewSession(c))
}

func (s *twoFactorRecoveryCodeTestSession) Cols(columns ...string) datastore.DatabaseSession {
	return s
}

func (s *twoFactorRecoveryCodeTestSession) Where(query any, args ...any) datastore.DatabaseSession {
	s.args = args
	return s
}

func (s *twoFactorRecoveryCodeTestSession) Find(rowsSlicePtr any, condiBean ...any) error {
	rows, ok := rowsSlicePtr.(*[]*models.TwoFactorRecoveryCode)

	if !ok || len(s.args) < 2 {
		return nil
	}

	uid, ok := s.args[0].(int64)

	if !ok {
		return nil
	}

	unusedOnly, ok := s.args[1].(bool)

	if !ok {
		return nil
	}

	for _, record := range s.database.records {
		if record.Uid == uid && (!unusedOnly || !record.Used) {
			matchedRecord := record
			*rows = append(*rows, &matchedRecord)
		}
	}

	return nil
}

func (s *twoFactorRecoveryCodeTestSession) Update(bean any, condiBean ...any) (int64, error) {
	updated, ok := bean.(*models.TwoFactorRecoveryCode)

	if !ok || len(s.args) < 3 {
		return 0, nil
	}

	uid, ok := s.args[0].(int64)

	if !ok {
		return 0, nil
	}

	recoveryCode, ok := s.args[1].(string)

	if !ok {
		return 0, nil
	}

	unusedOnly, ok := s.args[2].(bool)

	if !ok {
		return 0, nil
	}

	key := fmt.Sprintf("%d:%s", uid, recoveryCode)
	record, exists := s.database.records[key]

	if !exists || (unusedOnly && record.Used) {
		return 0, nil
	}

	record.Used = updated.Used
	record.UsedUnixTime = updated.UsedUnixTime
	s.database.records[key] = record

	return 1, nil
}

func initializeTwoFactorAuthorizationServiceTest(t *testing.T, records map[string]models.TwoFactorRecoveryCode) *TwoFactorAuthorizationService {
	t.Helper()

	userStore, err := datastore.NewDataStore(&twoFactorRecoveryCodeTestDatabase{records: records})
	require.NoError(t, err)

	return &TwoFactorAuthorizationService{
		ServiceUsingDB: ServiceUsingDB{
			container: &datastore.DataStoreContainer{UserStore: userStore},
		},
	}
}

func TestUseUserTwoFactorRecoveryCode_AcceptsCurrentHash(t *testing.T) {
	recoveryCode := "abc12-def34"
	encodedCode := utils.EncodePassword(recoveryCode, "salt")
	records := map[string]models.TwoFactorRecoveryCode{
		"123:" + encodedCode: {Uid: 123, RecoveryCode: encodedCode},
	}
	service := initializeTwoFactorAuthorizationServiceTest(t, records)

	err := service.UseUserTwoFactorRecoveryCode(core.NewNullContext(), 123, recoveryCode, "salt")
	require.NoError(t, err)
	assert.True(t, records["123:"+encodedCode].Used)
}

func TestUseUserTwoFactorRecoveryCode_AcceptsLegacyHash(t *testing.T) {
	legacyCode := "QrpKShMygoe4Ym4ibnA7cNDzCcSonBkgFl69IrtnDmp3oROft3/Td/DNXjsweosa"
	records := map[string]models.TwoFactorRecoveryCode{
		"123:" + legacyCode: {Uid: 123, RecoveryCode: legacyCode},
	}
	service := initializeTwoFactorAuthorizationServiceTest(t, records)

	err := service.UseUserTwoFactorRecoveryCode(core.NewNullContext(), 123, "foobar", "salt")
	require.NoError(t, err)
	assert.True(t, records["123:"+legacyCode].Used)
}

func TestUseUserTwoFactorRecoveryCode_RejectsWrongCode(t *testing.T) {
	encodedCode := utils.EncodePassword("abc12-def34", "salt")
	records := map[string]models.TwoFactorRecoveryCode{
		"123:" + encodedCode: {Uid: 123, RecoveryCode: encodedCode},
	}
	service := initializeTwoFactorAuthorizationServiceTest(t, records)

	err := service.UseUserTwoFactorRecoveryCode(core.NewNullContext(), 123, "wrong-code", "salt")
	assert.ErrorIs(t, err, errs.ErrTwoFactorRecoveryCodeNotExist)
	assert.False(t, records["123:"+encodedCode].Used)
}
