<?php

namespace App\Http\Controllers;

use App\Actions\DeliveryNote\ConfirmByOhp;
use App\Actions\DeliveryNote\ConfirmShipment;
use App\Actions\DeliveryNote\GenerateDns;
use App\Enums\ScheduleStatus;
use App\Support\DnQtyCap;
use App\Http\Requests\ConfirmOhpRequest;
use App\Http\Requests\GenerateDnRequest;
use App\Http\Requests\UpdateDnDeliveryDateRequest;
use App\Models\DeliveryNote;
use App\Models\DeliverySchedule;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class DeliveryNoteController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $notes = DeliveryNote::query()
            ->visibleTo($user)
            ->with([
                'purchaseOrder.supplierRm',
                'purchaseOrderItem.item',
                'deliverySchedule.ohpSupplier',
                'ohpConfirmation',
                'receiving',
            ])
            ->when(
                $request->string('status')->isNotEmpty(),
                fn ($q) => $q->whereHas('deliverySchedule', fn ($sq) => $sq->where('status', $request->string('status')))
            )
            ->latest()
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Dn/Index', [
            'notes' => $notes,
            'filters' => [
                'status' => $request->string('status')->toString(),
            ],
            'scheduleStatuses' => collect(ScheduleStatus::cases())->map(fn ($s) => [
                'value' => $s->value,
                'label' => $s->label(),
            ]),
        ]);
    }

    public function show(DeliveryNote $deliveryNote): Response
    {
        $this->authorize('view', $deliveryNote);

        $deliveryNote->load([
            'purchaseOrder.supplierRm',
            'purchaseOrderItem.item',
            'deliverySchedule.ohpSupplier',
            'ohpConfirmation.confirmer',
            'receivings.receiver',
        ]);
        $deliveryNote->append(['received_qty', 'remaining_qty', 'is_fully_received']);

        return Inertia::render('Dn/Show', [
            'note' => $deliveryNote,
            'sjUrl' => $deliveryNote->ohpConfirmation?->sj_document_path
                ? route('delivery-notes.preview-sj', $deliveryNote)
                : null,
            'receivingEnabled' => (bool) config('qad.receiving_enabled'),
            'qtyCap' => [
                'po_qty' => DnQtyCap::poQty($deliveryNote->purchaseOrderItem),
                'other_qty' => DnQtyCap::otherNotesQty($deliveryNote),
                'max_qty' => DnQtyCap::maxFor($deliveryNote),
            ],
        ]);
    }

    public function print(DeliveryNote $deliveryNote): HttpResponse
    {
        $this->authorize('print', $deliveryNote);

        $deliveryNote->load([
            'purchaseOrder.supplierRm',
            'purchaseOrderItem.item',
            'deliverySchedule.ohpSupplier',
            'receivings.receiver',
        ]);

        return response()
            ->view('dn.print', [
                'note' => $deliveryNote,
                'warehouseReceipt' => $deliveryNote->warehouseReceipt(),
            ])
            ->header('Content-Type', 'text/html; charset=UTF-8')
            ->header('Content-Disposition', 'inline');
    }

    public function previewSj(DeliveryNote $deliveryNote): View
    {
        $this->authorize('view', $deliveryNote);

        [$path, $ext] = $this->sjDocument($deliveryNote);

        return view('dn.sj-preview', [
            'note' => $deliveryNote,
            'fileUrl' => route('delivery-notes.sj-file', $deliveryNote),
            'isImage' => in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true),
            'mime' => $this->sjMime($path, $ext),
        ]);
    }

    public function sjFile(DeliveryNote $deliveryNote): BinaryFileResponse
    {
        $this->authorize('view', $deliveryNote);

        [$path, $ext] = $this->sjDocument($deliveryNote);
        $filename = 'SJ-'.$deliveryNote->dn_number.'.'.$ext;

        return response()->file(Storage::disk('public')->path($path), [
            'Content-Type' => $this->sjMime($path, $ext),
            'Content-Disposition' => 'inline; filename="'.$filename.'"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function sjDocument(DeliveryNote $deliveryNote): array
    {
        $deliveryNote->loadMissing('ohpConfirmation');
        $path = $deliveryNote->ohpConfirmation?->sj_document_path;
        abort_unless($path && Storage::disk('public')->exists($path), 404);

        return [$path, strtolower(pathinfo($path, PATHINFO_EXTENSION))];
    }

    private function sjMime(string $path, string $ext): string
    {
        return match ($ext) {
            'pdf' => 'application/pdf',
            'jpg', 'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'gif' => 'image/gif',
            'webp' => 'image/webp',
            default => Storage::disk('public')->mimeType($path) ?: 'application/octet-stream',
        };
    }

    public function confirmShipment(DeliveryNote $deliveryNote, ConfirmShipment $action): RedirectResponse
    {
        $this->authorize('confirmShipment', $deliveryNote);
        $action->execute($deliveryNote, request()->user());

        return back()->with('success', 'Pengiriman ke Supplier OHP berhasil dikonfirmasi.');
    }

    public function generateDn(
        GenerateDnRequest $request,
        DeliverySchedule $delivery_schedule,
        GenerateDns $action,
    ): RedirectResponse {
        $delivery_schedule->load(['deliveryNote', 'purchaseOrder']);

        $action->executeForSchedule(
            $delivery_schedule,
            $request->validated('rm_sj_number'),
            $request->validated('delivery_date'),
        );

        // Stay on the PO page (not the new DN's page) — a PO often has
        // several schedules needing a DN each, so this lets Supplier RM
        // generate them one after another without navigating back and forth.
        return back()->with('success', 'DN berhasil digenerate. Silakan print/reprint lalu konfirmasi berangkat.');
    }

    public function updateDeliveryDate(
        UpdateDnDeliveryDateRequest $request,
        DeliveryNote $deliveryNote,
    ): RedirectResponse {
        $data = $request->validated();
        $payload = [
            'delivery_date' => $data['delivery_date'],
            'rm_sj_number' => trim($data['rm_sj_number']),
        ];

        if (array_key_exists('qty', $data) && $data['qty'] !== null) {
            $payload['qty'] = (int) $data['qty'];
        }

        $deliveryNote->update($payload);

        if ($deliveryNote->deliverySchedule) {
            $schedulePayload = [
                'rm_sj_number' => $payload['rm_sj_number'],
            ];
            if (isset($payload['qty'])) {
                $schedulePayload['qty_confirmed'] = $payload['qty'];
            }
            $deliveryNote->deliverySchedule->update($schedulePayload);
        }

        return back()->with('success', 'Surat jalan diperbarui. Silakan reprint DN.');
    }

    public function confirmOhp(
        ConfirmOhpRequest $request,
        DeliveryNote $deliveryNote,
        ConfirmByOhp $action,
    ): RedirectResponse {
        $action->execute(
            $deliveryNote,
            $request->user(),
            $request->file('sj_document'),
            $request->validated('notes')
        );

        return back()->with('success', 'Konfirmasi OHP berhasil. Menunggu receiving PPIC.');
    }
}
