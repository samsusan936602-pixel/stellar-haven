import type { Metadata } from 'next';
import AuthClient from '../login/AuthClient';

export const metadata: Metadata = {
  title: 'Register — KAVIRO TRADING LLC',
  description: 'Create your KAVIRO TRADING LLC account.',
};

export default function RegisterPage() {
  return <AuthClient mode="register" />;
}
