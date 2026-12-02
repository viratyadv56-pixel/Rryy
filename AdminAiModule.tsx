import { useState } from 'react';
import { Copy, FileText, Megaphone, Send, Sparkles } from 'lucide-react';
import type { AiActivityLog } from '../types/zevrn';
import {
  apiAiChat,
  apiAiDescribeProduct,
  apiAiMarketingCopy,
} from '../services/apiClient';

const QUICK_PROMPTS = [
  {
    label: 'Sales Analysis',
    mode: 'assistant' as const,
    prompt: "Analyze ZEVRN's current sales performance, COD collection rate, and top products.",
  },
  {
    label: 'Inventory Intelligence',
    mode: 'assistant' as const,
    prompt: 'Which ZEVRN products or sizes are running low on stock and need restocking?',
  },
  {
    label: 'Daily Business Insights',
    mode: 'insights' as const,
    prompt: 'Provide today’s executive summary and 3 actionable recommendations to boost ZEVRN orders.',
  },
  {
    label: 'Pending COD Orders',
    mode: 'assistant' as const,
    prompt: 'Summarize pending COD orders and customer inquiries requiring immediate follow-up.',
  },
];

interface AdminAiModuleProps {
  logs: AiActivityLog[];
  onNewLog: (log: AiActivityLog) => void;
}

export function AdminAiModule({ logs, onNewLog }: AdminAiModuleProps) {
  const [subTab, setSubTab] = useState<'chat' | 'describe' | 'marketing' | 'logs'>('chat');

  // Chat state
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Description generator state
  const [prodName, setProdName] = useState('Monolith 480gsm Boxy Zip Hoodie');
  const [prodFabric, setProdFabric] = useState('480gsm 100% organic loopback cotton');
  const [prodFit, setProdFit] = useState('Boxy dropped shoulder');
  const [prodColor, setProdColor] = useState('Washed Obsidian');
  const [prodStyle, setProdStyle] = useState('Minimal everyday luxury streetwear');
  const [descResult, setDescResult] = useState<{
    description: string;
    material: string;
    specifications: string[];
    seoTitle: string;
    seoDescription: string;
  } | null>(null);
  const [descLoading, setDescLoading] = useState(false);

  // Marketing generator state
  const [mktGoal, setMktGoal] = useState('Drop 04 Capsule Launch');
  const [mktFocus, setMktFocus] = useState('500gsm Concrete Boxy Hoodie & Pleated Street Cargo');
  const [mktChannel, setMktChannel] = useState('Instagram @zevrn.in + Email Dispatch');
  const [mktOffer, setMktOffer] = useState('ZEVRN10');
  const [mktResult, setMktResult] = useState<{
    headline: string;
    instagramCaption: string;
    launchAnnouncement: string;
    emailSubject: string;
    emailBody: string;
  } | null>(null);
  const [mktLoading, setMktLoading] = useState(false);

  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyText = (label: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedField(label);
    window.setTimeout(() => setCopiedField(null), 1500);
  };

  const sendPrompt = async (textToSend: string, mode: 'assistant' | 'insights' = 'assistant') => {
    const clean = textToSend.trim();
    if (!clean) return;
    setAiError(null);
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setPrompt('');
    setChatLoading(true);
    try {
      const res = await apiAiChat(clean, mode);
      setMessages((prev) => [...prev, { role: 'ai', text: res.reply }]);
      onNewLog(res.log);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'ZEVRN AI request failed.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleDescribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError(null);
    setDescLoading(true);
    try {
      const res = await apiAiDescribeProduct({
        name: prodName,
        fabric: prodFabric,
        fit: prodFit,
        color: prodColor,
        style: prodStyle,
      });
      setDescResult(res);
      onNewLog(res.log);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Description generation failed.');
    } finally {
      setDescLoading(false);
    }
  };

  const handleMarketing = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError(null);
    setMktLoading(true);
    try {
      const res = await apiAiMarketingCopy({
        campaignGoal: mktGoal,
        productFocus: mktFocus,
        channel: mktChannel,
        offerCode: mktOffer,
      });
      setMktResult(res);
      onNewLog(res.log);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Marketing copy generation failed.');
    } finally {
      setMktLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#D7D1C4] p-5 shadow-xs">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#747C6D] font-semibold">
            ZEVRN AI Business Engine
          </p>
          <h2 className="font-display text-2xl font-bold text-[#172820] mt-1">
            Executive Assistant, Copywriter &amp; Insights
          </h2>
          <p className="text-xs text-[#747C6D] mt-1">
            Grounded directly in live ZEVRN catalog, inventory, COD orders, and customer records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['chat', 'Business Assistant', Sparkles],
              ['describe', 'Product Copy', FileText],
              ['marketing', 'Marketing Studio', Megaphone],
              ['logs', `Activity (${logs.length})`, FileText],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-colors ${
                subTab === key
                  ? 'bg-[#172820] text-white border-[#172820]'
                  : 'bg-[#F8F6F0] text-[#252A26] border-[#D7D1C4] hover:border-[#172820]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {aiError && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {aiError}
        </div>
      )}

      {subTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
              <p className="text-xs uppercase tracking-wider text-[#747C6D] font-semibold">
                One-Click Executive Prompts
              </p>
              <div className="space-y-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    disabled={chatLoading}
                    onClick={() => void sendPrompt(q.prompt, q.mode)}
                    className="w-full text-left p-3 border border-[#D7D1C4] bg-[#F8F6F0] hover:border-[#172820] hover:bg-[#E8E0D1]/40 transition-colors"
                  >
                    <p className="text-xs font-bold text-[#172820]">{q.label}</p>
                    <p className="text-[11px] text-[#747C6D] mt-0.5 line-clamp-2">{q.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-[#D7D1C4] flex flex-col min-h-[460px] shadow-xs">
            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[520px]">
              {messages.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <Sparkles className="w-7 h-7 mx-auto text-[#B49A75]" />
                  <p className="font-semibold text-sm text-[#172820]">Ask ZEVRN AI about your store</p>
                  <p className="text-xs text-[#747C6D] max-w-md mx-auto">
                    Select a quick prompt on the left or ask about revenue trends, low-stock SKUs,
                    pending COD collections, or campaign ideas.
                  </p>
                </div>
              ) : (
                messages.map((m, i) => (
                  <div
                    key={i}
                    className={`p-4 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#172820] text-[#F8F6F0] ml-8'
                        : 'bg-[#F8F6F0] text-[#252A26] border border-[#D7D1C4] mr-8'
                    }`}
                  >
                    <p className="text-[10px] uppercase tracking-wider opacity-70 mb-1 font-semibold">
                      {m.role === 'user' ? 'Admin' : 'ZEVRN AI'}
                    </p>
                    {m.text}
                  </div>
                ))
              )}
              {chatLoading && (
                <div className="p-4 bg-[#F8F6F0] border border-[#D7D1C4] text-xs text-[#747C6D] mr-8">
                  Analyzing live store data...
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendPrompt(prompt);
              }}
              className="p-4 border-t border-[#D7D1C4] flex gap-2"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about sales, stock levels, pending COD orders, or product copy..."
                className="flex-1 px-3.5 py-2.5 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
              <button
                type="submit"
                disabled={chatLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] transition-colors disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Ask AI</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {subTab === 'describe' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleDescribe}
            className="lg:col-span-5 bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs"
          >
            <h3 className="font-semibold text-sm text-[#172820]">Product Specifications Input</h3>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Product Name</label>
              <input
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Fabric &amp; GSM</label>
              <input
                value={prodFabric}
                onChange={(e) => setProdFabric(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Fit &amp; Silhouette</label>
              <input
                value={prodFit}
                onChange={(e) => setProdFit(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Colourway</label>
              <input
                value={prodColor}
                onChange={(e) => setProdColor(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Brand Tone / Style</label>
              <input
                value={prodStyle}
                onChange={(e) => setProdStyle(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={descLoading}
              className="w-full py-3 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] transition-colors disabled:opacity-50"
            >
              {descLoading ? 'Generating Copy...' : 'Generate Product Copy & SEO'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#D7D1C4] p-5 space-y-4 shadow-xs">
            {!descResult ? (
              <p className="text-xs text-[#747C6D]">
                Enter product attributes to generate ZEVRN editorial descriptions, specifications,
                and SEO metadata.
              </p>
            ) : (
              <>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold uppercase text-[#747C6D]">Description</span>
                    <button
                      type="button"
                      onClick={() => copyText('desc', descResult.description)}
                      className="text-xs underline text-[#172820] inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> {copiedField === 'desc' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed text-[#252A26]">{descResult.description}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-[#747C6D] mb-1">Material</p>
                  <p className="text-xs text-[#252A26]">{descResult.material}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-[#747C6D] mb-1">
                    Specifications
                  </p>
                  <ul className="list-disc list-inside text-xs space-y-1 text-[#252A26]">
                    {descResult.specifications.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 bg-[#F8F6F0] border border-[#D7D1C4] text-xs space-y-1">
                  <p className="font-semibold text-[#172820]">SEO Title: {descResult.seoTitle}</p>
                  <p className="text-[#747C6D]">SEO Meta: {descResult.seoDescription}</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {subTab === 'marketing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleMarketing}
            className="lg:col-span-5 bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs"
          >
            <h3 className="font-semibold text-sm text-[#172820]">Campaign Brief</h3>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Campaign Goal</label>
              <input
                value={mktGoal}
                onChange={(e) => setMktGoal(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Featured Pieces</label>
              <input
                value={mktFocus}
                onChange={(e) => setMktFocus(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Channel</label>
              <input
                value={mktChannel}
                onChange={(e) => setMktChannel(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252A26] mb-1">Promo Code</label>
              <input
                value={mktOffer}
                onChange={(e) => setMktOffer(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#D7D1C4] text-[#252A26] text-sm font-mono-num uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={mktLoading}
              className="w-full py-3 bg-[#172820] text-white text-xs font-semibold hover:bg-[#1F362B] transition-colors disabled:opacity-50"
            >
              {mktLoading ? 'Drafting Campaign...' : 'Generate Campaign Assets'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#D7D1C4] p-5 space-y-4 shadow-xs">
            {!mktResult ? (
              <p className="text-xs text-[#747C6D]">
                Generate Instagram captions, drop announcements, and email newsletter copy tailored
                for @zevrn.in.
              </p>
            ) : (
              <>
                <div>
                  <p className="text-xs font-bold uppercase text-[#747C6D]">Headline</p>
                  <p className="font-display text-xl font-bold text-[#172820] mt-0.5">
                    {mktResult.headline}
                  </p>
                </div>
                <div className="p-3 bg-[#F8F6F0] border border-[#D7D1C4] space-y-1">
                  <div className="flex justify-between">
                    <span className="text-xs font-bold uppercase text-[#747C6D]">
                      Instagram Caption
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('ig', mktResult.instagramCaption)}
                      className="text-xs underline text-[#172820]"
                    >
                      {copiedField === 'ig' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-xs whitespace-pre-wrap text-[#252A26]">
                    {mktResult.instagramCaption}
                  </p>
                </div>
                <div className="p-3 bg-[#F8F6F0] border border-[#D7D1C4] space-y-1">
                  <span className="text-xs font-bold uppercase text-[#747C6D]">
                    Launch Announcement
                  </span>
                  <p className="text-xs text-[#252A26]">{mktResult.launchAnnouncement}</p>
                </div>
                <div className="p-3 bg-[#F8F6F0] border border-[#D7D1C4] space-y-1">
                  <span className="text-xs font-bold uppercase text-[#747C6D]">
                    Email Subject: {mktResult.emailSubject}
                  </span>
                  <p className="text-xs whitespace-pre-wrap text-[#252A26]">{mktResult.emailBody}</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {subTab === 'logs' && (
        <div className="bg-white border border-[#D7D1C4] p-5 space-y-3 shadow-xs">
          <h3 className="font-semibold text-sm text-[#172820]">ZEVRN AI Activity Log</h3>
          {logs.length === 0 ? (
            <p className="text-xs text-[#747C6D]">No AI requests logged yet in this session.</p>
          ) : (
            <div className="divide-y divide-[#D7D1C4]">
              {logs.map((entry) => (
                <div key={entry.id} className="py-3 text-xs space-y-1">
                  <div className="flex justify-between text-[#747C6D]">
                    <span className="uppercase font-semibold">{entry.action}</span>
                    <span>
                      {entry.actorEmail} · {new Date(entry.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="font-semibold text-[#172820]">{entry.prompt}</p>
                  <p className="text-[#747C6D] line-clamp-2">{entry.responsePreview}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
