'use client';

import { usePathname } from 'next/navigation';
import { AuthProvider } from '@/context/AuthContext';
import { ReactQueryProvider } from '@/lib/queryClient';
import { Toaster } from 'react-hot-toast';
import Navbar from '@/components/Navbar';
import AvisoDemo from '@/components/AvisoDemo';

export default function Providers({ children }) {
  const pathname = usePathname();
  const showNavbar = pathname !== '/login';

  return (
    <ReactQueryProvider>
      <AuthProvider>
        {showNavbar && <Navbar />}
        {showNavbar && <AvisoDemo />}
        {children}
        <Toaster
          position="top-right"
          containerStyle={{ top: 72 }} // debajo del menú, para no tapar sus botones
          toastOptions={{
            style: {
              background: '#1f2937',
              color: '#f9fafb',
              border: '1px solid #374151'
            }
          }}
        />
      </AuthProvider>
    </ReactQueryProvider>
  );
}