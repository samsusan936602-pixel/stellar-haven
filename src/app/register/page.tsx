import type { Metadata } from 'next';
import AuthClient from '../login/AuthClient';

export const metadata: Metadata = {
  title: 'Register — Stellar Haven',
  description: 'Create your Stellar Haven account.',
};

export default function RegisterPage() {
  return <AuthClient mode="register" />;
}
