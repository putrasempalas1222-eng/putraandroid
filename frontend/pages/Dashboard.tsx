import React, { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  onSnapshot,
  setDoc,
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  increment
} from 'firebase/firestore';
import { db } from '../firebase';
import { ApiKey, ValidationResult } from '../types';
import Header from '../components/Header';
import ApiKeyCard from '../components/ApiKeyCard';
import Loading from '../components/Loading';

interface DashboardProps {
  user: User;
}

const withTimeout = async <T,>(promise: Promise<T>, ms = 12000): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Menyimpan ke database terlalu lama. Cek koneksi internet, Firebase Auth, dan Firestore Rules.')), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer!);
  }
};

const createRawApiKey = () => {
  const array = new Uint8Array(24);
  window.crypto.getRandomValues(array);
  const randomHex = Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  return `pa_live_${randomHex}`;
};

const nextMonthlyReset = (from = new Date()) => {
  const jakarta = new Date(from.getTime() + 7 * 60 * 60 * 1000);
  return new Date(Date.UTC(jakarta.getUTCFullYear(), jakarta.getUTCMonth() + 1, 1) - 7 * 60 * 60 * 1000);
};

const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);
  const [generationStatus, setGenerationStatus] = useState<string>('');
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<ApiKey | null>(null);
  const [apiKeyError, setApiKeyError] = useState<string>('');
  const autoGenerateAttempted = useRef<boolean>(false);
  
  // Simulator State
  const [testKey, setTestKey] = useState<string>('');
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [validating, setValidating] = useState<boolean>(false);

  const generateAndSaveKey = async () => {
    setGenerating(true);
    setGenerationStatus('Menyimpan API key ke database...');
    setApiKeyError('');

    try {
      const keyRef = doc(collection(db, 'apiKeys'));
      const newKeyData = {
        key: createRawApiKey(),
        uid: user.uid,
        email: user.email || 'unknown@email.com',
        status: 'active' as const,
        createdAt: new Date(),
        lastUsedAt: null,
        lastCopiedAt: null,
        copyCount: 0,
        appName: 'Putra Android',
        note: 'Kunci Baru',
        savedToDatabase: true,
        source: 'dashboard',
        tokenLimit: 1000,
        tokenRemaining: 1000,
        tokensUsed: 0,
        tokenUpdatedAt: new Date(),
        tokenResetAt: nextMonthlyReset(),
        tokenPeriod: 'monthly' as const
      };
      await withTimeout(setDoc(keyRef, {
        ...newKeyData,
        createdAt: serverTimestamp(),
        tokenUpdatedAt: serverTimestamp()
      }), 12000);
      const createdKey: ApiKey = { id: keyRef.id, ...newKeyData };
      setApiKeys([createdKey]);
      setNewlyCreatedKey(createdKey);
      return createdKey;
    } catch (error) {
      console.error("Gagal membuat API key:", error);
      const message = error instanceof Error ? error.message : 'Gagal membuat API key.';
      setApiKeyError(`${message} Pastikan Firebase Functions sudah dideploy.`);
      throw error;
    } finally {
      setGenerating(false);
      setGenerationStatus('');
    }
  };

  // Generate Secure API Key automatically
  const autoGenerateKey = async (existingKeysCount: number) => {
    if (existingKeysCount >= 1 || autoGenerateAttempted.current) return;
    autoGenerateAttempted.current = true;
    await generateAndSaveKey().catch(() => undefined);
  };

  // Fetch API Keys
  const fetchApiKeys = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'apiKeys'), where('uid', '==', user.uid));
      const querySnapshot = await getDocs(q);
      const keys: ApiKey[] = [];
      querySnapshot.forEach((doc) => {
        keys.push({ id: doc.id, ...doc.data() } as ApiKey);
      });
      await Promise.all(keys.filter(key => !key.tokenResetAt).map(key => updateDoc(doc(db,'apiKeys',key.id),{
        tokenLimit:key.tokenLimit||1000,
        tokenRemaining:key.tokenRemaining??1000,
        tokensUsed:key.tokensUsed||0,
        tokenResetAt:nextMonthlyReset(),
        tokenPeriod:'monthly',
        tokenUpdatedAt:serverTimestamp()
      })));
      keys.forEach(key=>{if(!key.tokenResetAt){key.tokenResetAt=nextMonthlyReset();key.tokenPeriod='monthly';}});
      keys.sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return tb - ta;
      });
      setApiKeys(keys);
      
      // If user has no keys, trigger automatic generation instantly
      if (keys.length === 0) {
        await autoGenerateKey(0);
      }
    } catch (error) {
      console.error("Gagal mengambil API keys:", error);
      setApiKeyError(error instanceof Error ? error.message : 'Gagal mengambil API key.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, 'apiKeys'), where('uid', '==', user.uid));
    const stop = onSnapshot(q, async (querySnapshot) => {
      const keys: ApiKey[] = [];
      querySnapshot.forEach((doc) => {
        keys.push({ id: doc.id, ...doc.data() } as ApiKey);
      });
      await Promise.all(keys.filter(key => !key.tokenResetAt).map(key => updateDoc(doc(db,'apiKeys',key.id),{
        tokenLimit:key.tokenLimit||1000,
        tokenRemaining:key.tokenRemaining??1000,
        tokensUsed:key.tokensUsed||0,
        tokenResetAt:nextMonthlyReset(),
        tokenPeriod:'monthly',
        tokenUpdatedAt:serverTimestamp()
      })));
      keys.forEach(key=>{if(!key.tokenResetAt){key.tokenResetAt=nextMonthlyReset();key.tokenPeriod='monthly';}});
      keys.sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return tb - ta;
      });
      setApiKeys(keys);
      setLoading(false);
      if (keys.length === 0) await autoGenerateKey(0);
    }, (error) => {
      console.error("Gagal realtime API keys:", error);
      setApiKeyError(error instanceof Error ? error.message : 'Gagal mengambil API key realtime.');
      setLoading(false);
    });
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid]);

  // Manual Generate Secure API Key (Fallback if they revoked the previous one)
  const handleManualGenerateKey = async () => {
    if (apiKeys.length >= 1) {
      alert("Batas maksimum tercapai! Anda hanya diperbolehkan memiliki 1 API Key aktif per akun.");
      return;
    }

    setGenerating(true);
    setGenerationStatus('Membuat dan menyimpan key ke database...');
    setNewlyCreatedKey(null);
    setApiKeyError('');

    try {
      await generateAndSaveKey();
    } catch (error) {
      alert("Gagal membuat API key. Detail error sudah muncul di dashboard.");
    } finally {
      setGenerating(false);
      setGenerationStatus('');
    }
  };

  // Toggle Status (Active / Revoked)
  const handleCopyKey = async (id: string) => {
    try {
      await updateDoc(doc(db, 'apiKeys', id), {
        lastCopiedAt: serverTimestamp(),
        copyCount: increment(1)
      });
    } catch (error) {
      console.error("Gagal mencatat pengambilan API key:", error);
    }
  };

  // Toggle Status (Active / Revoked)
  const handleToggleStatus = async (id: string, currentStatus: 'active' | 'revoked') => {
    const newStatus = currentStatus === 'active' ? 'revoked' : 'active';
    try {
      const keyRef = doc(db, 'apiKeys', id);
      await updateDoc(keyRef, { status: newStatus });
      
      setApiKeys(prev => prev.map(k => k.id === id ? { ...k, status: newStatus } : k));
      if (newlyCreatedKey?.id === id) {
        setNewlyCreatedKey(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (error) {
      console.error("Gagal mengubah status:", error);
    }
  };

  // Revoke / Delete API Key
  const handleRevoke = async (id: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus API key ini secara permanen? Tindakan ini tidak dapat dibatalkan.")) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'apiKeys', id));
      setApiKeys([]);
      if (newlyCreatedKey?.id === id) {
        setNewlyCreatedKey(null);
      }
      autoGenerateAttempted.current = false; // Reset flag to allow generating a new one if desired
    } catch (error) {
      console.error("Gagal menghapus API key:", error);
    }
  };

  // Simulate POST /validate-api-key
  const handleSimulateValidation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testKey.trim()) return;

    setValidating(true);
    setValidationResult(null);

    try {
      const q = query(
        collection(db, 'apiKeys'),
        where('key', '==', testKey.trim())
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setValidationResult({
          valid: false,
          message: "API key tidak valid atau tidak ditemukan"
        });
        return;
      }

      let matchedKeyDoc = querySnapshot.docs[0];
      let keyData = matchedKeyDoc.data() as ApiKey;

      if (keyData.status !== 'active') {
        setValidationResult({
          valid: false,
          message: "API key tidak valid atau sudah dinonaktifkan"
        });
        return;
      }

      const keyRef = doc(db, 'apiKeys', matchedKeyDoc.id);
      const now = new Date();
      await updateDoc(keyRef, {
        lastUsedAt: serverTimestamp(),
        tokenLimit: keyData.tokenLimit || 1000,
        tokenRemaining: keyData.tokenRemaining ?? 1000,
        tokensUsed: keyData.tokensUsed || 0,
        tokenResetAt:keyData.tokenResetAt||nextMonthlyReset(),
        tokenPeriod:'monthly'
      });

      setValidationResult({
        valid: true,
        uid: keyData.uid,
        email: keyData.email,
        status: keyData.status,
        timestamp: now.toISOString(),
        tokenLimit: keyData.tokenLimit || 1000,
        tokenRemaining: keyData.tokenRemaining ?? 1000,
        tokensUsed: keyData.tokensUsed || 0
        ,tokenResetAt:new Date(keyData.tokenResetAt?.toDate?keyData.tokenResetAt.toDate():keyData.tokenResetAt||nextMonthlyReset()).toISOString()
      });

      // Refresh list to show updated lastUsedAt
      const updatedSnapshot = await getDocs(query(collection(db, 'apiKeys'), where('uid', '==', user.uid)));
      const keys: ApiKey[] = [];
      updatedSnapshot.forEach((doc) => {
        keys.push({ id: doc.id, ...doc.data() } as ApiKey);
      });
      keys.sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return tb - ta;
      });
      setApiKeys(keys);

    } catch (error) {
      console.error("Error validating key:", error);
      setValidationResult({
        valid: false,
        message: "Terjadi kesalahan sistem saat validasi"
      });
    } finally {
      setValidating(false);
    }
  };

  const hasReachedLimit = apiKeys.length >= 1;

  return (
    <div className="min-h-screen bg-[#0f1115] flex flex-col">
      <Header user={user} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Banner */}
        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-blue-600/20 via-cyan-500/5 to-transparent border border-blue-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Halo, {user.displayName || 'Developer'}! 👋
            </h1>
            <p className="text-gray-400 mt-1 text-sm sm:text-base">
              API Key Anda telah <span className="text-emerald-400 font-semibold">dibuat secara otomatis</span> untuk mengaktifkan extension VS Code <span className="text-blue-400 font-semibold">Putra Android</span>.
            </p>
          </div>
          <div className="flex items-center space-x-2 bg-[#171a21] px-4 py-2 rounded-xl border border-white/5 self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">Akun Aktif</span>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Status & Simulator */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-[#171a21] p-6 rounded-2xl border border-[rgba(255,255,255,0.08)]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                  <span>Status API Key</span>
                </h2>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase tracking-wider ${
                  hasReachedLimit 
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                }`}>
                  {apiKeys.length} / 1 Aktif
                </span>
              </div>

              {hasReachedLimit ? (
                <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/10 text-gray-300 text-xs space-y-2">
                  <div className="flex items-center space-x-1.5 font-bold text-emerald-400">
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Kunci Siap Digunakan</span>
                  </div>
                  <p className="leading-relaxed">
                    Sistem telah mengamankan 1 API Key unik untuk akun Anda. Anda tidak perlu melakukan generate manual.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {apiKeyError && (
                    <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs leading-relaxed">
                      <b className="block text-red-200 mb-1">Generate API key gagal</b>
                      {apiKeyError}
                    </div>
                  )}
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs space-y-1">
                    <p className="font-bold">Belum Ada Kunci Aktif</p>
                    <p className="text-gray-300">Anda telah menghapus kunci sebelumnya. Silakan buat kunci baru di bawah ini.</p>
                  </div>
                  <button
                    onClick={handleManualGenerateKey}
                    disabled={generating}
                    className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 focus:outline-none transition-all"
                  >
                    {generating ? (
                      <span className="inline-flex items-center gap-3">
                        <Loading size="sm" />
                        <span>{generationStatus || 'Menyimpan...'}</span>
                      </span>
                    ) : 'Buat Kunci Baru'}
                  </button>
                </div>
              )}
            </div>

            {/* VS Code Extension Simulator */}
            <div className="bg-[#171a21] p-6 rounded-2xl border border-[rgba(255,255,255,0.08)]">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                  <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                  </svg>
                  <span>Extension Simulator</span>
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-cyan-500/10 text-cyan-400 rounded border border-cyan-500/20 uppercase">
                  POST Tester
                </span>
              </div>
              <p className="text-xs text-gray-400 mb-4">
                Simulasikan request dari VS Code Extension ke endpoint <code className="text-blue-400">/validate-api-key</code>.
              </p>

              <form onSubmit={handleSimulateValidation} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                    Masukkan API Key
                  </label>
                  <input
                    type="text"
                    value={testKey}
                    onChange={(e) => setTestKey(e.target.value)}
                    placeholder="pa_live_..."
                    className="w-full px-4 py-3 rounded-xl bg-[#0f1115] border border-[rgba(255,255,255,0.08)] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all text-sm font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={validating || !testKey.trim()}
                  className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-xl shadow-sm text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 focus:outline-none transition-all disabled:opacity-50"
                >
                  {validating ? 'Memvalidasi...' : 'Kirim POST Request'}
                </button>
              </form>

              {/* Validation Result Output */}
              {validationResult && (
                <div className="mt-4 space-y-2">
                  <span className="block text-xs font-bold uppercase tracking-wider text-gray-400">
                    Response JSON:
                  </span>
                  <pre className="p-3 rounded-lg bg-[#0f1115] border border-[rgba(255,255,255,0.06)] text-xs font-mono overflow-x-auto text-gray-300">
                    {JSON.stringify(validationResult, null, 2)}
                  </pre>
                  <div className={`text-xs font-semibold flex items-center space-x-1.5 ${validationResult.valid ? 'text-emerald-400' : 'text-red-400'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${validationResult.valid ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
                    <span>{validationResult.valid ? 'Extension Aktif!' : 'Akses Ditolak'}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: API Keys List */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Newly Created Key Alert */}
            {newlyCreatedKey && (
              <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-3">
                <div className="flex items-center space-x-2 text-emerald-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="font-bold text-sm">API Key Berhasil Dibuat Otomatis!</span>
                </div>
                <p className="text-xs text-gray-300">
                  Salin API key ini sekarang untuk dipasang di VS Code Extension Anda.
                </p>
                <ApiKeyCard 
                  apiKey={newlyCreatedKey} 
                  onRevoke={handleRevoke} 
                  onToggleStatus={handleToggleStatus}
                  onCopy={handleCopyKey}
                  isNew={true}
                />
              </div>
            )}

            {apiKeyError && !newlyCreatedKey && hasReachedLimit === false && (
              <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs leading-relaxed">
                <b className="block text-red-200 mb-1">API key belum berhasil dibuat</b>
                {apiKeyError}
              </div>
            )}

            {/* Keys List Container */}
            <div className="bg-[#171a21] p-6 rounded-2xl border border-[rgba(255,255,255,0.08)] space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">Kredensial API Key Anda</h2>
                  <p className="text-xs text-gray-400 mt-0.5">Gunakan kunci ini untuk mengaktifkan fitur premium extension.</p>
                </div>
              </div>

              {loading ? (
                <div className="py-12">
                  <Loading size="md" label="Memuat API key..." />
                </div>
              ) : apiKeys.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-[rgba(255,255,255,0.08)] rounded-xl">
                  <svg className="w-12 h-12 text-gray-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                  <p className="text-sm text-gray-400 font-medium">Belum ada API key</p>
                  <p className="text-xs text-gray-500 mt-1">Gunakan tombol di panel kiri untuk membuat kunci baru.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {apiKeys.map((key) => (
                    <ApiKeyCard 
                      key={key.id} 
                      apiKey={key} 
                      onRevoke={handleRevoke} 
                      onToggleStatus={handleToggleStatus}
                      onCopy={handleCopyKey}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[rgba(255,255,255,0.08)] py-6 bg-[#171a21]/40 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <div>
            © 2026 M Putra Ramadhani. All rights reserved.
          </div>
          <div className="flex space-x-4">
            <span className="hover:text-gray-400 transition-colors cursor-pointer">Dokumentasi</span>
            <span className="hover:text-gray-400 transition-colors cursor-pointer">Kebijakan Privasi</span>
            <span className="hover:text-gray-400 transition-colors cursor-pointer">Syarat & Ketentuan</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Dashboard;
