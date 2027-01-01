import { Download, Printer } from 'lucide-react';
import type { ShippingLabelData } from '../types/marketplace';
import { formatINR } from '../lib/pricing';
import { downloadShippingLabelPdf } from '../lib/pdfLabel';

interface ShippingLabelCardProps {
  label: ShippingLabelData;
  compact?: boolean;
}

function BarcodeSvg({ value }: { value: string }) {
  const widths: number[] = [2, 1, 1, 2];
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    widths.push((c & 1) ? 2 : 1);
    widths.push((c & 2) ? 2 : 1);
    widths.push((c & 4) ? 1 : 2);
    widths.push((c & 8) ? 2 : 1);
  }
  widths.push(2, 1, 2, 1);

  const totalUnits = widths.reduce((a, b) => a + b, 0);
  let x = 0;

  return (
    <svg
      viewBox={`0 0 ${totalUnits} 52`}
      className="h-14 w-full"
      preserveAspectRatio="none"
      aria-label={`Barcode for AWB ${value}`}
    >
      {widths.map((w, i) => {
        const currentX = x;
        x += w;
        if (i % 2 !== 0) return null;
        return <rect key={i} x={currentX} y={0} width={w} height={52} fill="#0F172A" />;
      })}
    </svg>
  );
}

function MiniQrSvg({ seed }: { seed: string }) {
  const size = 9;
  const cells: boolean[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (isCorner) {
        const inner =
          (r === 1 && c === 1) ||
          (r === 1 && c === size - 2) ||
          (r === size - 2 && c === 1);
        cells.push(!inner);
      } else {
        const code = seed.charCodeAt((r * size + c) % seed.length);
        cells.push((code + r * 3 + c * 7) % 2 === 0);
      }
    }
  }

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-14 w-14 shrink-0" aria-hidden="true">
      <rect width={size} height={size} fill="#FFFFFF" />
      {cells.map((filled, idx) => {
        if (!filled) return null;
        const r = Math.floor(idx / size);
        const c = idx % size;
        return <rect key={idx} x={c} y={r} width={1} height={1} fill="#0F172A" />;
      })}
    </svg>
  );
}

export function ShippingLabelCard({ label, compact = false }: ShippingLabelCardProps) {
  return (
    <div className="space-y-4">
      {/* 4x6 Thermal Preview Container */}
      <div
        id="printable-shipping-label"
        className={`mx-auto w-full ${
          compact ? 'max-w-[360px]' : 'max-w-[384px]'
        } rounded-lg border-2 border-[#0F172A] bg-white text-[#0F172A] overflow-hidden`}
      >
        {/* Top Courier Band */}
        <div className="flex items-center justify-between bg-[#0F172A] px-4 py-3 text-white">
          <div>
            <p className="font-display text-lg font-bold tracking-tight uppercase">
              {label.courier}
            </p>
            <p className="text-[10px] tracking-wider text-slate-300">
              PUKKA VERIFIED LOGISTICS
            </p>
          </div>
          <div
            className={`rounded px-2.5 py-1.5 text-center ${
              label.paymentMode === 'COD' ? 'bg-[#B45309]' : 'bg-[#0F766E]'
            }`}
          >
            <p className="text-xs font-bold leading-none">{label.paymentMode}</p>
            <p className="mt-1 text-[9px] leading-none text-white/90 font-mono tabular-nums">
              {label.paymentMode === 'COD'
                ? `COLLECT ${formatINR(label.codAmountInr)}`
                : 'DO NOT COLLECT'}
            </p>
          </div>
        </div>

        {/* Routing Code Row */}
        <div className="flex items-center justify-between border-b border-[#0F172A] px-4 py-2.5">
          <div>
            <p className="text-[10px] font-semibold text-[#64748B]">HUB ROUTING CODE</p>
            <p className="font-mono text-2xl font-bold tracking-tight tabular-nums leading-tight">
              {label.routingCode}
            </p>
          </div>
          <div className="text-right font-mono text-[11px] tabular-nums">
            <p className="font-bold">PIN {label.deliveryAddress.pinCode}</p>
            <p className="text-[#475569]">
              {(label.weightGrams / 1000).toFixed(2)} kg · {label.dimensionsCm}
            </p>
          </div>
        </div>

        {/* Barcode + QR */}
        <div className="border-b border-[#0F172A] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <BarcodeSvg value={label.barcodePayload} />
              <p className="mt-1 text-center font-mono text-xs font-bold tracking-wider tabular-nums">
                AWB: {label.awbNumber}
              </p>
            </div>
            <MiniQrSvg seed={label.barcodePayload} />
          </div>
        </div>

        {/* Ship To */}
        <div className="border-b border-[#0F172A] px-4 py-3 text-xs leading-relaxed">
          <p className="text-[10px] font-bold text-[#64748B]">
            SHIP TO (VIA {label.hubName.toUpperCase()})
          </p>
          <p className="mt-1 text-sm font-bold text-[#0F172A]">
            {label.deliveryAddress.fullName}
          </p>
          <p className="text-[#334155]">
            {label.deliveryAddress.addressLine1}
            {label.deliveryAddress.addressLine2 ? `, ${label.deliveryAddress.addressLine2}` : ''}
          </p>
          <p className="font-medium text-[#0F172A]">
            {label.deliveryAddress.city}, {label.deliveryAddress.state} —{' '}
            <span className="font-mono tabular-nums">{label.deliveryAddress.pinCode}</span>
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-[#475569]">
            Tel: +91 {label.deliveryAddress.phone}
          </p>
        </div>

        {/* Pickup Origin */}
        <div className="border-b border-[#0F172A] px-4 py-2.5 text-[11px] leading-snug">
          <p className="text-[10px] font-bold text-[#64748B]">
            PICKUP / RETURN ORIGIN (SELLER)
          </p>
          <p className="mt-0.5 font-semibold text-[#0F172A]">
            {label.pickupAddress.fullName}
          </p>
          <p className="text-[#475569]">
            {label.pickupAddress.addressLine1}, {label.pickupAddress.city},{' '}
            {label.pickupAddress.state} — {label.pickupAddress.pinCode} · +91{' '}
            {label.pickupAddress.phone}
          </p>
        </div>

        {/* Item Declaration */}
        <div className="px-4 py-2.5 text-[11px] leading-snug">
          <p className="text-[10px] font-bold text-[#64748B]">
            ELECTRONICS DECLARATION
          </p>
          <p className="mt-0.5 font-semibold text-[#0F172A] line-clamp-2">{label.itemTitle}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1 font-mono text-[10px] tabular-nums text-[#334155]">
            <span>Order: {label.orderNumber}</span>
            <span className="text-right">Value: {formatINR(label.declaredValueInr)}</span>
            <span>Category: {label.category}</span>
            <span className="text-right">Serial: {label.serialMasked}</span>
          </div>
        </div>

        {/* Fragile Footer */}
        <div className="border-t border-[#0F172A] bg-[#F1F5F9] px-4 py-2 text-center">
          <p className="text-[10px] font-bold tracking-wide text-[#0F172A]">
            FRAGILE ELECTRONICS · KEEP DRY · LI-ION BATTERY
          </p>
          <p className="text-[9px] text-[#475569]">
            Tamper-evident seal required · Pukka Escrow Protected Shipment
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => downloadShippingLabelPdf(label)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          Download 4×6 PDF Label
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B] px-4 py-2.5 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#334155] transition-colors whitespace-nowrap"
        >
          <Printer className="h-4 w-4" />
          Print Label
        </button>
      </div>
    </div>
  );
}
