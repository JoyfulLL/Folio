//go:build darwin || freebsd || openbsd || netbsd || dragonfly

package cmd

import (
	"os"

	"golang.org/x/sys/unix"
)

func setTerminalEcho(enabled bool) (func(), error) {
	fd := int(os.Stdin.Fd())
	oldState, err := unix.IoctlGetTermios(fd, unix.TIOCGETA)
	if err != nil {
		return nil, err
	}

	state := *oldState
	if enabled {
		state.Lflag |= unix.ECHO
	} else {
		state.Lflag &^= unix.ECHO
	}

	if err := unix.IoctlSetTermios(fd, unix.TIOCSETA, &state); err != nil {
		return nil, err
	}

	return func() {
		_ = unix.IoctlSetTermios(fd, unix.TIOCSETA, oldState)
	}, nil
}
