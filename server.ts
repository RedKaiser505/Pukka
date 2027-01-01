import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  calculateOrderQuote,
  getHubForPinCode,
  selectCourierForShipment,
  validateDevicePrice,
} from './src/lib/pricing.ts';
import type {
  ConditionGrade,
  ElectronicsCategory,
  PaymentMethod,
  ShippingAddress,
  ShippingLabelData,
} from './src/types/marketplace.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// Validate electronics listing price against MRP & condition depreciation rules
app.post('/api/listings/validate-price', (req, res) => {
  const body = req.body ?? {};
  const category = String(body.category || 'Smartphones') as ElectronicsCategory;
  const condition = String(body.condition || 'Good') as ConditionGrade;
  const mrpInr = Number(body.mrpInr);
  const priceInr = Number(body.priceInr);
  const ageMonths = Number(body.ageMonths ?? 0);
  const format = (body.format === 'auction' || body.format === 'offer' ? body.format : 'fixed') as
    | 'fixed'
    | 'offer'
    | 'auction';

  if (!Number.isFinite(mrpInr) || !Number.isFinite(priceInr)) {
    return res.status(400).json({ error: 'Invalid numeric price values.' });
  }

  const result = validateDevicePrice({
    category,
    condition,
    mrpInr,
    priceInr,
    ageMonths,
    format,
  });

  return res.json(result);
});

// Authoritative escrow fee, shipping, GST, and COD advance quote
app.post('/api/orders/quote', (req, res) => {
  const body = req.body ?? {};
  const itemPriceInr = Number(body.itemPriceInr);
  const weightGrams = Number(body.weightGrams || 500);
  const pinCode = String(body.pinCode || '560001');
  const paymentMethod = (
    ['UPI', 'Card', 'Net Banking', 'COD'].includes(body.paymentMethod) ? body.paymentMethod : 'UPI'
  ) as PaymentMethod;

  if (!Number.isFinite(itemPriceInr) || itemPriceInr < 500) {
    return res.status(400).json({ error: 'Invalid item price for escrow quote.' });
  }

  const quote = calculateOrderQuote({
    itemPriceInr,
    weightGrams: Math.max(100, Math.min(25000, weightGrams)),
    pinCode,
    paymentMethod,
  });

  return res.json(quote);
});

// Generate structured Indian courier AWB & thermal 4x6 shipping label payload
app.post('/api/shipping/label', (req, res) => {
  const body = req.body ?? {};
  const orderNumber = String(body.orderNumber || '').trim();
  const itemTitle = String(body.itemTitle || 'Verified Electronics Parcel').slice(0, 120);
  const category = String(body.category || 'Smartphones') as ElectronicsCategory;
  const serialMasked = String(body.serialMasked || '•••• 0000').slice(0, 32);
  const declaredValueInr = Math.max(500, Number(body.declaredValueInr || 1000));
  const weightGrams = Math.max(100, Math.min(25000, Number(body.weightGrams || 500)));
  const paymentMode: 'PREPAID' | 'COD' = body.paymentMode === 'COD' ? 'COD' : 'PREPAID';
  const codAmountInr = paymentMode === 'COD' ? Math.max(0, Number(body.codAmountInr || 0)) : 0;
  const pickupAddress = body.pickupAddress as ShippingAddress | undefined;
  const deliveryAddress = body.deliveryAddress as ShippingAddress | undefined;

  if (!orderNumber || !pickupAddress?.pinCode || !deliveryAddress?.pinCode) {
    return res.status(400).json({ error: 'Order number, pickup address, and delivery address are required.' });
  }

  const courier = body.courier || selectCourierForShipment(weightGrams, declaredValueInr);
  const courierCode =
    courier === 'BlueDart' ? 'BD' : courier === 'Delhivery' ? 'DL' : courier === 'DTDC' ? 'DT' : 'XB';
  const numericSuffix = orderNumber.replace(/\D/g, '').slice(-5) || String(Date.now()).slice(-5);
  const awbNumber = `PK${courierCode}${pickupAddress.pinCode.slice(0, 6)}${numericSuffix}`;
  const hub = getHubForPinCode(deliveryAddress.pinCode);

  const dimensionsCm =
    category === 'Laptops'
      ? '38 × 28 × 9 cm'
      : category === 'Gaming'
        ? '42 × 32 × 18 cm'
        : category === 'Cameras'
          ? '24 × 18 × 14 cm'
          : '20 × 14 × 7 cm';

  const label: ShippingLabelData = {
    awbNumber,
    orderNumber,
    courier,
    routingCode: hub.routingCode,
    hubName: hub.hubName,
    hubAddress: hub.hubAddress,
    paymentMode,
    codAmountInr,
    declaredValueInr,
    weightGrams,
    dimensionsCm,
    pickupAddress,
    deliveryAddress,
    itemTitle,
    category,
    serialMasked,
    barcodePayload: awbNumber,
    fragileElectronics: true,
    generatedAt: new Date().toISOString(),
  };

  return res.json(label);
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'pukka-api' });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pukka server running on http://localhost:${PORT}`);
  });
}

startServer();
