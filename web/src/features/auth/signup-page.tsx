import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { SettingSelect } from '@/features/settings/settings-controls';
import { useAuthStore } from '@/stores/auth';
import { ApiError } from '@/api/client';
import { showSnackbarMessage } from '@/shared/components/snackbar';

interface SignUpForm {
    username: string;
    nickname: string;
    email: string;
    password: string;
    confirmPassword: string;
    defaultCurrency: string;
    firstDayOfWeek: string;
}

const INITIAL_FORM: SignUpForm = {
    username: '',
    nickname: '',
    email: '',
    password: '',
    confirmPassword: '',
    defaultCurrency: 'USD',
    firstDayOfWeek: 'sunday',
};

const CURRENCIES = [
    { value: 'JPY', label: 'JPY - Japanese Yen' },
    { value: 'USD', label: 'USD - US Dollar' },
    { value: 'EUR', label: 'EUR - Euro' },
    { value: 'CNY', label: 'CNY - Chinese Yuan' },
    { value: 'KRW', label: 'KRW - South Korean Won' },
];

const WEEK_DAYS = [
    { value: '0', label: 'Sunday' },
    { value: '1', label: 'Monday' },
    { value: '2', label: 'Tuesday' },
    { value: '3', label: 'Wednesday' },
    { value: '4', label: 'Thursday' },
    { value: '5', label: 'Friday' },
    { value: '6', label: 'Saturday' },
];

export function SignUpPage() {
    const navigate = useNavigate();
    const register = useAuthStore((state) => state.register);

    const [form, setForm] = useState<SignUpForm>({ ...INITIAL_FORM });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    function setField<K extends keyof SignUpForm>(field: K, value: SignUpForm[K]): void {
        setForm((current) => ({ ...current, [field]: value }));
    }

    async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();

        if (form.password !== form.confirmPassword) {
            setError('The two passwords do not match');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const response = await register({
                username: form.username,
                email: form.email,
                nickname: form.nickname,
                password: form.password,
                language: 'en',
                defaultCurrency: form.defaultCurrency,
                firstDayOfWeek: Number(form.firstDayOfWeek),
                categories: [],
            });

            if (response.needVerifyEmail) {
                showSnackbarMessage('Account created. Please verify your e-mail address.');
                navigate('/verify_email');
            } else {
                showSnackbarMessage('Account created');
                navigate('/');
            }
        } catch (err) {
            setError(err instanceof ApiError ? err.errorMessage : 'Unable to create the account. Please try again later.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-md">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Create your Folio account</h1>
                <p className="mt-1 text-center text-sm text-muted-foreground">
                    Your data is stored on your own Folio server.
                </p>
                <form className="mt-5 space-y-3" onSubmit={submit}>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Username</span>
                        <input
                            type="text"
                            autoComplete="username"
                            placeholder="Your username"
                            className="folio-input"
                            value={form.username}
                            onChange={(event) => setField('username', event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Nickname</span>
                        <input
                            type="text"
                            autoComplete="nickname"
                            placeholder="Your nickname"
                            className="folio-input"
                            value={form.nickname}
                            onChange={(event) => setField('nickname', event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">E-mail</span>
                        <input
                            type="email"
                            autoComplete="email"
                            placeholder="Your email address"
                            className="folio-input"
                            value={form.email}
                            onChange={(event) => setField('email', event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Password</span>
                        <input
                            type="password"
                            autoComplete="new-password"
                            placeholder="Your password, at least 6 characters"
                            className="folio-input"
                            value={form.password}
                            onChange={(event) => setField('password', event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Confirm Password</span>
                        <input
                            type="password"
                            autoComplete="new-password"
                            placeholder="Re-enter the password"
                            className="folio-input"
                            value={form.confirmPassword}
                            onChange={(event) => setField('confirmPassword', event.target.value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">Default Currency</span>
                        <SettingSelect
                            value={form.defaultCurrency}
                            options={CURRENCIES}
                            onChange={(value) => setField('defaultCurrency', value)}
                        />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block text-muted-foreground">First Day of Week</span>
                        <SettingSelect
                            value={form.firstDayOfWeek}
                            options={WEEK_DAYS}
                            onChange={(value) => setField('firstDayOfWeek', value)}
                        />
                    </label>
                    {error && <p className="text-sm text-red-500">{error}</p>}
                    <GlassButton material="tinted" className="w-full bg-primary text-primary-foreground" type="submit" disabled={loading}>
                        {loading ? 'Creating account…' : 'Create account'}
                    </GlassButton>
                </form>
                <p className="mt-4 text-center text-xs text-muted-foreground">
                    Already have an account?{' '}
                    <Link to="/login" className="underline underline-offset-2">
                        Sign in
                    </Link>
                </p>
            </GlassCard>
        </div>
    );
}
