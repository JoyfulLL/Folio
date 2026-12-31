package cmd

import (
	"bufio"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"

	"github.com/urfave/cli/v3"
	"gopkg.in/ini.v1"

	"github.com/mayswind/ezbookkeeping/pkg/core"
	"github.com/mayswind/ezbookkeeping/pkg/settings"
)

// defaultConfigTemplate holds the full conf/folio.ini embedded in the binary,
// so `folio setup` can generate a complete valid config even when no conf/
// directory is present beside the executable.
var defaultConfigTemplate string

// SetDefaultConfigTemplate provides the embedded config template to setup
func SetDefaultConfigTemplate(template string) {
	defaultConfigTemplate = template
}

// Setup represents the setup command
var Setup = &cli.Command{
	Name:  "setup",
	Usage: "Interactively create or update folio.ini configuration",
	Flags: append([]cli.Flag{
		&cli.BoolFlag{
			Name:    "non-interactive",
			Aliases: []string{"y"},
			Usage:   "Do not prompt; use flag values, existing values or defaults",
		},
	}, configOverrideFlags()...),
	Action: bindAction(runSetup),
}

type setupPrompter struct {
	reader         *bufio.Reader
	out            io.Writer
	nonInteractive bool
}

func runSetup(c *core.CliContext) error {
	configFilePath := c.String("conf-path")

	if configFilePath == "" {
		defaultPath, err := settings.GetDefaultConfigFilePathForWrite()
		if err != nil {
			return err
		}
		configFilePath = defaultPath
	}

	configFile, err := loadSetupIni(configFilePath)
	if err != nil {
		return err
	}

	answers := configOverridesFromCli(c)
	prompter := &setupPrompter{
		reader:         bufio.NewReader(os.Stdin),
		out:            os.Stdout,
		nonInteractive: c.Bool("non-interactive"),
	}

	if err = collectSetupAnswers(prompter, configFile, answers); err != nil {
		return err
	}

	if err = validateSetupAnswers(configFile, answers); err != nil {
		return err
	}

	backupPath, err := writeSetupIni(configFilePath, configFile, answers)
	if err != nil {
		return err
	}

	printSetupSummary(configFilePath, backupPath, configFile, answers)
	return nil
}

func loadSetupIni(configFilePath string) (*ini.File, error) {
	loadOptions := ini.LoadOptions{IgnoreInlineComment: true}

	if _, err := os.Stat(configFilePath); err == nil {
		return ini.LoadSources(loadOptions, configFilePath)
	} else if !os.IsNotExist(err) {
		return nil, err
	}

	var configFile *ini.File
	var err error

	if defaultConfigTemplate != "" {
		configFile, err = ini.LoadSources(loadOptions, []byte(defaultConfigTemplate))
		if err != nil {
			return nil, err
		}
	} else {
		templatePath, err := settings.GetDefaultConfigFilePathForWrite()
		if err != nil {
			return nil, err
		}

		if templatePath != configFilePath {
			if _, err = os.Stat(templatePath); err == nil {
				if configFile, err = ini.LoadSources(loadOptions, templatePath); err != nil {
					return nil, err
				}
			}
		}
	}

	if configFile == nil {
		configFile = ini.Empty()
	}

	seedMinimalSetupIni(configFile)
	return configFile, nil
}

// seedMinimalSetupIni fills the mandatory keys expected by LoadConfiguration so
// a setup run without the bundled conf/folio.ini template still produces a valid file.
func seedMinimalSetupIni(configFile *ini.File) {
	defaults := map[string]map[string]string{
		"global": {"mode": "production"},
		"server": {
			"protocol":         "http",
			"http_addr":        "0.0.0.0",
			"http_port":        "8080",
			"domain":           "localhost",
			"root_url":         "%(protocol)s://%(domain)s:%(http_port)s/",
			"static_root_path": "public",
		},
		"log":      {"mode": "console", "level": "info"},
		"storage":  {"type": "local_filesystem", "local_filesystem_path": "storage/"},
		"database": {"type": "sqlite3", "db_path": "data/folio.db"},
		"mail":     {"enable_smtp": "false", "smtp_host": "127.0.0.1:25"},
		"security": {"secret_key": ""},
	}

	for sectionName, items := range defaults {
		section := configFile.Section(sectionName)
		for keyName, value := range items {
			if !section.HasKey(keyName) {
				section.Key(keyName).SetValue(value)
			}
		}
	}
}

func setupIniValue(configFile *ini.File, section, key string) string {
	iniSection := configFile.Section(section)
	if !iniSection.HasKey(key) {
		return ""
	}
	return iniSection.Key(key).Value()
}

func collectSetupAnswers(p *setupPrompter, configFile *ini.File, answers map[string]map[string]string) error {
	get := func(section, key, fallback string) string {
		value := setupIniValue(configFile, section, key)
		if value == "" {
			return fallback
		}
		return value
	}

	ensureSection := func(section string) {
		if answers[section] == nil {
			answers[section] = make(map[string]string)
		}
	}

	set := func(section, key, value string) {
		ensureSection(section)
		answers[section][key] = value
	}

	isPrefilled := func(section, key string) bool {
		_, ok := answers[section][key]
		return ok
	}

	askString := func(section, key, label, fallback string) error {
		if isPrefilled(section, key) {
			return nil
		}
		value, err := p.ask(label, get(section, key, fallback), false)
		if err != nil {
			return err
		}
		set(section, key, value)
		return nil
	}

	askSecret := func(section, key, label string) error {
		if isPrefilled(section, key) {
			return nil
		}
		value, err := p.ask(label, setupIniValue(configFile, section, key), true)
		if err != nil {
			return err
		}
		set(section, key, value)
		return nil
	}

	fmt.Fprintln(p.out, "Folio setup")
	fmt.Fprintln(p.out, "Press Enter to keep the value in brackets. Secret input is hidden when attached to a terminal.")
	fmt.Fprintln(p.out)

	fmt.Fprintln(p.out, "[server]")
	if err := askString("server", "domain", "Domain", "localhost"); err != nil {
		return err
	}
	if err := askString("server", "http_addr", "HTTP bind address", "0.0.0.0"); err != nil {
		return err
	}
	if err := askString("server", "http_port", "HTTP port", "8080"); err != nil {
		return err
	}

	fmt.Fprintln(p.out)
	fmt.Fprintln(p.out, "[database]")
	if err := askString("database", "type", "Database type (sqlite3/mysql/postgres)", "sqlite3"); err != nil {
		return err
	}

	dbType := get("database", "type", "sqlite3")
	if v, ok := answers["database"]["type"]; ok {
		dbType = v
	}
	if dbType != settings.MySqlDbType && dbType != settings.PostgresDbType && dbType != settings.Sqlite3DbType {
		return fmt.Errorf("invalid database type %q, must be sqlite3, mysql or postgres", dbType)
	}

	if dbType == "sqlite3" {
		if err := askString("database", "db_path", "SQLite database file", "data/folio.db"); err != nil {
			return err
		}
	} else {
		defaultHost := "127.0.0.1:3306"
		defaultUser := "root"
		if dbType == "postgres" {
			defaultHost = "127.0.0.1:5432"
			defaultUser = "postgres"
		}
		if err := askString("database", "host", "Database host:port", defaultHost); err != nil {
			return err
		}
		if err := askString("database", "name", "Database name", "folio"); err != nil {
			return err
		}
		if err := askString("database", "user", "Database user", defaultUser); err != nil {
			return err
		}
		if err := askSecret("database", "passwd", "Database password"); err != nil {
			return err
		}
	}

	fmt.Fprintln(p.out)
	fmt.Fprintln(p.out, "[mail]")
	enableSMTP := get("mail", "enable_smtp", "false") == "true"
	if v, ok := answers["mail"]["enable_smtp"]; ok {
		enableSMTP = v == "true"
	} else if !p.nonInteractive {
		var err error
		enableSMTP, err = p.askYesNo("Enable SMTP", enableSMTP)
		if err != nil {
			return err
		}
		set("mail", "enable_smtp", strconv.FormatBool(enableSMTP))
	}

	if enableSMTP {
		if err := askString("mail", "smtp_host", "SMTP host:port", "127.0.0.1:25"); err != nil {
			return err
		}
		if err := askString("mail", "smtp_user", "SMTP user", ""); err != nil {
			return err
		}
		if err := askSecret("mail", "smtp_passwd", "SMTP password"); err != nil {
			return err
		}
		if err := askString("mail", "from_address", "Mail From address", ""); err != nil {
			return err
		}
	}

	fmt.Fprintln(p.out)
	fmt.Fprintln(p.out, "[security]")
	if !isPrefilled("security", "secret_key") {
		label := "Secret key (Enter to auto-generate on first run, or type 'generate')"
		existingKey := setupIniValue(configFile, "security", "secret_key")
		value, err := p.ask(label, existingKey, true)
		if err != nil {
			return err
		}
		if value == "generate" {
			value, err = settings.GenerateSecretKey()
			if err != nil {
				return err
			}
		}
		set("security", "secret_key", value)
	}

	return nil
}

func validateSetupAnswers(configFile *ini.File, answers map[string]map[string]string) error {
	get := func(section, key string) string {
		if items, ok := answers[section]; ok {
			if value, ok := items[key]; ok {
				return value
			}
		}
		return setupIniValue(configFile, section, key)
	}

	dbType := get("database", "type")
	if dbType != settings.MySqlDbType && dbType != settings.PostgresDbType && dbType != settings.Sqlite3DbType {
		return fmt.Errorf("invalid database type %q, must be sqlite3, mysql or postgres", dbType)
	}

	portStr := get("server", "http_port")
	if portStr == "" {
		return fmt.Errorf("http_port must not be empty")
	}
	port, err := strconv.ParseUint(portStr, 10, 16)
	if err != nil || port < 1 {
		return fmt.Errorf("invalid http_port %q, must be between 1 and 65535", portStr)
	}

	if dbType != settings.Sqlite3DbType {
		if get("database", "host") == "" {
			return fmt.Errorf("database host must not be empty for %s", dbType)
		}
		if get("database", "name") == "" {
			return fmt.Errorf("database name must not be empty for %s", dbType)
		}
	}

	if get("mail", "enable_smtp") == "true" && get("mail", "smtp_host") == "" {
		return fmt.Errorf("smtp_host must not be empty when SMTP is enabled")
	}

	return nil
}

func applySetupAnswers(configFile *ini.File, answers map[string]map[string]string) {
	for sectionName, items := range answers {
		section := configFile.Section(sectionName)
		for keyName, value := range items {
			section.Key(keyName).SetValue(value)
		}
	}
}

func writeSetupIni(configFilePath string, configFile *ini.File, answers map[string]map[string]string) (string, error) {
	applySetupAnswers(configFile, answers)

	directory := filepath.Dir(configFilePath)
	if err := os.MkdirAll(directory, 0755); err != nil {
		return "", err
	}

	backupPath := configFilePath + ".bak"
	if _, err := os.Stat(configFilePath); err == nil {
		content, err := os.ReadFile(configFilePath)
		if err != nil {
			return "", err
		}
		if err = os.WriteFile(backupPath, content, 0600); err != nil {
			return "", err
		}
	} else if !os.IsNotExist(err) {
		return "", err
	}

	temporaryFile, err := os.CreateTemp(directory, ".folio-ini-*")
	if err != nil {
		return "", err
	}
	temporaryPath := temporaryFile.Name()

	_, writeErr := configFile.WriteTo(temporaryFile)
	chmodErr := temporaryFile.Chmod(0600)
	closeErr := temporaryFile.Close()

	if writeErr != nil || chmodErr != nil || closeErr != nil {
		_ = os.Remove(temporaryPath)
		if writeErr != nil {
			return "", writeErr
		}
		if chmodErr != nil {
			return "", chmodErr
		}
		return "", closeErr
	}

	if runtime.GOOS == "windows" {
		_ = os.Remove(configFilePath)
	}

	if err = os.Rename(temporaryPath, configFilePath); err != nil {
		_ = os.Remove(temporaryPath)
		return "", err
	}

	if _, err = os.Stat(backupPath); err != nil {
		return "", nil
	}
	return backupPath, nil
}

func printSetupSummary(configFilePath, backupPath string, configFile *ini.File, answers map[string]map[string]string) {
	get := func(section, key string) string {
		if items, ok := answers[section]; ok {
			if value, ok := items[key]; ok {
				return value
			}
		}
		return setupIniValue(configFile, section, key)
	}

	fmt.Fprintf(os.Stdout, "\nConfiguration saved to %s\n", configFilePath)
	if backupPath != "" {
		fmt.Fprintf(os.Stdout, "Previous configuration backed up to %s\n", backupPath)
	}
	fmt.Fprintf(os.Stdout, "Server: %s:%s (domain %s)\n", get("server", "http_addr"), get("server", "http_port"), get("server", "domain"))
	fmt.Fprintf(os.Stdout, "Database: %s\n", get("database", "type"))
	if get("mail", "enable_smtp") == "true" {
		fmt.Fprintf(os.Stdout, "SMTP: enabled (%s)\n", get("mail", "smtp_host"))
	} else {
		fmt.Fprintln(os.Stdout, "SMTP: disabled")
	}

	if get("security", "secret_key") != "" {
		fmt.Fprintln(os.Stdout, "Secret key: configured (keep a safe offline backup; changing it invalidates tokens and 2FA)")
	} else {
		fmt.Fprintln(os.Stdout, "Secret key: will be auto-generated into data/secret.key on first run (back it up with your database)")
	}

	fmt.Fprintf(os.Stdout, "\nStart Folio with:\n  folio server run --conf-path=%s\n", configFilePath)
}

func (p *setupPrompter) ask(label, defaultValue string, secret bool) (string, error) {
	if p.nonInteractive {
		return defaultValue, nil
	}

	display := defaultValue
	if secret && defaultValue != "" {
		display = "(hidden, Enter to keep)"
	} else if display == "" {
		display = "empty"
	}

	fmt.Fprintf(p.out, "%s [%s]: ", label, display)

	value, err := p.readln(secret)
	if err != nil {
		return "", err
	}

	value = strings.TrimSpace(value)
	if value == "" {
		return defaultValue, nil
	}
	return value, nil
}

func (p *setupPrompter) askYesNo(label string, defaultYes bool) (bool, error) {
	defaultValue := "n"
	choices := "(y/N)"
	if defaultYes {
		defaultValue = "y"
		choices = "(Y/n)"
	}

	value, err := p.ask(label+" "+choices, defaultValue, false)
	if err != nil {
		return false, err
	}

	switch strings.ToLower(value) {
	case "y", "yes":
		return true, nil
	case "n", "no":
		return false, nil
	default:
		return false, fmt.Errorf("invalid answer %q, expected y or n", value)
	}
}

func (p *setupPrompter) readln(secret bool) (string, error) {
	echoDisabled := false
	if secret {
		restore, err := setTerminalEcho(false)
		if err == nil {
			defer restore()
			echoDisabled = true
		}
	}

	line, err := p.reader.ReadString('\n')
	if echoDisabled {
		fmt.Fprintln(p.out)
	}
	if err != nil && err != io.EOF {
		return "", err
	}
	if err == io.EOF && line == "" {
		return "", io.EOF
	}
	return line, nil
}
