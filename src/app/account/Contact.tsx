import { useEffect, useState, type FormEvent } from 'react';
import { API_BASE } from '@/lib/api';

const openStatuses = new Set([
  'ACCEPTED', 'AWAITING_PAYMENT', 'BUYER_REPORTED_PAID', 'SELLER_CONFIRMED_RECEIVED', 'AWAITING_HANDOVER',
]);

async function requestContact(path: string, token: string, options: { signal?: AbortSignal; contactText?: string }) {
  const { contactText, signal } = options;
  const saving = contactText !== undefined;
  const res = await fetch(`${API_BASE}${path}`, {
    method: saving ? 'PUT' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: saving ? JSON.stringify({ contactText }) : undefined,
    cache: 'no-store',
    signal,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.data) throw new Error(body?.error?.message ?? 'Không thể truy cập thông tin liên hệ.');
  return (body.data.contactText ?? '') as string;
}

function useContact(path: string | null, token: string) {
  const [value, setValue] = useState<string>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setValue(undefined);
    setError('');
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    requestContact(path, token, { signal })
      .then((text) => { if (!signal.aborted) setValue(text); })
      .catch((err) => {
        if (!signal.aborted) setError(err instanceof TypeError ? 'Không tải được liên hệ.' : err.message);
      });
    return () => controller.abort();
  }, [path, token, version]);

  return { value, setValue, error, retry: () => setVersion((v) => v + 1) };
}

export function MyContact({ token }: { token: string }) {
  const { value, setValue, error, retry } = useContact('/me/contact', token);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || value === undefined) return;
    setSaving(true);
    setNotice('');
    setSaveError('');
    try {
      const saved = await requestContact('/me/contact', token, { contactText: value });
      setValue(saved);
      setNotice(saved ? 'Đã lưu kênh liên hệ.' : 'Đã xóa kênh liên hệ.');
    } catch (err) {
      setSaveError(err instanceof Error && !(err instanceof TypeError) ? err.message : 'Không lưu được liên hệ. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-6 space-y-2 border-y border-cardline py-5">
      <label htmlFor="contact" className="block font-bold text-petrol">Kênh liên hệ của bạn</label>
      <p id="contact-help" className="text-sm text-muted">
        Chỉ đối tác trong đơn đã duyệt được xem. Liên hệ sẽ ẩn khi đơn đóng hoặc có tranh chấp.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-red-700">{error} <button type="button" onClick={retry} className="underline">Thử lại</button></p>
      ) : (
        <>
          <input id="contact" aria-describedby="contact-help" maxLength={255} autoComplete="off"
            className="w-full rounded-xl border border-cardline px-3 py-3 text-ink outline-none focus:border-petrol"
            placeholder={value === undefined ? 'Đang tải…' : 'Số điện thoại, Zalo hoặc email'}
            value={value ?? ''} disabled={saving || value === undefined}
            onChange={(e) => { setValue(e.target.value); setNotice(''); setSaveError(''); }} />
          <div className="flex flex-wrap items-center gap-3">
            <button disabled={saving || value === undefined} className="rounded-full bg-amber px-4 py-2 text-sm font-bold text-petrol-deep disabled:opacity-60">
              {saving ? 'Đang lưu…' : 'Lưu liên hệ'}
            </button>
            <span className="text-xs text-muted">Để trống rồi lưu để xóa.</span>
          </div>
          {notice && <p role="status" className="text-sm text-petrol">{notice}</p>}
          {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
        </>
      )}
    </form>
  );
}

export function PartnerContact({ order, token }: { order: { id: number; status: string }; token: string }) {
  const open = openStatuses.has(order.status);
  const { value, error, retry } = useContact(open ? `/orders/${order.id}/contact` : null, token);
  if (!open) {
    const reason = order.status === 'DISPUTED' ? 'Liên hệ đã ẩn do đơn đang tranh chấp.'
      : ['REQUESTED', 'SUSPENDED'].includes(order.status) ? 'Liên hệ sẽ hiện khi chủ tin duyệt đơn.'
      : 'Liên hệ đã ẩn vì đơn đã đóng.';
    return <p className="mt-2 text-sm text-muted">{reason}</p>;
  }

  return (
    <div className="mt-3 rounded-xl bg-pagebg p-3 text-sm text-petrol">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">Liên hệ đối tác</p>
        {value !== undefined && (
          <button type="button" onClick={retry} className="text-xs font-semibold text-teal underline">Tải lại</button>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-red-700">{error} <button type="button" onClick={retry} className="underline">Thử lại</button></p>
      ) : (
        <p className="mt-1 [overflow-wrap:anywhere]" role="status">
          {value === undefined ? 'Đang tải…' : value || 'Đối tác chưa khai kênh liên hệ.'}
        </p>
      )}
    </div>
  );
}
