import React, { useState } from 'react';
import { ChevronDown, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { buildWhatsAppSupportUrl, formatINR } from '../lib/i18n';

export function AboutPage() {
  const { settings } = useStore();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">About Us</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-slate-900">
          {settings.businessName}
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          {settings.businessName} is a general-purpose Indian online retail storefront bringing
          together dependable electronics, mobile accessories, menswear, womenswear, kitchenware,
          home decor, botanical skincare, daily groceries, sports gear, toys, stationery, and
          household tools under one transparent platform.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-y border-slate-200">
        <div>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums">12</p>
          <p className="text-sm font-semibold text-slate-800 mt-1">Shopping Departments</p>
          <p className="text-xs text-slate-600 mt-1">Organized catalog built for Indian households.</p>
        </div>
        <div>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums">100+</p>
          <p className="text-sm font-semibold text-slate-800 mt-1">Curated Demo Products</p>
          <p className="text-xs text-slate-600 mt-1">Transparent INR pricing with stock visibility.</p>
        </div>
        <div>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums">Pan-India</p>
          <p className="text-sm font-semibold text-slate-800 mt-1">Delivery &amp; Support</p>
          <p className="text-xs text-slate-600 mt-1">Direct WhatsApp assistance at {settings.whatsappNumber}.</p>
        </div>
      </div>

      <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
        <h2 className="text-xl font-bold text-slate-900">Our Retail Standard</h2>
        <p>
          We focus on straightforward shopping: clear specifications, real-time inventory tracking,
          server-verified Razorpay online payments alongside Cash on Delivery and UPI, and responsive
          post-order support in both English and Hindi.
        </p>
        <p>
          Registered Office: <strong className="text-slate-900">{settings.address}</strong>
        </p>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { settings, showToast } = useStore();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phone, subject, message }),
      });
      setFullName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      showToast('Your message has been sent. We will reply shortly.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <div className="max-w-2xl mb-10">
        <h1 className="text-3xl font-bold text-slate-900">Contact Us</h1>
        <p className="mt-2 text-sm text-slate-600">
          Need help with an order, bulk inquiry, or product specifications? Reach us directly on
          WhatsApp, phone, or send a message below.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Customer Care Phone</p>
                <a href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`} className="font-mono text-blue-700 hover:underline">
                  {settings.contactPhone}
                </a>
                <p className="text-xs text-slate-500 mt-0.5">Mon–Sat, 9:30 AM – 7:30 PM IST</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">WhatsApp Support &amp; Orders</p>
                <a
                  href={buildWhatsAppSupportUrl(settings.whatsappNumber)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-emerald-700 hover:underline"
                >
                  {settings.whatsappNumber}
                </a>
                <p className="text-xs text-slate-500 mt-0.5">Instant order status &amp; return help</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Email</p>
                <a href={`mailto:${settings.supportEmail}`} className="text-slate-700 hover:underline">
                  {settings.supportEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Business Address</p>
                <p className="text-slate-600 leading-relaxed">{settings.address}</p>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">Send a Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message *</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Sending...' : 'Submit Inquiry'}
          </button>
        </form>
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: 'Which payment methods are accepted on Apna Shopping Store?',
    a: 'We support Cash on Delivery (COD), direct UPI transfers, and Razorpay Online Payments (credit/debit cards, UPI, and Indian NetBanking). Online Razorpay transactions are created and cryptographically verified server-side.',
  },
  {
    q: 'How long does shipping take across India?',
    a: 'Orders are usually processed within 24 hours. Delivery takes 2–4 business days for metro cities and 4–7 business days for tier-2/tier-3 Indian PIN codes.',
  },
  {
    q: 'How do I track my order after checkout?',
    a: 'Visit the Track Order page and enter your Order Number along with the 10-digit mobile number used during checkout. Signed-in customers can also inspect all orders inside My Orders.',
  },
  {
    q: 'Can I return or replace a damaged or wrong product?',
    a: 'Yes. We provide a 7-day return and replacement window for unused products in original packaging. Contact us on WhatsApp or via the Contact Us page with your Order Number.',
  },
  {
    q: 'Are product ratings in the store demo ratings?',
    a: 'All preloaded catalog products are clearly labeled as demo products with demo ratings so no fabricated purchase history or fake customer reviews are misrepresented.',
  },
];

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-3xl font-bold text-slate-900 mb-2">Frequently Asked Questions</h1>
      <p className="text-sm text-slate-600 mb-8">
        Clear answers about ordering, payments, shipping across India, and returns.
      </p>

      <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
              >
                <span className="text-sm font-semibold text-slate-900">{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PolicyLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
      <p className="mt-1 text-xs text-slate-500 mb-8">Effective: {updated}</p>
      <div className="space-y-6 text-sm text-slate-700 leading-relaxed">{children}</div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  const { settings } = useStore();
  return (
    <PolicyLayout title="Privacy Policy" updated="November 2026">
      <p>
        {settings.businessName} respects your privacy and collects only the information necessary to
        authenticate your account, fulfill your orders, and provide customer support.
      </p>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">1. Information We Collect</h2>
        <p>
          When you sign in or place an order, we store your name, email address, phone number,
          shipping address, PIN code, and order details securely in our PostgreSQL database.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">2. Payment Security</h2>
        <p>
          Card and UPI credentials entered during Razorpay Checkout are processed directly by
          Razorpay and are never stored on our servers. We store only Razorpay order/payment IDs and
          verification status.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">3. Contact for Data Requests</h2>
        <p>
          For account deletion or data access inquiries, write to {settings.supportEmail} or message{' '}
          {settings.whatsappNumber}.
        </p>
      </section>
    </PolicyLayout>
  );
}

export function TermsPage() {
  const { settings } = useStore();
  return (
    <PolicyLayout title="Terms & Conditions" updated="November 2026">
      <p>
        By accessing or placing orders through {settings.businessName}, you agree to the following
        terms governed by the laws of India.
      </p>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">1. Pricing &amp; Taxes</h2>
        <p>
          All listed prices are in Indian Rupees (₹) and inclusive of applicable GST unless stated
          otherwise. Final totals are validated server-side prior to order confirmation.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">2. Order Confirmation</h2>
        <p>
          We reserve the right to cancel or modify orders if an item becomes out of stock or if
          fraudulent payment activity is detected.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">3. Governing Jurisdiction</h2>
        <p>Disputes arising from purchases shall be subject to courts in Lucknow, Uttar Pradesh, India.</p>
      </section>
    </PolicyLayout>
  );
}

export function ShippingPolicyPage() {
  const { settings } = useStore();
  return (
    <PolicyLayout title="Shipping Policy" updated="November 2026">
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">1. Delivery Charges</h2>
        <p>
          Orders with a subtotal of{' '}
          <strong className="font-mono">{formatINR(settings.freeShippingThreshold)}</strong> or more
          qualify for <strong>Free Delivery</strong> across India. Orders below this threshold carry
          a standard shipping charge of{' '}
          <strong className="font-mono">{formatINR(settings.standardShippingCharge)}</strong>.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">2. Dispatch &amp; Transit Timelines</h2>
        <p>
          Confirmed orders are dispatched within 1–2 business days. Estimated transit time is 2–4
          business days for metro cities and 4–7 business days for non-metro PIN codes.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">3. Tracking</h2>
        <p>
          Every order receives an <span className="font-mono">APS-</span> order number trackable on
          the Track Order page and updated by our fulfillment team.
        </p>
      </section>
    </PolicyLayout>
  );
}

export function ReturnPolicyPage() {
  const { settings } = useStore();
  return (
    <PolicyLayout title="Return & Refund Policy" updated="November 2026">
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">1. 7-Day Return Window</h2>
        <p>
          Eligible products may be returned or replaced within 7 calendar days of delivery if
          damaged, defective, or different from the ordered specification.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">2. Non-Returnable Categories</h2>
        <p>
          Opened grocery items, perishable consumables, and unsealed personal-care serums cannot be
          returned unless received damaged or expired.
        </p>
      </section>
      <section>
        <h2 className="text-base font-bold text-slate-900 mb-1.5">3. Refund Processing</h2>
        <p>
          Approved refunds for Razorpay/UPI payments are initiated to the original payment source
          within 5–7 business days. COD refunds are processed via UPI/IMPS bank transfer. For quick
          assistance, contact WhatsApp {settings.whatsappNumber}.
        </p>
      </section>
    </PolicyLayout>
  );
}
