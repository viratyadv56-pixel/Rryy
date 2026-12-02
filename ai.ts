import { GoogleGenAI, Type } from '@google/genai';
import type { AiActivityLog } from '../src/types/zevrn.ts';
import { loadDb, saveDb, type StoreDatabase } from './store.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

function createClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured in server environment secrets. Add GEMINI_API_KEY in AI Studio Secrets to enable ZEVRN AI.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildStoreSnapshot(db: StoreDatabase) {
  const validOrders = db.orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = validOrders
    .filter((o) => o.status !== 'returned')
    .reduce((sum, o) => sum + o.total, 0);
  const codCollected = validOrders
    .filter((o) => o.codStatus === 'collected')
    .reduce((sum, o) => sum + o.total, 0);
  const codPending = validOrders
    .filter((o) => o.codStatus === 'pending' && o.status !== 'returned')
    .reduce((sum, o) => sum + o.total, 0);

  const statusBreakdown: Record<string, number> = {};
  for (const o of db.orders) {
    statusBreakdown[o.status] = (statusBreakdown[o.status] || 0) + 1;
  }

  const lowStockProducts = db.products
    .filter((p) => p.stock <= 8)
    .map((p) => ({
      id: p.id,
      name: p.name,
      totalStock: p.stock,
      outOfStockSizes: p.unavailableSizes || [],
      sizeStock: p.sizeStock || {},
    }));

  const salesByProduct = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of validOrders) {
    for (const item of o.items) {
      const cur = salesByProduct.get(item.productId) || { name: item.name, qty: 0, revenue: 0 };
      cur.qty += item.quantity;
      cur.revenue += item.unitPrice * item.quantity;
      salesByProduct.set(item.productId, cur);
    }
  }

  return {
    brand: 'ZEVRN — WEAR THE VIBE.',
    currency: 'INR',
    paymentModel: 'Cash on Delivery (COD) only',
    totals: {
      productsCount: db.products.length,
      publishedCount: db.products.filter((p) => p.published !== false).length,
      ordersCount: db.orders.length,
      customersCount: db.customers.length,
      totalRevenue,
      codCollected,
      codPending,
      openInquiries: db.contactMessages.filter((m) => m.status === 'new').length,
      pendingReviews: db.reviews.filter((r) => r.status === 'pending').length,
    },
    statusBreakdown,
    lowStockProducts,
    topSellingProducts: Array.from(salesByProduct.values()).sort((a, b) => b.revenue - a.revenue),
    productsCatalog: db.products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      collectionTag: p.collectionTag,
      price: p.price,
      stock: p.stock,
      bestSeller: p.bestSeller,
      newArrival: p.newArrival,
    })),
    recentOrders: db.orders.slice(0, 8).map((o) => ({
      orderId: o.orderId,
      city: o.city,
      total: o.total,
      status: o.status,
      codStatus: o.codStatus,
      codConfirmed: o.codConfirmed,
      createdAt: o.createdAt,
    })),
    activeCoupons: db.coupons.filter((c) => c.active),
  };
}

function recordAiLog(
  action: AiActivityLog['action'],
  prompt: string,
  responsePreview: string,
  actorEmail: string
): AiActivityLog {
  const db = loadDb();
  const entry: AiActivityLog = {
    id: `ai-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    action,
    prompt: prompt.slice(0, 220),
    responsePreview: responsePreview.slice(0, 320),
    actorEmail,
    createdAt: new Date().toISOString(),
  };
  db.aiLogs.unshift(entry);
  if (db.aiLogs.length > 50) db.aiLogs = db.aiLogs.slice(0, 50);
  saveDb(db);
  return entry;
}

export async function runZevrnAiChat(
  prompt: string,
  mode: 'assistant' | 'insights',
  actorEmail: string
): Promise<{ reply: string; log: AiActivityLog }> {
  const db = loadDb();
  const snapshot = buildStoreSnapshot(db);
  const ai = createClient();

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `LIVE STORE DATA (JSON):\n${JSON.stringify(snapshot)}\n\nADMIN QUESTION:\n${prompt}`,
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        'You are ZEVRN AI, the internal business and operations intelligence assistant for ZEVRN ("WEAR THE VIBE.", luxury Indian streetwear & tailored menswear, Cash on Delivery only). Base every metric, SKU name, stock level, and order observation strictly on the provided LIVE STORE DATA JSON. Never invent numbers or claim to have modified database records. Keep responses crisp, structured with clear headings or concise bullet points, and directly actionable.',
      temperature: 0.35,
    },
  });

  const reply = response.text?.trim() || 'No insight generated.';
  const log = recordAiLog(mode, prompt, reply, actorEmail);
  return { reply, log };
}

export async function generateProductDescriptionAi(
  input: {
    name: string;
    fabric: string;
    fit: string;
    color: string;
    style: string;
  },
  actorEmail: string
): Promise<{
  description: string;
  material: string;
  specifications: string[];
  seoTitle: string;
  seoDescription: string;
  log: AiActivityLog;
}> {
  const ai = createClient();
  const prompt = `Generate minimal luxury streetwear product copy for ZEVRN ("WEAR THE VIBE.") given:
Product Name: ${input.name}
Fabric/GSM: ${input.fabric}
Fit/Block: ${input.fit}
Colorway: ${input.color}
Style/Occasion: ${input.style}`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are the creative copywriter for ZEVRN streetwear. Tone: minimal, architectural, editorial, concise. Avoid generic hype words.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          material: { type: Type.STRING },
          specifications: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          seoTitle: { type: Type.STRING },
          seoDescription: { type: Type.STRING },
        },
        required: ['description', 'material', 'specifications', 'seoTitle', 'seoDescription'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as {
    description?: string;
    material?: string;
    specifications?: string[];
    seoTitle?: string;
    seoDescription?: string;
  };
  const result = {
    description: parsed.description || '',
    material: parsed.material || input.fabric,
    specifications: Array.isArray(parsed.specifications) ? parsed.specifications : [],
    seoTitle: parsed.seoTitle || `${input.name} | ZEVRN`,
    seoDescription: parsed.seoDescription || '',
  };

  const log = recordAiLog(
    'description',
    `Product copy for ${input.name} (${input.fabric})`,
    result.description,
    actorEmail
  );
  return { ...result, log };
}

export async function generateMarketingCopyAi(
  input: {
    campaignGoal: string;
    productFocus: string;
    channel: string;
    offerCode?: string;
  },
  actorEmail: string
): Promise<{
  headline: string;
  instagramCaption: string;
  launchAnnouncement: string;
  emailSubject: string;
  emailBody: string;
  log: AiActivityLog;
}> {
  const ai = createClient();
  const prompt = `Create ZEVRN ("WEAR THE VIBE.") campaign copy for:
Goal: ${input.campaignGoal}
Featured Piece / Capsule: ${input.productFocus}
Channel Focus: ${input.channel}
Promo Code: ${input.offerCode || 'ZEVRN10'}
Note: Cash on Delivery across India is a key trust differentiator.`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You write clean, confident, minimal luxury streetwear campaign copy for ZEVRN (@zevrn.in). Never use spammy emojis or exaggerated claims.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          instagramCaption: { type: Type.STRING },
          launchAnnouncement: { type: Type.STRING },
          emailSubject: { type: Type.STRING },
          emailBody: { type: Type.STRING },
        },
        required: [
          'headline',
          'instagramCaption',
          'launchAnnouncement',
          'emailSubject',
          'emailBody',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as {
    headline?: string;
    instagramCaption?: string;
    launchAnnouncement?: string;
    emailSubject?: string;
    emailBody?: string;
  };
  const result = {
    headline: parsed.headline || 'WEAR THE VIBE.',
    instagramCaption: parsed.instagramCaption || '',
    launchAnnouncement: parsed.launchAnnouncement || '',
    emailSubject: parsed.emailSubject || 'ZEVRN Drop 04 Dispatch',
    emailBody: parsed.emailBody || '',
  };
  const log = recordAiLog(
    'marketing',
    `${input.campaignGoal} · ${input.productFocus}`,
    result.instagramCaption || result.headline,
    actorEmail
  );
  return { ...result, log };
}
