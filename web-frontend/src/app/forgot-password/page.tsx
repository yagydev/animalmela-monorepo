'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Password-based auth is replaced by OTP login — redirect to /login
export default function ForgotPasswordPage() {
  const router = useRouter();
  useEffect(() => { router.replace('/login'); }, [router]);
  return null;
}
