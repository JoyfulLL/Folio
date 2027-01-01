package settings

import (
	"os"
	"path/filepath"
	"sync"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gopkg.in/ini.v1"

	"github.com/mayswind/ezbookkeeping/pkg/errs"
)

func newSecretKeyTestConfig(t *testing.T) *Config {
	t.Helper()
	t.Setenv("FOLIO_SECURITY_SECRET_KEY", "")
	t.Setenv("FOLIOCFP_SECURITY_SECRET_KEY", "")

	return &Config{WorkingPath: t.TempDir()}
}

func loadSecretKeyTestIni(t *testing.T, content string) *ini.File {
	t.Helper()

	configFile, err := ini.Load([]byte(content))
	require.NoError(t, err)

	return configFile
}

func TestLoadConfiguration_GeneratesSecretKeyWhenUnset(t *testing.T) {
	t.Setenv("FOLIO_SECURITY_SECRET_KEY", "")
	t.Setenv("FOLIOCFP_SECURITY_SECRET_KEY", "")

	workingPath := t.TempDir()

	for _, directory := range []string{"conf", "public", "data", "storage", "log"} {
		require.NoError(t, os.MkdirAll(filepath.Join(workingPath, directory), 0700))
	}

	t.Setenv("FOLIO_WORK_DIR", workingPath)

	configFilePath := filepath.Join(workingPath, "conf", "folio.ini")
	template, err := os.ReadFile("../../conf/folio.ini")
	require.NoError(t, err)
	require.NoError(t, os.WriteFile(configFilePath, template, 0600))

	config, err := LoadConfiguration(configFilePath)
	require.NoError(t, err)

	assert.True(t, config.SecretKeyGenerated)
	assert.False(t, config.SecretKeyNoSet)
	assert.Len(t, config.SecretKey, defaultSecretKeyLength)
	assert.Equal(t, filepath.Join(workingPath, "data", defaultSecretKeyFileName), config.SecretKeyFilePath)
}

func TestResolveSecretKey_ConfiguredValueWins(t *testing.T) {
	config := newSecretKeyTestConfig(t)

	err := resolveSecretKey(config, loadSecretKeyTestIni(t, "[security]\nsecret_key = explicit-key\n"), "security")
	require.NoError(t, err)

	assert.Equal(t, "explicit-key", config.SecretKey)
	assert.False(t, config.SecretKeyNoSet)
	assert.False(t, config.SecretKeyGenerated)

	_, err = os.Stat(filepath.Join(config.WorkingPath, "data", defaultSecretKeyFileName))
	assert.True(t, os.IsNotExist(err))
}

func TestResolveSecretKey_EnvironmentValueWins(t *testing.T) {
	config := newSecretKeyTestConfig(t)
	t.Setenv("FOLIO_SECURITY_SECRET_KEY", "env-key")

	err := resolveSecretKey(config, loadSecretKeyTestIni(t, "[security]\nsecret_key =\n"), "security")
	require.NoError(t, err)

	assert.Equal(t, "env-key", config.SecretKey)
	assert.False(t, config.SecretKeyGenerated)

	_, err = os.Stat(filepath.Join(config.WorkingPath, "data", defaultSecretKeyFileName))
	assert.True(t, os.IsNotExist(err))
}

func TestResolveSecretKey_GeneratesAndReusesKeyFile(t *testing.T) {
	config := newSecretKeyTestConfig(t)
	configFile := loadSecretKeyTestIni(t, "[security]\nsecret_key =\n")

	require.NoError(t, resolveSecretKey(config, configFile, "security"))
	require.True(t, config.SecretKeyGenerated)
	assert.False(t, config.SecretKeyNoSet)
	assert.Len(t, config.SecretKey, defaultSecretKeyLength)

	info, err := os.Stat(config.SecretKeyFilePath)
	require.NoError(t, err)
	assert.Equal(t, os.FileMode(0600), info.Mode().Perm())

	secondConfig := &Config{WorkingPath: config.WorkingPath}
	require.NoError(t, resolveSecretKey(secondConfig, configFile, "security"))
	assert.True(t, secondConfig.SecretKeyGenerated)
	assert.Equal(t, config.SecretKey, secondConfig.SecretKey)
}

func TestResolveSecretKey_WhitespaceOnlyValueGeneratesKey(t *testing.T) {
	config := newSecretKeyTestConfig(t)
	t.Setenv("FOLIO_SECURITY_SECRET_KEY", "   \n")

	err := resolveSecretKey(config, loadSecretKeyTestIni(t, "[security]\nsecret_key =\n"), "security")
	require.NoError(t, err)
	assert.True(t, config.SecretKeyGenerated)
	assert.Len(t, config.SecretKey, defaultSecretKeyLength)
}

func TestResolveSecretKey_EmptyKeyFileReturnsError(t *testing.T) {
	config := newSecretKeyTestConfig(t)
	dataPath := filepath.Join(config.WorkingPath, "data")
	require.NoError(t, os.MkdirAll(dataPath, 0700))
	require.NoError(t, os.WriteFile(filepath.Join(dataPath, defaultSecretKeyFileName), nil, 0600))

	err := resolveSecretKey(config, loadSecretKeyTestIni(t, "[security]\nsecret_key =\n"), "security")
	require.Error(t, err)
	assert.Contains(t, err.Error(), "is empty")
}

func TestGenerateSecretKey_ProducesRandomAlphanumericKey(t *testing.T) {
	firstKey, err := generateSecretKey(defaultSecretKeyLength)
	require.NoError(t, err)
	assert.Len(t, firstKey, defaultSecretKeyLength)

	for _, char := range firstKey {
		assert.Contains(t, secretKeyCharacters, string(char))
	}

	secondKey, err := generateSecretKey(defaultSecretKeyLength)
	require.NoError(t, err)
	assert.NotEqual(t, firstKey, secondKey)
}

func TestResolveSecretKey_ConcurrentStartsShareOneKey(t *testing.T) {
	config := newSecretKeyTestConfig(t)

	const starts = 8
	configFiles := make([]*ini.File, starts)

	for i := range configFiles {
		configFiles[i] = loadSecretKeyTestIni(t, "[security]\nsecret_key =\n")
	}

	keys := make(chan string, starts)
	errs := make(chan error, starts)
	var waitGroup sync.WaitGroup

	for i := 0; i < starts; i++ {
		waitGroup.Add(1)

		go func(index int) {
			defer waitGroup.Done()

			startedConfig := &Config{WorkingPath: config.WorkingPath}
			err := resolveSecretKey(startedConfig, configFiles[index], "security")

			if err != nil {
				errs <- err
				return
			}

			keys <- startedConfig.SecretKey
		}(i)
	}

	waitGroup.Wait()
	close(keys)
	close(errs)

	for err := range errs {
		require.NoError(t, err)
	}

	uniqueKeys := make(map[string]struct{})

	for key := range keys {
		assert.Len(t, key, defaultSecretKeyLength)
		uniqueKeys[key] = struct{}{}
	}

	assert.Len(t, uniqueKeys, 1)
}

func clearLarkBotEnvironment(t *testing.T) {
	t.Helper()

	for _, key := range []string{
		"FOLIO_LARK_BOT_ENABLED",
		"FOLIO_LARK_BOT_DOMAIN",
		"FOLIO_LARK_BOT_APP_ID",
		"FOLIO_LARK_BOT_APP_SECRET",
		"FOLIO_LARK_BOT_USER_ID",
		"FOLIO_LARK_BOT_USERNAME",
		"FOLIO_LARK_BOT_ALLOWED_OPEN_IDS",
		"FOLIO_LARK_BOT_TIMEZONE",
	} {
		t.Setenv(key, "")
	}
}

func TestLoadLarkBotConfiguration_Defaults(t *testing.T) {
	clearLarkBotEnvironment(t)
	configFile := loadSecretKeyTestIni(t, "[lark_bot]\nenabled = true\napp_id = cli_test\napp_secret = secret_test\n")
	config := &Config{}

	err := loadLarkBotConfiguration(config, configFile, "lark_bot")

	require.NoError(t, err)
	require.NotNil(t, config.LarkBotConfig)
	assert.True(t, config.LarkBotConfig.Enabled)
	assert.Equal(t, "lark", config.LarkBotConfig.Domain)
	assert.Equal(t, "cli_test", config.LarkBotConfig.AppId)
	assert.Equal(t, "secret_test", config.LarkBotConfig.AppSecret)
	assert.Equal(t, int64(0), config.LarkBotConfig.UserId)
	assert.Equal(t, "", config.LarkBotConfig.Username)
	assert.Equal(t, "Asia/Shanghai", config.LarkBotConfig.TimezoneName)
	assert.Empty(t, config.LarkBotConfig.AllowedOpenIds)
}

func TestLoadLarkBotConfiguration_CustomValues(t *testing.T) {
	clearLarkBotEnvironment(t)
	configFile := loadSecretKeyTestIni(t, "[lark_bot]\nenabled = true\ndomain = feishu\napp_id = cli_test\napp_secret = secret_test\nuser_id = 7\nusername = tester\nallowed_open_ids = ou_1, ou_2 ,\ntimezone = Asia/Tokyo\n")
	config := &Config{}

	err := loadLarkBotConfiguration(config, configFile, "lark_bot")

	require.NoError(t, err)
	require.NotNil(t, config.LarkBotConfig)
	assert.Equal(t, "feishu", config.LarkBotConfig.Domain)
	assert.Equal(t, int64(7), config.LarkBotConfig.UserId)
	assert.Equal(t, "tester", config.LarkBotConfig.Username)
	assert.Equal(t, []string{"ou_1", "ou_2"}, config.LarkBotConfig.AllowedOpenIds)
	assert.Equal(t, "Asia/Tokyo", config.LarkBotConfig.TimezoneName)
}

func TestLoadLarkBotConfiguration_InvalidValues(t *testing.T) {
	clearLarkBotEnvironment(t)

	config := &Config{}
	err := loadLarkBotConfiguration(config, loadSecretKeyTestIni(t, "[lark_bot]\ndomain = invalid\n"), "lark_bot")
	assert.ErrorIs(t, err, errs.ErrInvalidLarkBotDomain)

	config = &Config{}
	err = loadLarkBotConfiguration(config, loadSecretKeyTestIni(t, "[lark_bot]\nuser_id = -1\n"), "lark_bot")
	assert.ErrorIs(t, err, errs.ErrInvalidLarkBotUserId)

	config = &Config{}
	err = loadLarkBotConfiguration(config, loadSecretKeyTestIni(t, "[lark_bot]\nuser_id = 0\n"), "lark_bot")
	assert.NoError(t, err)
	assert.Equal(t, int64(0), config.LarkBotConfig.UserId)

	config = &Config{}
	err = loadLarkBotConfiguration(config, loadSecretKeyTestIni(t, "[lark_bot]\ntimezone = Invalid/Timezone\n"), "lark_bot")
	assert.ErrorIs(t, err, errs.ErrInvalidLarkBotTimezone)
}

func TestLoadConfigurationWithOverrides_Precedence(t *testing.T) {
	workingPath := t.TempDir()

	for _, directory := range []string{"conf", "public", "data", "storage", "log"} {
		require.NoError(t, os.MkdirAll(filepath.Join(workingPath, directory), 0700))
	}

	t.Setenv("FOLIO_WORK_DIR", workingPath)
	t.Setenv("FOLIO_SERVER_DOMAIN", "env.example.com")
	t.Setenv("FOLIO_DATABASE_PASSWD", "env-db-passwd")
	t.Setenv("FOLIOCFP_SECURITY_SECRET_KEY", "")

	configFilePath := filepath.Join(workingPath, "conf", "folio.ini")
	template, err := os.ReadFile("../../conf/folio.ini")
	require.NoError(t, err)
	require.NoError(t, os.WriteFile(configFilePath, template, 0600))

	overrides := map[string]map[string]string{
		"server":   {"domain": "cli.example.com", "http_port": "9090"},
		"database": {"passwd": "cli-db-passwd"},
		"security": {"secret_key": "cli-secret-key"},
	}

	config, err := LoadConfigurationWithOverrides(configFilePath, overrides)
	require.NoError(t, err)

	assert.Equal(t, "cli.example.com", config.Domain)
	assert.Equal(t, uint16(9090), config.HttpPort)
	assert.Equal(t, "http://cli.example.com:9090/", config.RootUrl)
	assert.Equal(t, "cli-db-passwd", config.DatabaseConfig.DatabasePassword)
	assert.Equal(t, "cli-secret-key", config.SecretKey)
	assert.False(t, config.SecretKeyGenerated)

	_, err = os.Stat(filepath.Join(workingPath, "data", defaultSecretKeyFileName))
	assert.True(t, os.IsNotExist(err))

	activeConfigOverridesMutex.RLock()
	assert.Nil(t, activeConfigOverrides)
	activeConfigOverridesMutex.RUnlock()
}
