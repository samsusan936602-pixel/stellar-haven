import type { Metadata } from 'next';
import AboutClient from './AboutClient';

export const metadata: Metadata = {
  title: 'About Us — KAVIRO TRADING LLC',
  description: 'Premium astronomy accessories for stargazers, collectors, and curious minds.',
};

export default function AboutPage() {
  return <AboutClient />;
}
