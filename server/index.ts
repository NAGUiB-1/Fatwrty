import 'dotenv/config';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { analyzeInvoiceImage } from './invoiceGemini';

export const app = new Hono();

// Enable CORS for development
app.use('/api/*', cors());

// Health endpoint — does NOT expose API key
app.get('/api/health', (c) => {
  const hasKey = !!process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
  return c.json({ status: 'ok', gemini: hasKey, model });
});

// OCR analysis endpoint
app.post('/api/ocr/analyze', async (c) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return c.json({ error: 'GEMINI_API_KEY غير مُعد. راجع ملف .env.' }, 500);
  }

  try {
    const body = await c.req.parseBody();
    const imageFile = body['image'];

    if (!imageFile) {
      return c.json(
        { error: 'لم يتم إرفاق صورة في الحقل "image".' },
        400,
      );
    }

    if (typeof imageFile === 'string') {
      return c.json(
        { error: 'الحقل "image" يجب أن يكون ملفًا وليس نصًا.' },
        400,
      );
    }

    // imageFile is a File (Web API)
    const arrayBuffer = await imageFile.arrayBuffer();
    const mimeType = imageFile.type || 'image/jpeg';

    const result = await analyzeInvoiceImage(arrayBuffer, mimeType);
    return c.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'خطأ غير معروف';
    console.error('OCR analysis error:', message);
    return c.json({ error: `فشل تحليل الصورة: ${message}` }, 500);
  }
});

// Start server only when run directly (not when imported by tests)
const isMain = process.argv[1]?.includes('server/index');
if (isMain) {
  const port = Number(process.env.PORT) || 8787;
  serve({ fetch: app.fetch, port }, () => {
    console.log(`🚀 API server running on http://localhost:${port}`);
  });
}
