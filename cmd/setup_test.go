package cmd

import (
	"bufio"
	"bytes"
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/urfave/cli/v3"
	"gopkg.in/ini.v1"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
)

func runSetupCommand(t *testing.T, args []string) error {
	t.Helper()

	_, thisFile, _, ok := runtime.Caller(0)
	require.True(t, ok)
	template, err := os.ReadFile(filepath.Join(filepath.Dir(thisFile), "..", "conf", "folio.ini"))
	require.NoError(t, err)
	SetDefaultConfigTemplate(string(template))
	t.Cleanup(func() { SetDefaultConfigTemplate("") })

	command := &cli.Command{
		Name:  "folio",
		Flags: []cli.Flag{&cli.StringFlag{Name: "conf-path"}},
		Commands: []*cli.Command{
			{
				Name:  "setup",
				Flags: append([]cli.Flag{&cli.BoolFlag{Name: "non-interactive", Aliases: []string{"y"}}}, configOverrideFlags()...),
				Action: func(ctx context.Context, cmd *cli.Command) error {
					return runSetup(core.WrapCilContext(ctx, cmd))
				},
			},
		},
	}

	return command.Run(context.Background(), append([]string{"folio", "setup"}, args...))
}

func TestConfigOverridesFromCli(t *testing.T) {
	var actual map[string]map[string]string

	command := &cli.Command{
		Name:  "test",
		Flags: configOverrideFlags(),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			actual = configOverridesFromCli(core.WrapCilContext(ctx, cmd))
			return nil
		},
	}

	err := command.Run(context.Background(), []string{
		"test",
		"--db-type=mysql",
		"--db-user=folio",
		"--db-passwd=",
		"--smtp-enabled",
		"--smtp-host=smtp.example.com:465",
		"--http-port=9090",
		"--secret-key=my-key",
	})
	require.NoError(t, err)

	assert.Equal(t, map[string]map[string]string{
		"database": {"type": "mysql", "user": "folio", "passwd": ""},
		"mail":     {"enable_smtp": "true", "smtp_host": "smtp.example.com:465"},
		"server":   {"http_port": "9090"},
		"security": {"secret_key": "my-key"},
	}, actual)
}

func TestCollectSetupAnswers_Interactive(t *testing.T) {
	configFile := ini.Empty()
	seedMinimalSetupIni(configFile)

	input := strings.Join([]string{
		"my.example.com",   // domain
		"",                 // http_addr (keep default)
		"9090",             // http_port
		"mysql",            // database type
		"",                 // database host (keep default)
		"mydb",             // database name
		"myuser",           // database user
		"dbpass",           // database password
		"y",                // enable SMTP
		"smtp.host:587",    // SMTP host
		"mailer",           // SMTP user
		"mailpass",         // SMTP password
		"mail@example.com", // From address
		"generate",         // secret key
	}, "\n") + "\n"

	var output bytes.Buffer
	prompter := &setupPrompter{
		reader: bufio.NewReader(strings.NewReader(input)),
		out:    &output,
	}
	answers := make(map[string]map[string]string)

	require.NoError(t, collectSetupAnswers(prompter, configFile, answers))
	assert.Equal(t, "my.example.com", answers["server"]["domain"])
	assert.Equal(t, "0.0.0.0", answers["server"]["http_addr"])
	assert.Equal(t, "9090", answers["server"]["http_port"])
	assert.Equal(t, "mysql", answers["database"]["type"])
	assert.Equal(t, "127.0.0.1:3306", answers["database"]["host"])
	assert.Equal(t, "mydb", answers["database"]["name"])
	assert.Equal(t, "myuser", answers["database"]["user"])
	assert.Equal(t, "dbpass", answers["database"]["passwd"])
	assert.Equal(t, "true", answers["mail"]["enable_smtp"])
	assert.Equal(t, "smtp.host:587", answers["mail"]["smtp_host"])
	assert.Equal(t, "mailer", answers["mail"]["smtp_user"])
	assert.Equal(t, "mailpass", answers["mail"]["smtp_passwd"])
	assert.Equal(t, "mail@example.com", answers["mail"]["from_address"])
	assert.Len(t, answers["security"]["secret_key"], 32)

	require.NoError(t, validateSetupAnswers(configFile, answers))
}

func TestValidateSetupAnswers_Errors(t *testing.T) {
	configFile := ini.Empty()
	seedMinimalSetupIni(configFile)

	err := validateSetupAnswers(configFile, map[string]map[string]string{
		"database": {"type": "oracle"},
	})
	assert.ErrorContains(t, err, "invalid database type")

	err = validateSetupAnswers(configFile, map[string]map[string]string{
		"server": {"http_port": "70000"},
	})
	assert.ErrorContains(t, err, "invalid http_port")

	err = validateSetupAnswers(configFile, map[string]map[string]string{
		"mail": {"enable_smtp": "true", "smtp_host": ""},
	})
	assert.ErrorContains(t, err, "smtp_host must not be empty")

	err = validateSetupAnswers(configFile, map[string]map[string]string{
		"database": {"type": "mysql", "host": "", "name": "folio"},
	})
	assert.ErrorContains(t, err, "database host must not be empty")
}

func TestWriteSetupIni_PreservesCommentsAndCreatesBackup(t *testing.T) {
	configFilePath := filepath.Join(t.TempDir(), "folio.ini")
	initial := "[global]\nmode = production\n# keep this comment\n\n[security]\nsecret_key =\n"
	require.NoError(t, os.WriteFile(configFilePath, []byte(initial), 0600))

	configFile, err := ini.LoadSources(ini.LoadOptions{IgnoreInlineComment: true}, []byte(initial))
	require.NoError(t, err)

	backupPath, err := writeSetupIni(configFilePath, configFile, map[string]map[string]string{
		"security": {"secret_key": "new-secret"},
		"server":   {"http_port": "8192"},
	})
	require.NoError(t, err)
	assert.Equal(t, configFilePath+".bak", backupPath)

	backup, err := os.ReadFile(backupPath)
	require.NoError(t, err)
	assert.Equal(t, initial, string(backup))

	content, err := os.ReadFile(configFilePath)
	require.NoError(t, err)
	assert.Contains(t, string(content), "# keep this comment")
	assert.Contains(t, string(content), "secret_key = new-secret")
	assert.Contains(t, string(content), "http_port")

	info, err := os.Stat(configFilePath)
	require.NoError(t, err)
	assert.Equal(t, os.FileMode(0600), info.Mode().Perm())
}

func TestRunSetup_NonInteractive(t *testing.T) {
	workingPath := t.TempDir()
	for _, directory := range []string{"conf", "public", "data", "storage", "log"} {
		require.NoError(t, os.MkdirAll(filepath.Join(workingPath, directory), 0700))
	}
	t.Setenv("FOLIO_WORK_DIR", workingPath)
	for _, key := range []string{
		"FOLIO_SERVER_DOMAIN", "FOLIO_SERVER_HTTP_PORT",
		"FOLIO_DATABASE_TYPE", "FOLIO_DATABASE_HOST", "FOLIO_DATABASE_NAME",
		"FOLIO_DATABASE_USER", "FOLIO_DATABASE_PASSWD",
		"FOLIO_MAIL_ENABLE_SMTP", "FOLIO_MAIL_SMTP_HOST", "FOLIO_MAIL_SMTP_USER",
		"FOLIO_MAIL_SMTP_PASSWD", "FOLIO_MAIL_FROM_ADDRESS", "FOLIO_SECURITY_SECRET_KEY",
	} {
		t.Setenv(key, "")
	}

	configFilePath := filepath.Join(workingPath, "conf", "folio.ini")
	err := runSetupCommand(t, []string{
		"--conf-path=" + configFilePath,
		"--non-interactive",
		"--domain=myserver.example.com",
		"--http-port=9091",
		"--db-type=mysql",
		"--db-host=db.example.com:3306",
		"--db-name=folio",
		"--db-user=folio_user",
		"--db-passwd=db_secret",
		"--smtp-enabled",
		"--smtp-host=smtp.example.com:465",
		"--smtp-user=mailer",
		"--smtp-passwd=smtp_secret",
		"--smtp-from=folio@example.com",
		"--secret-key=my-secret-key",
	})
	require.NoError(t, err)

	config, err := settings.LoadConfiguration(configFilePath)
	require.NoError(t, err)
	assert.Equal(t, "myserver.example.com", config.Domain)
	assert.Equal(t, uint16(9091), config.HttpPort)
	assert.Equal(t, "http://myserver.example.com:9091/", config.RootUrl)
	assert.Equal(t, settings.MySqlDbType, config.DatabaseConfig.DatabaseType)
	assert.Equal(t, "db.example.com:3306", config.DatabaseConfig.DatabaseHost)
	assert.Equal(t, "folio_user", config.DatabaseConfig.DatabaseUser)
	assert.Equal(t, "db_secret", config.DatabaseConfig.DatabasePassword)
	assert.True(t, config.EnableSMTP)
	assert.Equal(t, "smtp.example.com:465", config.SMTPConfig.SMTPHost)
	assert.Equal(t, "smtp_secret", config.SMTPConfig.SMTPPasswd)
	assert.Equal(t, "folio@example.com", config.SMTPConfig.FromAddress)
	assert.Equal(t, "my-secret-key", config.SecretKey)
}
