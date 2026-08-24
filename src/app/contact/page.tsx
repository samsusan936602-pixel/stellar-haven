'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Phone, MapPin, Send } from 'lucide-react';
import { COMPANY } from '@/lib/constants';
import { useToast } from '@/context/ToastContext';

export default function ContactPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setTimeout(() => {
      showToast('Message sent! We\'ll be in touch soon.');
      setForm({ name: '', email: '', subject: '', message: '' });
      setSending(false);
    }, 1500);
  };

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">Get In Touch</p>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-starlight mb-4">Contact Us</h1>
          <p className="text-silver/60 max-w-2xl mx-auto">
            Questions about products, orders, or stargazing? We&apos;re here to help.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Contact Info */}
          <div className="space-y-4">
            <div className="glass-card rounded-lg p-6">
              <Mail size={24} className="text-gold mb-3" />
              <h3 className="text-starlight font-medium mb-1">Email</h3>
              <p className="text-silver/60 text-sm">{COMPANY.email}</p>
            </div>
            <div className="glass-card rounded-lg p-6">
              <Phone size={24} className="text-gold mb-3" />
              <h3 className="text-starlight font-medium mb-1">Phone</h3>
              <p className="text-silver/60 text-sm">{COMPANY.phone}</p>
            </div>
            <div className="glass-card rounded-lg p-6">
              <MapPin size={24} className="text-gold mb-3" />
              <h3 className="text-starlight font-medium mb-1">Address</h3>
              <p className="text-silver/60 text-sm">
                {COMPANY.address}<br />
                {COMPANY.city}, {COMPANY.state} {COMPANY.zip}<br />
                {COMPANY.country}
              </p>
            </div>
          </div>

          {/* Form */}
          <div className="lg:col-span-2">
            <motion.form
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              onSubmit={handleSubmit}
              className="glass-card rounded-lg p-8 space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <input
                  className="input-field"
                  placeholder="Your Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
                <input
                  className="input-field"
                  type="email"
                  placeholder="Your Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
              <input
                className="input-field"
                placeholder="Subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                required
              />
              <textarea
                className="input-field min-h-[150px] resize-none"
                placeholder="Your Message"
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                required
              />
              <button type="submit" disabled={sending} className="btn-gold w-full flex items-center justify-center gap-2">
                <Send size={18} /> {sending ? 'Sending...' : 'Send Message'}
              </button>
            </motion.form>
          </div>
        </div>
      </div>
    </div>
  );
}
