//go:build !linux && !darwin && !freebsd && !openbsd && !netbsd && !dragonfly

package cmd

// setTerminalEcho is a no-op on platforms without termios support.
// Secret input on those platforms will be echoed by the terminal.
func setTerminalEcho(enabled bool) (func(), error) {
	return func() {}, nil
}
