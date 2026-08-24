import type { Metadata } from 'next';
import AuthClient from './AuthClient';

export const metadata: Metadata = {
  title: 'Login — Stellar Haven',
  description: 'Sign in to your account.',
};

export default function LoginPage() {
  return <AuthClient mode="login" />;
}
