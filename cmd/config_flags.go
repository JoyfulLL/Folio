package cmd

import (
	"fmt"
	"strconv"

	"github.com/urfave/cli/v3"

	"github.com/mayswind/ezbookkeeping/pkg/core"
)

type configOverrideSpec struct {
	flagName string
	section  string
	itemName string
	kind     string
	usage    string
}

// configOverrideSpecs defines the common configuration items that can be
// supplied as CLI flags (and prefilled in `folio setup`). All other settings
// remain available through the config file and FOLIO_<SECTION>_<KEY> env vars.
var configOverrideSpecs = []configOverrideSpec{
	{"db-type", "database", "type", "string", "Database type (sqlite3, mysql, postgres)"},
	{"db-host", "database", "host", "string", "Database host and port (mysql/postgres)"},
	{"db-name", "database", "name", "string", "Database name (mysql/postgres)"},
	{"db-user", "database", "user", "string", "Database user (mysql/postgres)"},
	{"db-passwd", "database", "passwd", "string", "Database password (mysql/postgres)"},
	{"db-path", "database", "db_path", "string", "SQLite database file path (sqlite3)"},
	{"smtp-enabled", "mail", "enable_smtp", "bool", "Enable sending mail via SMTP"},
	{"smtp-host", "mail", "smtp_host", "string", "SMTP server host and port"},
	{"smtp-user", "mail", "smtp_user", "string", "SMTP user name"},
	{"smtp-passwd", "mail", "smtp_passwd", "string", "SMTP password"},
	{"smtp-from", "mail", "from_address", "string", "Mail From address"},
	{"http-addr", "server", "http_addr", "string", "HTTP bind address"},
	{"http-port", "server", "http_port", "int", "HTTP port (1-65535)"},
	{"domain", "server", "domain", "string", "Domain name used to access Folio"},
	{"secret-key", "security", "secret_key", "string", "Secret key used for signing tokens"},
}

func configOverrideFlags() []cli.Flag {
	flags := make([]cli.Flag, 0, len(configOverrideSpecs))

	for _, spec := range configOverrideSpecs {
		switch spec.kind {
		case "bool":
			flags = append(flags, &cli.BoolFlag{
				Name:  spec.flagName,
				Usage: spec.usage,
			})
		case "int":
			flags = append(flags, &cli.IntFlag{
				Name:  spec.flagName,
				Usage: spec.usage,
				Validator: func(port int) error {
					if port < 1 || port > 65535 {
						return fmt.Errorf("invalid port %d, must be between 1 and 65535", port)
					}
					return nil
				},
			})
		default:
			flags = append(flags, &cli.StringFlag{
				Name:  spec.flagName,
				Usage: spec.usage,
			})
		}
	}

	return flags
}

func configOverridesFromCli(c *core.CliContext) map[string]map[string]string {
	overrides := make(map[string]map[string]string)

	for _, spec := range configOverrideSpecs {
		if !c.IsSet(spec.flagName) {
			continue
		}

		if overrides[spec.section] == nil {
			overrides[spec.section] = make(map[string]string)
		}

		var value string

		switch spec.kind {
		case "bool":
			value = strconv.FormatBool(c.Bool(spec.flagName))
		case "int":
			value = strconv.Itoa(c.Int(spec.flagName))
		default:
			value = c.String(spec.flagName)
		}

		overrides[spec.section][spec.itemName] = value
	}

	return overrides
}
