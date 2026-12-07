import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';

export function ForgetPasswordPage() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [captcha, setCaptcha] = useState('');

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        showSnackbarMessage('Password reset email has been sent');
        navigate('/login');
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
                            onChange={(event) => setEmail(event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Verification Code</span>
                        <input
                            type="text"
                            inputMode="numeric"
                            placeholder="Verification code"
                            className="folio-input"
                            value={verificationCode}
                            onChange={(event) => setVerificationCode(event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Captcha</span>
                        <input
                            type="text"
                            placeholder="Captcha placeholder (demo)"
                            className="folio-input"
                            value={captcha}
                            onChange={(event) => setCaptcha(event.target.value)}
                        />
                    </label>
                    <GlassButton material="tinted" className="w-full bg-primary text-primary-foreground" type="submit">
                        Send Reset Link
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
