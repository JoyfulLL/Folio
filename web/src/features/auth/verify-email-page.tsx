import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { resendVerifyEmail, verifyEmail } from '@/api/users';
import { mdiCheckCircleOutline } from '@mdi/js';

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unable to complete the request';
}

export function VerifyEmailPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token') ?? '';
    const email = searchParams.get('email') ?? '';
    const emailSent = searchParams.get('emailSent') === 'true';
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(Boolean(token));
    const [verified, setVerified] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!token) {
            setLoading(false);
            return;
        }

        let active = true;
        setLoading(true);
        verifyEmail(token)
            .then(() => {
                if (!active) return;
                setVerified(true);
                setError('');
                showSnackbarMessage('Email address is verified');
            })
            .catch((reason: unknown) => {
                if (!active) return;
                setVerified(false);
                setError(errorMessage(reason));
                showSnackbarMessage(errorMessage(reason));
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => { active = false; };
    }, [token]);

    function resend(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!email || !password) return;

        setLoading(true);
        resendVerifyEmail(email, password)
            .then(() => {
                setError('');
                showSnackbarMessage('Validation email has been sent');
            })
            .catch((reason: unknown) => {
                setError(errorMessage(reason));
                showSnackbarMessage(errorMessage(reason));
            })
            .finally(() => setLoading(false));
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-sm">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Verify your email</h1>

                {token && loading && (
                    <p className="mt-1 text-center text-sm text-muted-foreground">Verifying…</p>
                )}
                {token && verified && (
                    <div className="mt-5 flex items-center justify-center gap-2 text-sm">
                        <MdiIcon path={mdiCheckCircleOutline} size={18} className="text-income" />
                        <span>Email address is verified</span>
                    </div>
                )}
                {token && !verified && !loading && error && (
                    <p className="mt-1 text-center text-sm text-expense">{error}</p>
                )}
                {!token && !email && (
                    <p className="mt-1 text-center text-sm text-muted-foreground">Parameter Invalid</p>
                )}
                {!token && email && (
                    <p className="mt-1 text-center text-sm text-muted-foreground">
                        {emailSent
                            ? `A verification email has already been sent to ${email}. Enter your password to send it again.`
                            : `Please verify ${email}. Enter your password to send a validation email.`}
                    </p>
                )}

                {!token && email && (
                    <form className="mt-5 space-y-3" onSubmit={resend}>
                        <label className="block text-sm">
                            <span className="mb-1 block text-muted-foreground">Password</span>
                            <input
                                type="password"
                                autoComplete="current-password"
                                placeholder="Your password"
                                className="folio-input"
                                value={password}
                                disabled={loading}
                                onChange={(event) => setPassword(event.target.value)}
                            />
                        </label>
                        <GlassButton
                            material="tinted"
                            className="w-full bg-primary text-primary-foreground"
                            type="submit"
                            disabled={loading || !password}
                        >
                            Resend Validation Email
                        </GlassButton>
                    </form>
                )}

                <p className="mt-4 text-center text-xs text-muted-foreground">
                    <Link to="/login" className="underline underline-offset-2">
                        Back to login page
                    </Link>
                </p>
            </GlassCard>
        </div>
    );
}
