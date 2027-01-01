import { jsPDF } from 'jspdf';
import type { ShippingLabelData } from '../types/marketplace';
import { formatINR } from './pricing';

function generateBarPattern(input: string): number[] {
  const bars: number[] = [2, 1, 1, 2]; // start guard
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    bars.push(((code >> 0) & 1) ? 2 : 1);
    bars.push(((code >> 1) & 1) ? 2 : 1);
    bars.push(((code >> 2) & 1) ? 1 : 2);
    bars.push(((code >> 3) & 1) ? 2 : 1);
  }
  bars.push(2, 1, 2, 1); // stop guard
  return bars;
}

export function downloadShippingLabelPdf(label: ShippingLabelData): void {
  // 4 x 6 inches thermal label (288 x 432 pt)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: [288, 432],
  });

  const margin = 12;
  const w = 288 - margin * 2;

  // Outer frame
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1.5);
  doc.rect(margin, margin, w, 432 - margin * 2);

  // Header band: Courier + Payment Mode
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, margin, w, 42, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(label.courier.toUpperCase(), margin + 10, margin + 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('PUKKA VERIFIED LOGISTICS · AIR/SURFACE', margin + 10, margin + 34);

  // Payment badge box
  doc.setFillColor(label.paymentMode === 'COD' ? 180 : 15, label.paymentMode === 'COD' ? 83 : 118, label.paymentMode === 'COD' ? 9 : 110);
  doc.rect(margin + w - 76, margin + 6, 68, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(label.paymentMode, margin + w - 42, margin + 20, { align: 'center' });
  if (label.paymentMode === 'COD') {
    doc.setFontSize(7);
    doc.text(`COLLECT ${formatINR(label.codAmountInr).replace('₹', 'Rs.')}`, margin + w - 42, margin + 30, {
      align: 'center',
    });
  } else {
    doc.setFontSize(7);
    doc.text('DO NOT COLLECT', margin + w - 42, margin + 30, { align: 'center' });
  }

  // Routing Hub Banner
  let y = margin + 42;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1);
  doc.line(margin, y, margin + w, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('HUB ROUTING CODE', margin + 10, y + 14);
  doc.setFontSize(18);
  doc.text(label.routingCode, margin + 10, y + 32);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`PIN: ${label.deliveryAddress.pinCode}`, margin + w - 10, y + 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(`WT: ${(label.weightGrams / 1000).toFixed(2)} KG · ${label.dimensionsCm}`, margin + w - 10, y + 30, {
    align: 'right',
  });

  // Barcode block
  y += 42;
  doc.line(margin, y, margin + w, y);
  const bars = generateBarPattern(label.barcodePayload);
  const barAreaW = w - 24;
  const totalUnits = bars.reduce((sum, v) => sum + v, 0);
  const unitW = barAreaW / totalUnits;
  let bx = margin + 12;
  doc.setFillColor(0, 0, 0);
  bars.forEach((units, idx) => {
    const bw = units * unitW;
    if (idx % 2 === 0) {
      doc.rect(bx, y + 10, bw, 46, 'F');
    }
    bx += bw;
  });

  doc.setFont('courier', 'bold');
  doc.setFontSize(10);
  doc.text(`AWB: ${label.awbNumber}`, margin + w / 2, y + 68, { align: 'center' });

  // Deliver to (Hub / Buyer)
  y += 78;
  doc.line(margin, y, margin + w, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('SHIP TO (VERIFYING HUB -> FINAL BUYER)', margin + 10, y + 13);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(label.deliveryAddress.fullName, margin + 10, y + 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const delAddrLines = doc.splitTextToSize(
    `${label.deliveryAddress.addressLine1}${label.deliveryAddress.addressLine2 ? ', ' + label.deliveryAddress.addressLine2 : ''}, ${label.deliveryAddress.city}, ${label.deliveryAddress.state} - ${label.deliveryAddress.pinCode}`,
    w - 20
  );
  doc.text(delAddrLines, margin + 10, y + 38);
  const afterDelY = y + 38 + delAddrLines.length * 10;
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.text(`HUB: ${label.hubName}`, margin + 10, afterDelY + 2);
  doc.text(`TEL: +91 ${label.deliveryAddress.phone}`, margin + 10, afterDelY + 12);

  // Return / Pickup address
  y = Math.max(y + 82, afterDelY + 22);
  doc.line(margin, y, margin + w, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('PICKUP / SELLER ORIGIN (RETURN IF UNDELIVERED)', margin + 10, y + 13);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text(label.pickupAddress.fullName, margin + 10, y + 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const pickLines = doc.splitTextToSize(
    `${label.pickupAddress.addressLine1}, ${label.pickupAddress.city}, ${label.pickupAddress.state} - ${label.pickupAddress.pinCode} | +91 ${label.pickupAddress.phone}`,
    w - 20
  );
  doc.text(pickLines, margin + 10, y + 35);

  // Item & Electronics Handling Declaration
  y = y + 38 + pickLines.length * 9 + 4;
  doc.line(margin, y, margin + w, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('ITEM & VERIFICATION DECLARATION', margin + 10, y + 12);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  const itemLines = doc.splitTextToSize(label.itemTitle, w - 20);
  doc.text(itemLines, margin + 10, y + 24);
  const itemMetaY = y + 24 + itemLines.length * 10;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.text(`ORDER: ${label.orderNumber}`, margin + 10, itemMetaY + 2);
  doc.text(`CATEGORY: ${label.category}`, margin + 10, itemMetaY + 12);
  doc.text(`SERIAL/IMEI: ${label.serialMasked}`, margin + 10, itemMetaY + 22);
  doc.text(
    `DECLARED VALUE: Rs. ${label.declaredValueInr.toLocaleString('en-IN')}`,
    margin + 10,
    itemMetaY + 32
  );

  // Fragile electronics footer banner
  doc.setFillColor(241, 245, 249);
  doc.rect(margin + 1, 432 - margin - 34, w - 2, 33, 'F');
  doc.setDrawColor(15, 23, 42);
  doc.line(margin, 432 - margin - 34, margin + w, 432 - margin - 34);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('FRAGILE ELECTRONICS · KEEP DRY · LI-ION BATTERY', margin + w / 2, 432 - margin - 20, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'TAMPER-EVIDENT SEAL REQUIRED · PUKKA ESCROW PROTECTED SHIPMENT',
    margin + w / 2,
    432 - margin - 9,
    { align: 'center' }
  );

  doc.save(`pukka-label-${label.awbNumber}.pdf`);
}
