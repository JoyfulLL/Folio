import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { requestResetPassword } from '@/api/users';

export function ForgetPasswordPage() {
    const [email, setEmail] = useState('');
    const [requesting, setRequesting] = useState(false);

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!email) {
            showSnackbarMessage('Email address cannot be blank');
            return;
        }

        setRequesting(true);
        requestResetPassword(email)
            .then(() => showSnackbarMessage('Password reset email has been sent'))
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to send password reset email'))
            .finally(() => setRequesting(false));
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-sm">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Forget Password?</h1>
                <p className="mt-1 text-center text-sm text-muted-foreground">
                    Please enter your email address used for registration and we&apos;ll send you an email with a
                    reset password link.
                </p>
                <form className="mt-5 space-y-3" onSubmit={submit}>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">E-mail</span>
                        <input
                            type="email"
                            autoComplete="email"
                            placeholder="Your email address"
                            className="folio-input"
                            value={email}
                            disabled={requesting}
                            onChange={(event) => setEmail(event.target.value)}
                        />
                    </label>
                    <GlassButton
                        material="tinted"
                        className="w-full bg-primary text-primary-foreground"
                        type="submit"
                        disabled={requesting || !email}
                    >
                        {requesting ? 'Sending…' : 'Send Reset Link'}
                    </GlassButton>
                </form>
                <p className="mt-4 text-center text-xs text-muted-foreground">
                    <Link to="/login" className="underline underline-offset-2">
                        Back to login page
                    </Link>
                </p>
            </GlassCard>
        </div>
    );
}
