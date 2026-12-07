import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';

export function UnlockPage() {
    const navigate = useNavigate();
    const [password, setPassword] = useState('');

    function unlock(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        showSnackbarMessage('Application unlocked');
        navigate('/');
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-sm">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Unlock Application</h1>
                <p className="mt-1 text-center text-sm text-muted-foreground">
                    Please enter your password to unlock application.
                </p>
                <form className="mt-5 space-y-3" onSubmit={unlock}>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Password</span>
                        <input
                            type="password"
                            autoComplete="current-password"
                            placeholder="Your password"
                            className="folio-input"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                        />
                    </label>
                    <GlassButton material="tinted" className="w-full bg-primary text-primary-foreground" type="submit">
                        Unlock
                    </GlassButton>
                </form>
                <p className="mt-4 text-center text-xs text-muted-foreground">
                    <span className="me-1">Can&apos;t Unlock?</span>
                    <Link to="/login" className="underline underline-offset-2">
                        Re-login
                    </Link>
                </p>
            </GlassCard>
        </div>
    );
}
