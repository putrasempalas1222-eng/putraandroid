import React, { useEffect, useState } from 'react';

type ChatMessage = { role: 'user' | 'assistant'; text: string; provider?: string };

const starter: ChatMessage = {
  role: 'assistant',
  text: 'Saya siap membantu layout XML Android. Minta saya membuat screen, memperbaiki constraint, atau menjelaskan error preview.',
};

const LayoutXmlChat: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([starter]);
  const [prompt, setPrompt] = useState('');
  const [xml, setXml] = useState('');
  const [mode, setMode] = useState('layout');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('offline')))
      .then((data) => setBackendOnline(Boolean(data.ok && data.chat)))
      .catch(() => setBackendOnline(false));
  }, []);

  const send = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const value = prompt.trim();
    if (!value || sending) return;
    setError('');
    setPrompt('');
    setMessages((current) => [...current, { role: 'user', text: value }]);
    setSending(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: value, xml, mode }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || `Backend error HTTP ${response.status}`);
      setMessages((current) => [...current, { role: 'assistant', text: data.text, provider: data.provider }]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Chat backend tidak tersedia.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="bg-[#171a21] rounded-2xl border border-blue-500/20 overflow-hidden shadow-2xl shadow-blue-950/10">
      <div className="px-5 py-4 border-b border-white/[.07] bg-gradient-to-r from-blue-500/10 to-transparent flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400 shadow-[0_0_12px_#60a5fa]" />
            <h2 className="text-base font-bold text-white">Putra AI · Layout XML Copilot</h2>
          </div>
          <p className="text-xs text-gray-400 mt-1">Buat, review, dan perbaiki layout langsung untuk extension VS Code.</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider font-bold text-gray-400">
          <span className={`px-2 py-1 rounded-md border ${backendOnline === false ? 'bg-red-400/10 text-red-300 border-red-400/20' : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20'}`}>{backendOnline === false ? 'Backend offline' : 'API connected'}</span>
          <span className="hidden sm:inline text-gray-500 normal-case tracking-normal font-mono">localhost:5173 · /api/chat</span>
          <select value={mode} onChange={(event) => setMode(event.target.value)} className="bg-[#0f1115] border border-white/10 rounded-md px-2 py-1 text-gray-300 normal-case tracking-normal">
            <option value="layout">Build layout</option>
            <option value="debug">Debug XML</option>
            <option value="review">Review UI</option>
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1.25fr_.75fr]">
        <div className="p-5 min-h-[360px] flex flex-col gap-3">
          <div className="flex-1 max-h-[390px] overflow-y-auto space-y-3 pr-1">
            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${message.role === 'user' ? 'bg-blue-600 text-white rounded-br-md' : 'bg-[#0f1115] border border-white/[.07] text-gray-300 rounded-bl-md'}`}>
                  {message.text}
                  {message.provider && <span className="block mt-2 text-[10px] uppercase tracking-wider text-gray-500">via {message.provider}</span>}
                </div>
              </div>
            ))}
            {sending && <div className="text-xs text-blue-300 animate-pulse">Putra AI sedang menganalisis layout…</div>}
          </div>
          {error && <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</div>}
          <form onSubmit={send} className="flex gap-2">
            <input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Contoh: buat login screen Material 3 dengan ConstraintLayout" className="flex-1 min-w-0 bg-[#0f1115] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500" />
            <button disabled={sending || !prompt.trim()} className="px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold text-sm">Kirim</button>
          </form>
        </div>
        <div className="p-5 border-t lg:border-t-0 lg:border-l border-white/[.07] bg-[#13161c]">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-400">XML aktif <span className="text-gray-600 normal-case tracking-normal">(opsional)</span></label>
            <button type="button" onClick={() => setXml('')} className="text-[11px] text-gray-500 hover:text-gray-300">Bersihkan</button>
          </div>
          <textarea value={xml} onChange={(event) => setXml(event.target.value)} placeholder={'<ConstraintLayout\n    ...\n>'} className="w-full h-64 resize-none bg-[#0f1115] border border-white/10 rounded-xl p-3 text-xs font-mono text-cyan-100 placeholder-gray-600 focus:outline-none focus:border-blue-500" />
          <p className="text-[11px] text-gray-500 mt-2 leading-relaxed">Tempel XML dari `res/layout` agar AI dapat memberi patch yang lebih presisi.</p>
        </div>
      </div>
    </section>
  );
};

export default LayoutXmlChat;
