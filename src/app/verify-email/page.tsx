'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, useAuth } from '@/lib/auth';

const STUDENT_EMAIL_PATTERN = /^[^\s@]+@student\.hcmue\.edu\.vn$/i;

export default function VerifyEmailPage() {
  const router = useRouter();
  const { user, verifyEmail, resendVerificationEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setEmail(params.get('email') ?? user?.email ?? '');
    const linkExpiry = Number(params.get('expiresAt'));
    setExpiresAt(Number.isFinite(linkExpiry) && linkExpiry > 0 ? linkExpiry : Date.now() + 60_000);
  }, [user?.email]);

  useEffect(() => {
    if (expiresAt === null) return;
    const updateCountdown = () => {
      setSecondsLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  async function onVerify(event: FormEvent) {
    event.preventDefault();
    if (!STUDENT_EMAIL_PATTERN.test(email.trim())) {
      setError('Hãy dùng email sinh viên có đuôi @student.hcmue.edu.vn.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await verifyEmail(email.trim(), otp);
      router.replace('/account?verified=1');
    } catch (verificationError) {
      if (verificationError instanceof ApiError) {
        const messages: Record<string, string> = {
          OTP_INVALID: 'Mã OTP không đúng. Hãy kiểm tra lại mã trong email.',
          OTP_EXPIRED: 'Mã OTP đã hết hạn. Hãy gửi lại mã mới.',
          OTP_MAX_ATTEMPTS: 'Bạn đã nhập sai 5 lần. Gửi lại mã OTP để thử lại.',
          VALIDATION_ERROR: 'Vui lòng nhập email hợp lệ và mã gồm đúng 6 chữ số.',
        };
        setError(messages[verificationError.code ?? ''] ?? verificationError.message);
      } else {
        setError(verificationError instanceof Error ? verificationError.message : 'Không thể xác minh email');
      }
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    if (!STUDENT_EMAIL_PATTERN.test(email.trim())) {
      setError('Hãy dùng email sinh viên có đuôi @student.hcmue.edu.vn.');
      return;
    }
    setResending(true);
    setError('');
    setMessage('');
    try {
      await resendVerificationEmail(email.trim());
      setOtp('');
      setExpiresAt(Date.now() + 60_000);
      setMessage('Nếu email này chưa được xác minh và đủ điều kiện gửi lại, mã OTP mới sẽ tới hộp thư Outlook.');
    } catch (resendError) {
      if (resendError instanceof ApiError && resendError.code === 'OTP_RESEND_COOLDOWN') {
        setError('Bạn vừa yêu cầu mã. Hãy đợi hết thời gian đếm ngược trước khi gửi lại.');
      } else if (resendError instanceof ApiError && resendError.code === 'OTP_RESEND_LIMIT') {
        setError('Đã đạt giới hạn 10 lần gửi trong một giờ. Vui lòng thử lại sau.');
      } else {
        setError(resendError instanceof Error ? resendError.message : 'Không thể gửi lại mã OTP');
      }
    } finally {
      setResending(false);
    }
  }

  const canResend = Boolean(STUDENT_EMAIL_PATTERN.test(email) && !user?.emailVerified);

  return (
    <section className="mx-auto max-w-xl">
      <p className="eyebrow">Xác minh tài khoản</p>
      <h1 className="section-title">Xác minh email trường</h1>
      <div className="title-rule" />
      <div className="card mt-6 space-y-4 p-6">
        <p className="text-sm text-muted">
          Mã xác minh được gửi tới Outlook của <strong>{email || user?.email || 'email sinh viên'}</strong>.
          Chỉ email @student.hcmue.edu.vn được chấp nhận. Hãy kiểm tra cả thư mục Junk/Spam.
        </p>
        <form onSubmit={onVerify} className="space-y-3">
          {!STUDENT_EMAIL_PATTERN.test(email) && !user?.emailVerified && (
            <label className="block text-sm font-semibold text-ink">
              Email sinh viên
              <input
                type="email"
                autoComplete="email"
                placeholder="mssv@student.hcmue.edu.vn"
                pattern="[^@\\s]+@student\\.hcmue\\.edu\\.vn"
                title="Dùng email sinh viên có đuôi @student.hcmue.edu.vn"
                className="mt-2 w-full rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
          )}
          <label htmlFor="verification-otp" className="block text-sm font-semibold text-ink">
            Mã OTP gồm 6 chữ số
          </label>
          <input
            id="verification-otp"
            className="w-full rounded-xl border border-cardline bg-white px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] text-ink outline-none focus:border-petrol"
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
          />
          <p className="text-center text-sm text-muted">
            {secondsLeft > 0
              ? `Mã hết hạn sau 00:${String(secondsLeft).padStart(2, '0')}`
              : 'Mã OTP đã hết hạn. Hãy gửi lại mã để tiếp tục.'}
          </p>
          <button
            disabled={busy || otp.length !== 6 || !email}
            className="w-full rounded-full bg-amber px-5 py-3 font-bold text-petrol-deep disabled:opacity-60"
          >
            {busy ? 'Đang xác minh…' : 'Xác minh email'}
          </button>
        </form>
        {message && <p role="status" className="rounded-xl bg-mint px-4 py-3 text-sm font-medium text-mint-ink">{message}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        {email && !STUDENT_EMAIL_PATTERN.test(email) && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            Vui lòng nhập email sinh viên có đuôi @student.hcmue.edu.vn.
          </p>
        )}
        {canResend ? (
          <button
            type="button"
            disabled={resending || secondsLeft > 0}
            onClick={() => void onResend()}
            className="w-full rounded-full border border-teal px-5 py-3 font-semibold text-teal disabled:opacity-60"
          >
            {resending ? 'Đang gửi…' : secondsLeft > 0 ? `Gửi lại mã OTP sau 00:${String(secondsLeft).padStart(2, '0')}` : 'Gửi lại mã OTP'}
          </button>
        ) : null}
      </div>
    </section>
  );
}
