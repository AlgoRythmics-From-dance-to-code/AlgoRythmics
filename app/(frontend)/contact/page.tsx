// Client Component
'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useLocale } from '../../i18n/LocaleProvider';
import { API_ROUTES } from '../../../lib/constants';

export default function ContactPage() {
  const { t } = useLocale();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = t('contact.errors.name_required');
    if (!email.trim()) newErrors.email = t('contact.errors.email_required');
    else if (!/\S+@\S+\.\S+/.test(email)) newErrors.email = t('contact.errors.email_invalid');
    if (!subject.trim()) newErrors.subject = t('contact.errors.subject_required');
    if (!message.trim()) newErrors.message = t('contact.errors.message_required');

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(API_ROUTES.CONTACT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        const errMessage = data.error || t('contact.errors.send_failed');
        setSubmitError(errMessage);
        toast.error(errMessage);
        return;
      }

      setIsSuccess(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setErrors({});
    } catch {
      const errMessage = t('contact.errors.send_failed');
      setSubmitError(errMessage);
      toast.error(errMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full bg-white dark:bg-[#0a0a0a]">
      {/* Hero */}
      <div className="flex flex-col items-center justify-center px-6 py-14 md:py-20 bg-[#F0FBF9] dark:bg-[#112220]">
        <h1 className="font-montserrat font-bold text-black dark:text-white text-3xl sm:text-4xl lg:text-5xl mb-4 text-center">
          {t('contact.title')}
        </h1>
        <p className="font-montserrat text-center text-base sm:text-lg text-[#666] dark:text-gray-400">
          {t('contact.subtitle')}
        </p>
      </div>

      {/* Content: Info + Form */}
      <div className="max-w-[1200px] mx-auto px-6 py-12 md:py-20">
        <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
          {/* Left: Contact Info */}
          <div className="flex-1">
            <h2 className="font-montserrat font-bold text-2xl sm:text-3xl text-black dark:text-white mb-8 md:mb-10 text-center lg:text-left">
              {t('contact.get_in_touch')}
            </h2>

            {/* Email */}
            <div className="flex items-start gap-5 mb-8">
              <div className="flex items-center justify-center rounded-full flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 bg-[#F0FBF9] dark:bg-[#112220]">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#269984"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>
              <div>
                <h3 className="font-montserrat font-bold text-base sm:text-lg text-black dark:text-white mb-1">
                  {t('contact.email')}
                </h3>
                <p className="font-montserrat text-sm sm:text-base text-[#666] dark:text-gray-400">
                  info@algorythmics.com
                </p>
              </div>
            </div>

            {/* Address */}
            <div className="flex items-start gap-5 mb-8">
              <div className="flex items-center justify-center rounded-full flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 bg-[#F0FBF9] dark:bg-[#112220]">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#269984"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div>
                <h3 className="font-montserrat font-bold text-base sm:text-lg text-black dark:text-white mb-1">
                  {t('contact.address')}
                </h3>
                <p className="font-montserrat text-sm sm:text-base text-[#666] dark:text-gray-400">
                  {t('contact.address_val')}
                </p>
              </div>
            </div>

            {/* Phone */}
            <div className="flex items-start gap-5">
              <div className="flex items-center justify-center rounded-full flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 bg-[#F0FBF9] dark:bg-[#112220]">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#269984"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </div>
              <div>
                <h3 className="font-montserrat font-bold text-base sm:text-lg text-black dark:text-white mb-1">
                  {t('contact.phone')}
                </h3>
                <p className="font-montserrat text-sm sm:text-base text-[#666] dark:text-gray-400">
                  {t('contact.phone_val')}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="flex-1">
            <div className="p-6 sm:p-8 lg:p-10 rounded-2xl bg-[#FAFAFA] dark:bg-[#1a1a1a]">
              <h2 className="font-montserrat font-bold text-xl sm:text-2xl lg:text-3xl text-black dark:text-white mb-6 sm:mb-8">
                {t('contact.send_us_message')}
              </h2>

              {isSuccess ? (
                <div className="flex flex-col items-center justify-center bg-green-100 dark:bg-green-900/30 border border-green-400 text-green-700 dark:text-green-400 px-6 py-10 rounded-xl relative text-center animate-in fade-in zoom-in duration-300">
                  <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mb-4">
                    <svg
                      width="32"
                      height="32"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="white"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  </div>
                  <strong className="font-montserrat font-bold text-xl block mb-2">
                    {t('contact.success_title')}
                  </strong>
                  <p className="font-montserrat text-base mb-6">{t('contact.success_desc')}</p>
                  <button
                    onClick={() => setIsSuccess(false)}
                    className="font-montserrat font-bold text-[#269984] hover:underline transition-all"
                  >
                    {t('contact.send_another')}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <div className="mb-5">
                    <label
                      htmlFor="contact-name"
                      className="font-montserrat font-bold text-black dark:text-white block mb-2 text-sm"
                    >
                      {t('contact.name_label')}
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={`w-full font-montserrat bg-white dark:bg-[#2a2a2a] dark:text-white h-12 border-2 ${errors.name ? 'border-red-500' : 'border-[#E0E0E0] dark:border-neutral-700'} rounded-lg px-4 text-base outline-none focus:border-[#36D6BA] transition-colors`}
                      placeholder={t('contact.name_placeholder')}
                    />
                    {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                  </div>

                  <div className="mb-5">
                    <label
                      htmlFor="contact-email"
                      className="font-montserrat font-bold text-black dark:text-white block mb-2 text-sm"
                    >
                      {t('contact.email_label')}
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`w-full font-montserrat bg-white dark:bg-[#2a2a2a] dark:text-white h-12 border-2 ${errors.email ? 'border-red-500' : 'border-[#E0E0E0] dark:border-neutral-700'} rounded-lg px-4 text-base outline-none focus:border-[#36D6BA] transition-colors`}
                      placeholder={t('contact.email_placeholder')}
                    />
                    {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                  </div>

                  <div className="mb-5">
                    <label
                      htmlFor="contact-subject"
                      className="font-montserrat font-bold text-black dark:text-white block mb-2 text-sm"
                    >
                      {t('contact.subject_label')}
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className={`w-full font-montserrat bg-white dark:bg-[#2a2a2a] dark:text-white h-12 border-2 ${errors.subject ? 'border-red-500' : 'border-[#E0E0E0] dark:border-neutral-700'} rounded-lg px-4 text-base outline-none focus:border-[#36D6BA] transition-colors`}
                      placeholder={t('contact.subject_placeholder')}
                    />
                    {errors.subject && (
                      <p className="text-red-500 text-xs mt-1">{errors.subject}</p>
                    )}
                  </div>

                  <div className="mb-6">
                    <label
                      htmlFor="contact-message"
                      className="font-montserrat font-bold text-black dark:text-white block mb-2 text-sm"
                    >
                      {t('contact.message_label')}
                    </label>
                    <textarea
                      id="contact-message"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className={`w-full font-montserrat bg-white dark:bg-[#2a2a2a] dark:text-white h-36 border-2 ${errors.message ? 'border-red-500' : 'border-[#E0E0E0] dark:border-neutral-700'} rounded-lg p-4 text-base outline-none resize-none focus:border-[#36D6BA] transition-colors`}
                      placeholder={t('contact.message_placeholder')}
                    />
                    {errors.message && (
                      <p className="text-red-500 text-xs mt-1">{errors.message}</p>
                    )}
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="mb-5 rounded-lg border border-red-400 bg-red-50 dark:bg-red-900/30 px-4 py-3 text-sm font-montserrat text-red-700 dark:text-red-300"
                    >
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full font-montserrat font-bold text-white h-12 sm:h-13 rounded-lg text-base sm:text-lg hover:opacity-90 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ backgroundColor: '#269984', border: 'none' }}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? t('contact.sending') : t('contact.send_btn')}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
