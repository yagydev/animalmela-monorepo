'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from '@/lib/useTranslation';
import { useAuth } from '@/components/providers/AuthProvider';

export default function ChatBot() {
  const {t}=useTranslation();
  const path=usePathname();
  const {user}=useAuth();
  // Kisaan AI is admin-only until release.
  if(user?.authRole!=='ADMIN')return null;
  if(path?.startsWith('/kisaan-ai')||path?.startsWith('/admin'))return null;
  return <Link href="/kisaan-ai" className="fixed bottom-6 right-6 z-40 hidden rounded-full bg-green-800 px-5 py-3 font-semibold text-white shadow-lg lg:block">
    {t('tabs.ai')} →
  </Link>;
}
