import EmptyState from '@/Components/EmptyState';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import StatusBadge from '@/Components/StatusBadge';
import TextInput from '@/Components/TextInput';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { formatQty } from '@/utils/qty';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

export default function Index({ ready, history, receivingEnabled }) {
    const { errors } = usePage().props;
    const [partialOpenId, setPartialOpenId] = useState(null);
    const [qtyByNote, setQtyByNote] = useState({});
    const [processingId, setProcessingId] = useState(null);
    const [retryingId, setRetryingId] = useState(null);

    const retryQad = (receiving) => {
        setRetryingId(receiving.id);
        router.post(
            route('receivings.retry-qad', receiving.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setRetryingId(null),
            },
        );
    };

    const submitReceive = (note, qty) => {
        setProcessingId(note.id);
        router.post(
            route('receivings.store', note.id),
            { received_qty: qty },
            {
                preserveScroll: true,
                onFinish: () => setProcessingId(null),
            },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div>
                    <h2 className="ui-section-title">Receiving PPIC</h2>
                    <p className="text-sm text-ink-muted">
                        Setelah OHP upload, preview DN dulu sebagai bahan acc receive.
                        Stempel QAD OK baru muncul di preview setelah receive berhasil.
                    </p>
                </div>
            }
        >
            <Head title="Receiving" />

            <div className="ui-page space-y-4">
                    {!receivingEnabled && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                            <strong>Receiving sementara dinonaktifkan.</strong> Fitur ini
                            dimatikan lewat config — jangan proses receiving dulu sampai
                            diaktifkan kembali.
                        </div>
                    )}
                    <section>
                        <h3 className="mb-3 font-semibold text-ink">Siap Receive</h3>
                        {!ready.length ? (
                            <EmptyState
                                title="Tidak ada antrian receiving"
                                description="DN akan muncul di sini setelah OHP submit konfirmasi + SJ."
                            />
                        ) : (
                            <div className="space-y-3">
                                {ready.map((note) => {
                                    const isPartialAlready = note.received_qty > 0;
                                    const partialOpen = partialOpenId === note.id;
                                    const partialQty =
                                        qtyByNote[note.id] ?? String(note.remaining_qty);

                                    return (
                                        <div
                                            key={note.id}
                                            className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                                        >
                                            <div>
                                                <p className="font-semibold text-ink">
                                                    {note.dn_number}
                                                </p>
                                                <p className="text-sm text-ink-muted">
                                                    {note.purchase_order?.po_number} ·{' '}
                                                    {note.purchase_order_item?.item?.item_number} ·{' '}
                                                    order {formatQty(note.qty)} kg
                                                </p>
                                                <p className="text-xs text-ink-faint">
                                                    RM: {note.purchase_order?.supplier_rm?.name} → OHP:{' '}
                                                    {note.delivery_schedule?.ohp_supplier?.name}
                                                </p>
                                                <p className="text-xs text-ink-faint">
                                                    QAD packing slip: {note.dn_number}
                                                    {note.delivery_date
                                                        ? ` · tanggal SJ ${new Date(note.delivery_date).toLocaleDateString('id-ID')}`
                                                        : ''}
                                                </p>
                                                {isPartialAlready && (
                                                    <p className="mt-1 text-xs font-medium text-amber-700">
                                                        Sudah diterima {formatQty(note.received_qty)} kg
                                                        — sisa {formatQty(note.remaining_qty)} kg
                                                    </p>
                                                )}
                                                {note.qad_error_message && (
                                                    <div className="mt-2 max-w-xl rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-snug text-rose-800">
                                                        <span className="font-semibold">
                                                            Percobaan receiving terakhir ditolak QAD
                                                            {note.last_failed_receiving?.received_at
                                                                ? ` (${new Date(note.last_failed_receiving.received_at).toLocaleString('id-ID')})`
                                                                : ''}
                                                            .
                                                        </span>{' '}
                                                        {note.qad_error_message}
                                                    </div>
                                                )}
                                            </div>

                                            {!receivingEnabled ? (
                                                <div className="flex items-center gap-2">
                                                    <a
                                                        href={route('delivery-notes.print', note.id)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="rounded-xl border border-line px-3 py-2 text-sm"
                                                    >
                                                        Preview DN
                                                    </a>
                                                    <Link
                                                        href={route('delivery-notes.show', note.id)}
                                                        className="rounded-xl border border-line px-3 py-2 text-sm"
                                                    >
                                                        Detail
                                                    </Link>
                                                    <span className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                                                        Receiving dinonaktifkan
                                                    </span>
                                                </div>
                                            ) : !partialOpen ? (
                                                <div className="flex items-center gap-2">
                                                    <a
                                                        href={route('delivery-notes.print', note.id)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="rounded-xl border border-line px-3 py-2 text-sm"
                                                    >
                                                        Preview DN
                                                    </a>
                                                    {note.sj_url && (
                                                        <a
                                                            href={note.sj_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="rounded-xl border border-line px-3 py-2 text-sm"
                                                        >
                                                            SJ OHP
                                                        </a>
                                                    )}
                                                    <Link
                                                        href={route('delivery-notes.show', note.id)}
                                                        className="rounded-xl border border-line px-3 py-2 text-sm"
                                                    >
                                                        Detail
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        className="text-xs text-ink-muted underline hover:text-ink"
                                                        onClick={() => setPartialOpenId(note.id)}
                                                    >
                                                        Qty beda?
                                                    </button>
                                                    <PrimaryButton
                                                        className="bg-emerald-600 hover:bg-emerald-700"
                                                        disabled={processingId === note.id}
                                                        onClick={() =>
                                                            submitReceive(note, note.remaining_qty)
                                                        }
                                                    >
                                                        {isPartialAlready
                                                            ? `Receive Sisa (${formatQty(note.remaining_qty)} kg)`
                                                            : `Receive Penuh (${formatQty(note.remaining_qty)} kg)`}
                                                    </PrimaryButton>
                                                </div>
                                            ) : (
                                                <div className="flex items-end gap-2">
                                                    <div>
                                                        <TextInput
                                                            type="text"
                                                            inputMode="numeric"
                                                            className="w-28"
                                                            autoFocus
                                                            value={partialQty}
                                                            onChange={(e) =>
                                                                setQtyByNote((prev) => ({
                                                                    ...prev,
                                                                    [note.id]: e.target.value,
                                                                }))
                                                            }
                                                        />
                                                        <InputError
                                                            message={errors?.received_qty}
                                                            className="mt-1"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="rounded-xl border border-line px-3 py-2 text-sm"
                                                        onClick={() => setPartialOpenId(null)}
                                                    >
                                                        Batal
                                                    </button>
                                                    <PrimaryButton
                                                        className="bg-emerald-600 hover:bg-emerald-700"
                                                        disabled={processingId === note.id}
                                                        onClick={() =>
                                                            submitReceive(note, partialQty)
                                                        }
                                                    >
                                                        Receive
                                                    </PrimaryButton>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    <section className="ui-panel">
                        <div className="border-b border-line px-5 py-4">
                            <h3 className="font-semibold text-ink">History Receiving</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-line text-sm">
                                <thead className="bg-canvas-soft text-left text-xs uppercase text-ink-muted">
                                    <tr>
                                        <th className="px-4 py-3">DN</th>
                                        <th className="px-4 py-3">PO</th>
                                        <th className="px-4 py-3">Item</th>
                                        <th className="px-4 py-3">Qty Diterima</th>
                                        <th className="px-4 py-3">QAD</th>
                                        <th className="px-4 py-3">Oleh</th>
                                        <th className="px-4 py-3"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {history.data.map((r) => (
                                        <tr key={r.id}>
                                            <td className="px-4 py-3">
                                                {r.delivery_note?.dn_number}
                                            </td>
                                            <td className="px-4 py-3">
                                                {r.delivery_note?.purchase_order?.po_number}
                                            </td>
                                            <td className="px-4 py-3">
                                                {
                                                    r.delivery_note?.purchase_order_item?.item
                                                        ?.item_number
                                                }
                                            </td>
                                            <td className="px-4 py-3">{formatQty(r.received_qty)}</td>
                                            <td className="max-w-md px-4 py-3">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <StatusBadge type="qad" value={r.qad_status} />
                                                    {r.qad_status === 'failed' && receivingEnabled && (
                                                        <button
                                                            type="button"
                                                            disabled={retryingId === r.id}
                                                            onClick={() => retryQad(r)}
                                                            className="rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            {retryingId === r.id
                                                                ? 'Mengirim…'
                                                                : 'Coba lagi'}
                                                        </button>
                                                    )}
                                                </div>
                                                {r.qad_error_message && (
                                                    <p className="mt-1.5 text-xs leading-snug text-rose-700">
                                                        {r.qad_error_message}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">{r.receiver?.name}</td>
                                            <td className="px-4 py-3">
                                                {r.delivery_note?.id && (
                                                    <a
                                                        href={route(
                                                            'delivery-notes.print',
                                                            r.delivery_note.id,
                                                        )}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-sm font-medium text-brand hover:underline"
                                                    >
                                                        Preview DN
                                                    </a>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                    {!history.data.length && (
                                        <tr>
                                            <td
                                                colSpan={7}
                                                className="px-4 py-8 text-center text-ink-muted"
                                            >
                                                Belum ada history receiving.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
            </div>
        </AuthenticatedLayout>
    );
}
