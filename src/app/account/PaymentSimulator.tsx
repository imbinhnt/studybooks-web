'use client';

import { useState } from 'react';
import { API_BASE } from '@/lib/api';
import { formatVnd } from '@/lib/listings';

type Session = {
  txnCode: string; orderId: number; amountVnd: number; method: string;
  status: string; expiresAt: string; simulated: boolean;
};

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Chuyển khoản', EWALLET: 'Ví điện tử',
};

/** Mã QR mô phỏng vẽ tại chỗ từ mã giao dịch, không phải QR thanh toán thật. */
function SimulatedQr({ seed }: { seed: string }) {
  const cells = 21;
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const filled = (x: number, y: number) => {
    const corner = (x < 7 && y < 7) || (x >= cells - 7 && y < 7) || (x < 7 && y >= cells - 7);
    if (corner) {
      const cx = x < 7 ? x : x - (cells - 7);
      const cy = y < 7 ? y : y - (cells - 7);
      return cx === 0 || cx === 6 || cy === 0 || cy === 6 || (cx >= 2 && cx <= 4 && cy >= 2 && cy <= 4);
    }
    hash = (hash * 1103515245 + 12345) >>> 0;
    return (hash >> 16) % 2 === 0;
  };
  const rects = [];
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      if (filled(x, y)) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  }
  return (
    <svg viewBox={`0 0 ${cells} ${cells}`} className="h-36 w-36 rounded-lg bg-white p-1"
      role="img" aria-label="Mã QR mô phỏng">
      <g fill="#123c40">{rects}</g>
    </svg>
  );
}

export default function PaymentSimulator({ orderId, token, onChanged }: {
  orderId: number; token: string; onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function start() {
    setOpen(true);
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/payment-session`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? 'Không mở được thanh toán mô phỏng');
      setSession(data.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không mở được thanh toán mô phỏng');
    } finally {
      setBusy(false);
    }
  }

  async function simulate(result: 'SUCCEEDED' | 'FAILED' | 'TIMED_OUT') {
    if (!session || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/payments/simulator/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ txnCode: session.txnCode, result, amountVnd: session.amountVnd }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? 'Mô phỏng thất bại');
      if (result === 'SUCCEEDED') {
        setNotice('Thanh toán mô phỏng thành công. Đang chờ chủ tin xác nhận đã thu tiền.');
        setSession(null);
      } else {
        setNotice(result === 'FAILED'
          ? 'Thanh toán mô phỏng thất bại. Đơn vẫn chờ thanh toán, bạn thử lại được.'
          : 'Phiên mô phỏng hết thời gian chờ. Đơn vẫn chờ thanh toán, bạn thử lại được.');
        setSession(null);
      }
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Mô phỏng thất bại');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => void start()}
        className="rounded-full bg-amber px-4 py-1 text-sm font-bold text-petrol-deep">
        Thanh toán mô phỏng
      </button>
    );
  }
  return (
    <div className="mt-3 w-full rounded-xl border-2 border-dashed border-amber-deep bg-amber-soft p-4">
      <p className="font-bold text-petrol-deep">Môi trường mô phỏng — không phát sinh tiền thật</p>
      <p className="mt-1 text-sm text-muted">
        Nền tảng không chạm tiền, không lưu thông tin ngân hàng. Sau mô phỏng thành công,
        chủ tin vẫn phải xác nhận đã thu tiền như giao dịch thật.
      </p>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-2 text-sm font-medium text-petrol">{notice}</p>}
      {busy && !session && <p className="mt-2 text-sm text-muted">Đang mở phiên mô phỏng…</p>}
      {session && (
        <div className="mt-3 flex flex-wrap items-start gap-4">
          <SimulatedQr seed={session.txnCode} />
          <div className="min-w-0 text-sm text-ink">
            <p>Mã đơn: <strong>#{session.orderId}</strong></p>
            <p>Mã giao dịch mô phỏng: <strong className="break-all">{session.txnCode}</strong></p>
            <p>Số tiền: <strong>{formatVnd(session.amountVnd)}</strong></p>
            <p>Phương thức: {METHOD_LABELS[session.method] ?? session.method}</p>
            <p>Phiên hết hạn: {new Date(session.expiresAt).toLocaleTimeString('vi-VN')}</p>
          </div>
        </div>
      )}
      {session && (
        <>
          <p className="mt-3 text-sm font-semibold text-ink">
            Nút điều khiển mô phỏng cho demo — chọn kết quả cổng thanh toán trả về:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void simulate('SUCCEEDED')}
              className="rounded-full bg-petrol px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
              Mô phỏng thành công
            </button>
            <button type="button" disabled={busy} onClick={() => void simulate('FAILED')}
              className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-60">
              Mô phỏng thất bại
            </button>
            <button type="button" disabled={busy} onClick={() => void simulate('TIMED_OUT')}
              className="rounded-full border border-cardline px-4 py-2 text-sm font-semibold text-ink disabled:opacity-60">
              Mô phỏng hết thời gian chờ
            </button>
          </div>
        </>
      )}
      {!session && !busy && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => void start()}
            className="rounded-full bg-amber px-4 py-2 text-sm font-bold text-petrol-deep">
            Mở phiên thanh toán mới
          </button>
          <button type="button" onClick={() => setOpen(false)}
            className="rounded-full border border-cardline px-4 py-2 text-sm font-semibold text-ink">
            Đóng
          </button>
        </div>
      )}
    </div>
  );
}
