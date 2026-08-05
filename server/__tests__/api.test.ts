import { describe, it, expect } from 'vitest';
import { app } from '../index';

describe('API endpoints', () => {
  it('GET /api/health returns ok without exposing the API key', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);

    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    // gemini is a boolean flag, never the actual key
    expect(typeof body.gemini).toBe('boolean');
    // model is the model name, not the key
    expect(body.model).toBe('gemini-2.5-flash-lite');

    // Ensure no key is leaked
    const text = JSON.stringify(body);
    expect(text).not.toContain('GEMINI_API_KEY');
    if (process.env.GEMINI_API_KEY) {
      expect(text).not.toContain(process.env.GEMINI_API_KEY);
    }
  });

  it('POST /api/ocr/analyze returns error when no image is attached', async () => {
    const res = await app.request('/api/ocr/analyze', {
      method: 'POST',
    });
    // Will be 500 if no GEMINI_API_KEY, 400 if no image
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
