import React, { useState } from 'react';
import { ApiKey } from '../types';

interface ApiKeyCardProps {
  apiKey: ApiKey;
  onRevoke: (id: string) => void;
  onToggleStatus: (id: string, currentStatus: 'active' | 'revoked') => void;
  onCopy?: (id: string) => void;
  isNew?: boolean;
}

const ApiKeyCard: React.FC<ApiKeyCardProps> = ({ apiKey, onRevoke, onToggleStatus, onCopy, isNew = false }) => {
  const [copied, setCopied] = useState(false);
  const [showFullKey, setShowFullKey] = useState(isNew);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(apiKey.key);
      onCopy?.(apiKey.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Gagal menyalin teks: ', err);
    }
  };

  const formatKey = (keyStr: string) => {
    if (showFullKey) return keyStr;
    return `${keyStr.substring(0, 12)}........................${keyStr.substring(keyStr.length - 6)}`;
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '-';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const tokenLimit = apiKey.tokenLimit || 1000;
  const tokenRemaining = apiKey.tokenRemaining ?? tokenLimit;
  const tokensUsed = apiKey.tokensUsed ?? Math.max(0, tokenLimit - tokenRemaining);
  const tokenPercent = tokenLimit > 0 ? Math.max(0, Math.min(100, Math.round((tokenRemaining / tokenLimit) * 100))) : 0;
  const tokenResetAt = apiKey.tokenResetAt;

  return (
    <div className={`p-5 rounded-xl bg-[#171a21] border transition-all duration-300 ${
      isNew 
        ? 'border-blue-500/40 shadow-lg shadow-blue-500/5 ring-1 ring-blue-500/20' 
        : 'border-[rgba(255,255,255,0.08)] hover:border-white/10'
    }`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Key Info */}
        <div className="space-y-2 flex-1">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
              {apiKey.appName}
            </span>
            {apiKey.note && (
              <span className="text-xs text-gray-400 font-medium">
                — {apiKey.note}
              </span>
            )}
            {isNew && (
              <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 animate-pulse">
                Baru Dibuat
              </span>
            )}
          </div>

          {/* Key Display */}
          <div className="flex items-center space-x-2 bg-[#0f1115] p-3 rounded-lg border border-[rgba(255,255,255,0.06)]">
            <code className="font-mono text-sm text-gray-200 select-all break-all flex-1">
              {formatKey(apiKey.key)}
            </code>
            <div className="flex items-center space-x-1 shrink-0">
              <button
                onClick={() => setShowFullKey(!showFullKey)}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-white/5 rounded transition-colors"
                title={showFullKey ? "Sembunyikan Key" : "Tampilkan Key"}
              >
                {showFullKey ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.5 3.5M17 17l3.5 3.5M21 12a9.963 9.963 0 01-4.577 8.344" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
              <button
                onClick={handleCopy}
                className={`p-1.5 rounded transition-all ${
                  copied 
                    ? 'bg-emerald-500/20 text-emerald-400' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
                title="Salin ke Clipboard"
              >
                {copied ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Token Usage */}
          <div className="p-3 rounded-lg bg-[#0f1115] border border-[rgba(255,255,255,0.06)]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-gray-300">Putra Android AI Tokens</span>
              <span className={`font-bold ${tokenRemaining > 0 ? 'text-cyan-300' : 'text-red-400'}`}>
                {tokenRemaining} / {tokenLimit}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/5 overflow-hidden">
              <div
                className={`h-full rounded-full ${tokenRemaining > 0 ? 'bg-cyan-400' : 'bg-red-400'}`}
                style={{ width: `${tokenPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-gray-500 mt-2">
              <span>Terpakai: {tokensUsed}</span>
              <span>Sisa: {tokenPercent}%</span>
            </div>
            <div className="text-[11px] text-gray-400 mt-2 pt-2 border-t border-white/5">
              Reset bulanan: <span className="text-gray-300">{tokenResetAt ? formatDate(tokenResetAt) : 'Tanggal 1, 00.00 WIB'}</span>
            </div>
          </div>

          {/* Metadata */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 text-xs text-gray-400">
            <div>
              <span className="block text-gray-500">Dibuat Pada</span>
              <span className="font-medium text-gray-300">{formatDate(apiKey.createdAt)}</span>
            </div>
            <div>
              <span className="block text-gray-500">Terakhir Digunakan</span>
              <span className="font-medium text-gray-300">
                {apiKey.lastUsedAt ? formatDate(apiKey.lastUsedAt) : 'Belum Pernah'}
              </span>
            </div>
            <div>
              <span className="block text-gray-500">Status</span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mt-0.5 ${
                apiKey.status === 'active'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${apiKey.status === 'active' ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
                {apiKey.status === 'active' ? 'Aktif' : 'Dinonaktifkan'}
              </span>
            </div>
            <div>
              <span className="block text-gray-500">Token AI</span>
              <span className="font-medium text-gray-300">{tokenRemaining} tersisa</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-2 md:self-center shrink-0">
          <button
            onClick={() => onToggleStatus(apiKey.id, apiKey.status)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 ${
              apiKey.status === 'active'
                ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/20'
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20'
            }`}
          >
            {apiKey.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
          </button>
          <button
            onClick={() => onRevoke(apiKey.id)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all duration-200"
          >
            Revoke
          </button>
        </div>
      </div>
    </div>
  );
};

export default ApiKeyCard;
