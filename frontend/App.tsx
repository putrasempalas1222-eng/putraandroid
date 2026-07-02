import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import Loading from './components/Loading';

const ADMIN_EMAIL = 'mputraramadhaniid@gmail.com';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        await setDoc(doc(db, 'users', currentUser.uid), {
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName || 'Developer',
          photoURL: currentUser.photoURL || null,
          role: currentUser.email === ADMIN_EMAIL ? 'admin' : 'user',
          lastLoginAt: serverTimestamp(),
          createdFromPortal: true
        }, { merge: true }).catch(console.error);
      }
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1115] flex items-center justify-center">
        <Loading size="lg" label="Memuat Portal Putra Android..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1115] text-gray-100 selection:bg-blue-500/30">
      {user ? (
        user.email === ADMIN_EMAIL ? <AdminDashboard user={user} /> : <Dashboard user={user} />
      ) : (
        <Login />
      )}
    </div>
  );
};

export default App;
