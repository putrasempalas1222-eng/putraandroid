import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import Header from '../components/Header';
import Loading from '../components/Loading';
import { ApiKey } from '../types';

type PortalUser = {
  id: string;
  uid: string;
  email: string;
  displayName?: string;
  role?: string;
  betaAccess?: boolean;
  lastLoginAt?: any;
};

const fmt = (timestamp: any) => {
  if (!timestamp) return '-';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
};

const nextMonthlyReset = (from = new Date()) => {
  const jakarta = new Date(from.getTime() + 7 * 60 * 60 * 1000);
  return new Date(Date.UTC(jakarta.getUTCFullYear(), jakarta.getUTCMonth() + 1, 1) - 7 * 60 * 60 * 1000);
};

const AdminDashboard: React.FC<{ user: User }> = ({ user }) => {
  const [users, setUsers] = useState<PortalUser[]>([]);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [release, setRelease] = useState({ latestVersion: '0.4.55', minimumVersion: '0.4.55', forceUpdate: true, updateUrl: '', message: 'Pembaruan Putra Android telah tiba. Silakan update extension melalui VS Code.' });
  const [savingRelease,setSavingRelease]=useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [userSnap, keySnap, releaseSnap] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'apiKeys')),
        getDoc(doc(db,'config','extension'))
      ]);
      const nextUsers: PortalUser[] = [];
      userSnap.forEach(item => nextUsers.push({ id: item.id, ...item.data() } as PortalUser));
      const nextKeys: ApiKey[] = [];
      keySnap.forEach(item => nextKeys.push({ id: item.id, ...item.data() } as ApiKey));
      await Promise.all(nextKeys.filter(key=>!key.tokenResetAt).map(key=>updateDoc(doc(db,'apiKeys',key.id),{
        tokenLimit:key.tokenLimit||1000,tokenRemaining:key.tokenRemaining??1000,tokensUsed:key.tokensUsed||0,
        tokenResetAt:nextMonthlyReset(),tokenPeriod:'monthly',tokenUpdatedAt:serverTimestamp()
      })));
      nextKeys.forEach(key=>{if(!key.tokenResetAt){key.tokenResetAt=nextMonthlyReset();key.tokenPeriod='monthly';}});
      nextUsers.sort((a, b) => String(a.email || '').localeCompare(String(b.email || '')));
      setUsers(nextUsers);
      setKeys(nextKeys);
      if(releaseSnap.exists())setRelease(prev=>({...prev,...releaseSnap.data()}));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const stopUsers=onSnapshot(collection(db,'users'),snap=>{
      const nextUsers:PortalUser[]=[];
      snap.forEach(item=>nextUsers.push({id:item.id,...item.data()} as PortalUser));
      nextUsers.sort((a,b)=>String(a.email||'').localeCompare(String(b.email||'')));
      setUsers(nextUsers);
    },e=>{setError(e.message);setLoading(false);});
    const stopKeys=onSnapshot(collection(db,'apiKeys'),snap=>{
      const nextKeys:ApiKey[]=[];
      snap.forEach(item=>nextKeys.push({id:item.id,...item.data()} as ApiKey));
      void Promise.all(nextKeys.filter(key=>!key.tokenResetAt).map(key=>updateDoc(doc(db,'apiKeys',key.id),{
        tokenLimit:key.tokenLimit||1000,tokenRemaining:key.tokenRemaining??1000,tokensUsed:key.tokensUsed||0,
        tokenResetAt:nextMonthlyReset(),tokenPeriod:'monthly',tokenUpdatedAt:serverTimestamp()
      })));
      nextKeys.forEach(key=>{if(!key.tokenResetAt){key.tokenResetAt=nextMonthlyReset();key.tokenPeriod='monthly';}});
      setKeys(nextKeys);
      setLoading(false);
    },e=>{setError(e.message);setLoading(false);});
    const stopRelease=onSnapshot(doc(db,'config','extension'),snap=>{if(snap.exists())setRelease(prev=>({...prev,...snap.data()}));});
    return ()=>{stopUsers();stopKeys();stopRelease();};
  }, []);

  const saveRelease=async()=>{setSavingRelease(true);setError('');try{if(!/^\d+\.\d+\.\d+$/.test(release.latestVersion)||!/^\d+\.\d+\.\d+$/.test(release.minimumVersion))throw new Error('Versi wajib memakai format seperti 0.4.52.');await setDoc(doc(db,'config','extension'),{...release,updatedAt:serverTimestamp(),updatedBy:user.email},{merge:true});}catch(e){setError(e instanceof Error?e.message:'Gagal menyimpan versi extension.');}finally{setSavingRelease(false);}};

  const stats = useMemo(() => ({
    users: users.length,
    beta: users.filter(x => x.betaAccess).length,
    keys: keys.length,
    activeKeys: keys.filter(x => x.status === 'active').length,
    revokedKeys: keys.filter(x => x.status !== 'active').length
  }), [users, keys]);

  const toggleKey = async (key: ApiKey) => {
    const status = key.status === 'active' ? 'revoked' : 'active';
    await updateDoc(doc(db, 'apiKeys', key.id), { status, updatedAt: serverTimestamp() });
    setKeys(prev => prev.map(x => x.id === key.id ? { ...x, status } : x));
  };

  const deleteKey = async (key: ApiKey) => {
    if (!confirm(`Hapus API key milik ${key.email}?`)) return;
    await deleteDoc(doc(db, 'apiKeys', key.id));
    setKeys(prev => prev.filter(x => x.id !== key.id));
  };

  const resetTokens = async (key: ApiKey) => {
    await updateDoc(doc(db, 'apiKeys', key.id), {
      tokenLimit: 1000,
      tokenRemaining: 1000,
      tokensUsed: 0,
      tokenUpdatedAt: serverTimestamp(),
      tokenResetAt: nextMonthlyReset(),
      tokenLastResetAt: serverTimestamp(),
      tokenPeriod: 'monthly'
    });
    setKeys(prev => prev.map(x => x.id === key.id ? { ...x, tokenLimit: 1000, tokenRemaining: 1000, tokensUsed: 0, tokenResetAt: nextMonthlyReset(), tokenPeriod:'monthly' } : x));
  };

  const toggleBeta = async (target: PortalUser) => {
    const betaAccess = !target.betaAccess;
    await updateDoc(doc(db, 'users', target.id), { betaAccess, betaUpdatedAt: serverTimestamp() });
    setUsers(prev => prev.map(x => x.id === target.id ? { ...x, betaAccess } : x));
  };

  return (
    <div className="min-h-screen bg-[#0f1115]">
      <Header user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <section className="rounded-2xl border border-white/10 bg-[#171a21] p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-blue-400">Admin Monitoring</p>
              <h1 className="text-3xl font-extrabold text-white mt-1">Putra Android Console</h1>
              <p className="text-gray-400 mt-1">Kelola API key, user terdaftar, dan akses beta.</p>
            </div>
            <button onClick={load} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold">
              Refresh Data
            </button>
          </div>
        </section>

        {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-red-300 text-sm">{error}</div>}

        <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            ['User Terdaftar', stats.users],
            ['Beta User', stats.beta],
            ['Total Key', stats.keys],
            ['Key Aktif', stats.activeKeys],
            ['Key Nonaktif', stats.revokedKeys]
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-[#171a21] p-5">
              <p className="text-xs text-gray-400 uppercase font-bold">{label}</p>
              <p className="text-3xl font-extrabold text-white mt-2">{value}</p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-blue-500/20 bg-[#171a21] p-6 space-y-5">
          <div><p className="text-xs font-bold uppercase tracking-widest text-blue-400">Extension Release Control</p><h2 className="text-xl font-bold text-white mt-1">Pembaruan Wajib Real-time</h2><p className="text-sm text-gray-400 mt-1">Versi lama langsung terkunci tanpa meminta user login ulang.</p></div>
          <div className="grid md:grid-cols-2 gap-4">
            <label className="text-sm text-gray-300">Versi terbaru<input value={release.latestVersion} onChange={e=>setRelease({...release,latestVersion:e.target.value})} className="mt-2 w-full rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-white" placeholder="0.4.52" /></label>
            <label className="text-sm text-gray-300">Versi minimum wajib<input value={release.minimumVersion} onChange={e=>setRelease({...release,minimumVersion:e.target.value})} className="mt-2 w-full rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-white" placeholder="0.4.52" /></label>
            <label className="text-sm text-gray-300">URL update / VSIX<input value={release.updateUrl} onChange={e=>setRelease({...release,updateUrl:e.target.value})} className="mt-2 w-full rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-white" placeholder="https://..." /></label>
            <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 mt-7"><input type="checkbox" checked={release.forceUpdate} onChange={e=>setRelease({...release,forceUpdate:e.target.checked})} /><span className="text-white font-semibold">Paksa semua versi lama update</span></label>
            <label className="md:col-span-2 text-sm text-gray-300">Pesan pembaruan<textarea value={release.message} onChange={e=>setRelease({...release,message:e.target.value})} className="mt-2 w-full min-h-24 rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-white" /></label>
          </div>
          <button onClick={saveRelease} disabled={savingRelease} className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold">{savingRelease?'Menyimpan...':'Terapkan Pembaruan Wajib'}</button>
        </section>

        {loading ? (
          <div className="py-20"><Loading label="Memuat data admin..." /></div>
        ) : (
          <>
            <section className="rounded-2xl border border-white/10 bg-[#171a21] overflow-hidden">
              <div className="p-5 border-b border-white/10">
                <h2 className="text-xl font-bold text-white">User Terdaftar & Beta Access</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-gray-400 bg-white/5">
                    <tr>
                      <th className="p-4">User</th>
                      <th className="p-4">Role</th>
                      <th className="p-4">Beta</th>
                      <th className="p-4">Login Terakhir</th>
                      <th className="p-4">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(item => (
                      <tr key={item.id} className="border-t border-white/5">
                        <td className="p-4">
                          <b className="text-white">{item.displayName || 'Developer'}</b>
                          <small className="block text-gray-400">{item.email}</small>
                        </td>
                        <td className="p-4 text-gray-300">{item.role || 'user'}</td>
                        <td className="p-4">
                          <span className={item.betaAccess ? 'text-emerald-400' : 'text-gray-500'}>
                            {item.betaAccess ? 'Aktif' : 'Tidak'}
                          </span>
                        </td>
                        <td className="p-4 text-gray-400">{fmt(item.lastLoginAt)}</td>
                        <td className="p-4">
                          <button onClick={() => toggleBeta(item)} className="px-3 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                            {item.betaAccess ? 'Matikan Beta' : 'Aktifkan Beta'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-white/10 bg-[#171a21] overflow-hidden">
              <div className="p-5 border-b border-white/10">
                <h2 className="text-xl font-bold text-white">Monitoring API Key</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-gray-400 bg-white/5">
                    <tr>
                      <th className="p-4">Email</th>
                      <th className="p-4">Key</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Device</th>
                      <th className="p-4">Token AI</th>
                      <th className="p-4">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map(key => (
                      <tr key={key.id} className="border-t border-white/5">
                        <td className="p-4 text-gray-300">{key.email}</td>
                        <td className="p-4 font-mono text-xs text-gray-400">{key.key.slice(0, 14)}...{key.key.slice(-6)}</td>
                        <td className="p-4">
                          <span className={key.status === 'active' ? 'text-emerald-400' : 'text-red-400'}>
                            {key.status === 'active' ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="p-4 text-gray-400 font-mono text-xs">{(key as any).activeDeviceId ? String((key as any).activeDeviceId).slice(0, 18) + '...' : '-'}</td>
                        <td className="p-4">
                          <div className="text-xs text-gray-300 font-semibold">{key.tokenRemaining ?? 1000} / {key.tokenLimit || 1000}</div>
                          <div className="mt-1 h-1.5 w-24 rounded-full bg-white/10 overflow-hidden">
                            <div className="h-full bg-cyan-400" style={{ width: `${Math.max(0, Math.min(100, Math.round(((key.tokenRemaining ?? 1000) / (key.tokenLimit || 1000)) * 100)))}%` }} />
                          </div>
                          <div className="mt-1 text-[10px] text-gray-500">Reset {fmt(key.tokenResetAt)} WIB</div>
                        </td>
                        <td className="p-4 flex gap-2">
                          <button onClick={() => toggleKey(key)} className="px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            {key.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button onClick={() => deleteKey(key)} className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-300 border border-red-500/20">
                            Hapus
                          </button>
                          <button onClick={() => resetTokens(key)} className="px-3 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                            Reset Token
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
