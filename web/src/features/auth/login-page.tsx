import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { useAuthStore } from '@/stores/auth';
import { ApiError } from '@/api/client';
import { showSnackbarMessage } from '@/shared/components/snackbar';

export function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const login = useAuthStore((state) => state.login);

    const [loginName, setLoginName] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();

        if (!loginName || !password) {
            setError('Please enter your username and password');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const response = await login(loginName, password);

            if (response.need2FA) {
                showSnackbarMessage('Two-factor authentication is required');
                return;
            }

            navigate(from, { replace: true });
        } catch (err) {
            setError(err instanceof ApiError ? err.errorMessage : 'Unable to sign in. Please try again later.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-sm">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Sign in to Folio</h1>
                <p className="mt-1 text-center text-sm text-muted-foreground">
                    Use your Folio account to continue.
                </p>
                <form className="mt-5 space-y-3" onSubmit={handleSubmit} noValidate>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Username or E-mail</span>
                        <input
                            type="text"
                            autoComplete="username"
                            className="folio-input"
                            value={loginName}
                            onChange={(event) => setLoginName(event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Password</span>
                        <input
                            type="password"
                            autoComplete="current-password"
                            className="folio-input"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                        />
                    </label>
                    {error && <p className="text-sm text-red-500">{error}</p>}
                    <GlassButton material="tinted" className="w-full bg-primary text-primary-foreground" type="submit" disabled={loading}>
                        {loading ? 'Signing in…' : 'Sign in'}
                    </GlassButton>
                </form>
                <p className="mt-4 text-center text-xs text-muted-foreground">
                    <Link to="/signup" className="underline underline-offset-2">
                        Create an account
                    </Link>
                    <span className="mx-2">·</span>
                    <Link to="/forgetpassword" className="underline underline-offset-2">
                        Forget password?
                    </Link>
                </p>
                <p className="mt-3 text-center text-xs text-muted-foreground">
                    <Link to="/" className="underline underline-offset-2">
                        Back to preview
                    </Link>
                </p>
            </GlassCard>
        </div>
    );
}
