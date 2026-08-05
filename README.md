# فاتورتي | Fatoraty

تطبيق PWA عربي (RTL) لرفع **صورة فاتورة مبيعات** وقراءتها ثم مراجعتها وتحويلها إلى تحليل للتكلفة، سعر البيع، وهامش الربح.

## المسار الأساسي

`Browse Photos / Take Photo → معاينة → OCR → مراجعة يدوية → تحليل → حفظ محلي`

لا توجد فاتورة تجريبية أو نتائج ثابتة في التطبيق. أي أصناف أو إجماليات معروضة تأتي من OCR للصورة المختارة أو من التعديلات التي يجريها المستخدم في شاشة المراجعة.

## التشغيل

```bash
npm install
npm run dev
```

لإنتاج نسخة PWA:

```bash
npm run build
npm run preview
```

## OCR قابل للاستبدال

يوجد حدّ مستقل في `src/services/ocrService.ts`:

- **بدون إعدادات إضافية:** يستخدم التطبيق `Tesseract.js` في المتصفح بلغة عربية/إنجليزية.
- **مع خدمة OCR خارجية:** أضف المتغير التالي إلى `.env.local`:

```bash
VITE_OCR_API_URL=https://your-ocr-service.example/analyze
```

ترسل الخدمة الصورة كـ `multipart/form-data` في الحقل `image`. يمكن أن تعيد `text` / `extractedText` فقط، أو بيانات منظمة بهذا الشكل:

```json
{
  "invoiceNumber": "INV-100",
  "invoiceDate": "2026-08-05",
  "supplier": "اسم المورد",
  "items": [
    {
      "name": "اسم الصنف",
      "sku": "SKU-1",
      "quantity": 1,
      "unit": "carton",
      "piecesPerCarton": 24,
      "priceBeforeDiscount": 600,
      "discountAmount": 24,
      "priceAfterDiscount": 576,
      "lineTotal": 576
    }
  ],
  "totals": {
    "totalBeforeDiscount": 600,
    "totalDiscount": 24,
    "totalAfterDiscount": 576
  },
  "confidence": 92
}
```

تعامل واجهة المراجعة كل قيمة OCR كقيمة تحتاج تدقيقًا؛ ولا تفترض أن الصنف كرتونة عندما تكون الوحدة غير واضحة.

## الحسابات

- سعر قطعة الكرتونة = `سعر الكرتونة ÷ عدد القطع`.
- هامش الربح = `((سعر البيع - التكلفة بعد الخصم) ÷ سعر البيع) × 100`.
- عند انخفاض سعر البيع عن التكلفة يظهر **خسارة** مع النسبة.
- عند غياب إجمالي في الصورة، يحسب التطبيق الإجمالي من الأصناف ويشير بوضوح إلى أنه محسوب.

## التخزين وPWA

تُحفظ الفواتير والمسوّدات محليًا في IndexedDB (مع بديل محدود للمتصفحات التي لا توفره). يحتوي المشروع على `manifest.json`، أيقونات، شاشة بداية، وتسجيل Service Worker عبر `vite-plugin-pwa`.
