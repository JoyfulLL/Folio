import { useState } from 'react';
import { Link } from 'react-router';
import { MdiIcon } from '@/app/mdi-icon';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { showSnackbarMessage } from '@/shared/components/snackbar';
import { mdiCheckCircleOutline } from '@mdi/js';

export function VerifyEmailPage() {
    const [verified, setVerified] = useState(false);

    function resendEmail(): void {
        showSnackbarMessage('Verification email sent');
    }

    function simulateVerification(): void {
        setVerified(true);
        showSnackbarMessage('Email address is verified');
    }

    return (
        <div className="mx-auto mt-6 w-full max-w-sm">
            <GlassCard className="p-6">
                <img src="img/folio-192.png" alt="" className="mx-auto size-12 rounded-xl" />
                <h1 className="mt-4 text-center text-lg font-semibold">Verify your email</h1>
                <p className="mt-1 text-center text-sm text-muted-foreground">
                    A verification email has been sent to your address. Please click the link in the email to
                    activate your account.
                </p>
                {verified ? (
                    <div className="mt-5 flex items-center justify-center gap-2 text-sm">
                        <MdiIcon path={mdiCheckCircleOutline} size={18} className="text-income" />
                        <span>Email address is verified</span>
                    </div>
                ) : (
                    <div className="mt-5 space-y-3">
                        <GlassButton
                            material="tinted"
                            className="w-full bg-primary text-primary-foreground"
                            type="button"
                            onClick={resendEmail}
                        >
                            Resend verification email
                        </GlassButton>
                        <p className="text-center text-xs text-muted-foreground">
                            <button
                                type="button"
                                className="underline underline-offset-2"
                                onClick={simulateVerification}
                            >
                                Simulate email verification (demo)
                            </button>
                        </p>
                    </div>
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
