import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { resetPassword } from '@/api/users';

export function ResetPasswordPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token') ?? '';
    const [email, setEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [updating, setUpdating] = useState(false);

    function validationMessage(): string | null {
        if (!token) return 'Reset token is missing or invalid';
        if (!email) return 'Email address cannot be blank';
        if (!newPassword && !confirmPassword) return 'Nothing has been modified';
        if (!newPassword) return 'New password cannot be blank';
        if (!confirmPassword) return 'Password confirmation cannot be blank';
        if (newPassword !== confirmPassword) return 'Password and password confirmation do not match';
        return null;
    }

    const invalidMessage = validationMessage();

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (invalidMessage) {
            showSnackbarMessage(invalidMessage);
            return;
        }

        setUpdating(true);
        resetPassword(email, token, newPassword)
            .then(() => {
                showSnackbarMessage('Password has been updated');
                navigate('/login', { replace: true });
            })
            .catch((error: unknown) => showSnackbarMessage(error instanceof Error ? error.message : 'Failed to reset password'))
            .finally(() => setUpdating(false));
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-md">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Reset Password</h1>
                <p className="mt-1 text-center text-sm text-muted-foreground">
                    Please re-enter your email address, and then enter a new password.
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
                            disabled={updating}
                            onChange={(event) => setEmail(event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Password</span>
                        <input
                            type="password"
                            autoComplete="new-password"
                            placeholder="Your new password"
                            className="folio-input"
                            value={newPassword}
                            disabled={updating}
                            onChange={(event) => setNewPassword(event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Confirm Password</span>
                        <input
                            type="password"
                            autoComplete="new-password"
                            placeholder="Re-enter the password"
                            className="folio-input"
                            value={confirmPassword}
                            disabled={updating}
                            onChange={(event) => setConfirmPassword(event.target.value)}
                        />
                    </label>
                    <GlassButton
                        material="tinted"
                        className="w-full bg-primary text-primary-foreground"
                        type="submit"
                        disabled={updating || !!invalidMessage}
                    >
                        {updating ? 'Updating…' : 'Update Password'}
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
