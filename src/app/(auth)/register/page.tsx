'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Mail,
  Lock,
  User,
  Briefcase,
  Users,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  Eye,
  EyeOff,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import Link from 'next/link';
import { PLANS, formatNgn, type PlanId, type PlanTier } from '@/config/pricing';

// Plan cards on step 3 render PLANS from src/config/pricing.ts — the
// same single source the public /pricing page uses, so the ladder a
// person picks at registration is the ladder that meters their account.
// Excluded features carry an honest negative label, not just an ✕ icon —
// the words alone must never read as included (Free is watermarked, and
// voice cloning has no backend yet on any plan).
const FEATURE_ROWS: { key: keyof PlanTier['features']; label: string; excludedLabel: string }[] = [
  { key: 'storyArchitect', label: 'Story scripts & scene breakdowns', excludedLabel: 'Story scripts & scene breakdowns — not included' },
  { key: 'storyboardImages', label: 'Storyboard images', excludedLabel: 'Storyboard images — not included' },
  { key: 'voiceStudio', label: 'Voice Studio narration', excludedLabel: 'Voice Studio narration — not included' },
  { key: 'voiceCloning', label: 'Voice cloning', excludedLabel: 'Voice cloning — coming soon, not included yet' },
  { key: 'renders', label: 'Finished video renders', excludedLabel: 'Finished video renders — not included' },
  { key: 'translation', label: 'Script translation', excludedLabel: 'Script translation — paid plans only' },
  { key: 'nicheLibrary', label: 'Niche & template library', excludedLabel: 'Niche & template library — not included' },
  { key: 'noWatermark', label: 'No watermark on images & videos', excludedLabel: 'Zreela watermark on images & videos' },
];

const PLAN_IDS: PlanId[] = ['free', 'starter', 'creator', 'studio', 'agency'];

const formatCredits = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('en-NG')}M` : n.toLocaleString('en-NG');

const UNAVAILABLE_MESSAGE = 'Registration is temporarily unavailable. Please try again shortly.';

// Zod validation schemas for each step
const step1Schema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

const step2Schema = z.object({
  orgName: z.string().min(2, 'Organization name must be at least 2 characters'),
  orgIndustry: z.string().min(2, 'Industry must be at least 2 characters'),
  orgSize: z.string().min(1, 'Please select your team size'),
});

const registerSchema = step1Schema.merge(step2Schema).extend({
  plan: z.enum(['free', 'starter', 'creator', 'studio', 'agency']),
});

type RegisterInputs = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const isSupabaseConfigured = () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url && url.trim() !== '' && !url.includes('your-project');
  };

  // Accounts are only real when the backend is configured. When it is
  // not, the page says so plainly and registration stays disabled —
  // there is no demo sign-up.
  const configured = Boolean(isSupabaseConfigured());

  // Bot check challenge states
  const [botNum1, setBotNum1] = useState(0);
  const [botNum2, setBotNum2] = useState(0);
  const [botAnswer, setBotAnswer] = useState('');
  const [botVerified, setBotVerified] = useState(false);
  const [botError, setBotError] = useState(false);

  // Generate dynamic captcha on load/step transition
  useEffect(() => {
    setBotNum1(Math.floor(Math.random() * 8) + 2);
    setBotNum2(Math.floor(Math.random() * 8) + 2);
  }, [step]);

  // Single form instance for all registration data
  const {
    register,
    handleSubmit,
    trigger,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RegisterInputs>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      orgName: '',
      orgIndustry: '',
      orgSize: '',
      plan: 'free',
    },
  });

  // The pricing page links here as /register?plan=<id> — honour the
  // plan the person chose there instead of resetting them to Free.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('plan');
    if (wanted && (PLAN_IDS as string[]).includes(wanted)) {
      setValue('plan', wanted as PlanId);
    }
    // Run once on mount; setValue is stable from react-hook-form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedPlan = watch('plan');

  // Verify the manual arithmetic puzzle
  const handleVerifyBot = () => {
    const sum = botNum1 + botNum2;
    if (parseInt(botAnswer) === sum) {
      setBotVerified(true);
      setBotError(false);
    } else {
      setBotVerified(false);
      setBotError(true);
      alert('Arithmetic challenge failed. Please verify the numbers again.');
    }
  };

  // Navigate forward in the wizard after validating the current step
  const nextStep = async () => {
    let fieldsToValidate: Array<keyof RegisterInputs> = [];
    if (step === 1) {
      fieldsToValidate = ['fullName', 'email', 'password'];
    } else if (step === 2) {
      fieldsToValidate = ['orgName', 'orgIndustry', 'orgSize'];
    }

    const isValid = await trigger(fieldsToValidate);
    if (isValid) {
      // If step 1, enforce bot check puzzle first
      if (step === 1 && !botVerified) {
        setBotError(true);
        return;
      }
      setError(null);
      setStep((prev) => prev + 1);
    }
  };

  const prevStep = () => {
    setError(null);
    setStep((prev) => prev - 1);
  };

  // Final step: create the real account. The backend creates the user,
  // hashes the password and provisions the workspace — if the backend
  // requires email confirmation, the account exists but has no session
  // yet, and we say so instead of entering the studio.
  const onSubmit = handleSubmit(async (data) => {
    if (!configured) {
      setError(UNAVAILABLE_MESSAGE);
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!result.success) {
        setError(result.error || 'Registration failed');
        setLoading(false);
        return;
      }

      if (result.data?.emailConfirmationRequired) {
        setNotice(
          'Your account is created. Check your email to confirm your address, then sign in to enter your studio.'
        );
        setLoading(false);
        return;
      }

      router.push('/overview');
      router.refresh();
    } catch (err) {
      setError('An unexpected error occurred during account provisioning.');
      setLoading(false);
    }
  });

  return (
    <div className="min-h-screen bg-background text-text-primary flex flex-col justify-between p-6 md:p-12">
      {/* Header */}
      <header className="max-w-7xl mx-auto w-full flex items-center gap-3 mb-8">
        <span className="logo-chip">
          <img src="/brand/zreela-lockup.png" alt="Zreela — Write. Create. Post." className="logo-animated h-14 w-auto" />
        </span>
      </header>

      {/* Main content container */}
      <main className="max-w-2xl mx-auto w-full bg-surface border border-border-custom rounded-modal p-8 md:p-12 neumorphism-card-dark my-auto relative overflow-hidden">
        {/* Step Indicator Header */}
        <div className="flex justify-between items-center mb-12 border-b border-border-custom pb-6">
          <div>
            <span className="font-mono text-xs text-accent uppercase tracking-widest font-semibold block mb-1">
              Step {step} of 3
            </span>
            <h1 className="font-display text-2xl font-bold text-text-primary">
              {step === 1 && 'Create Your Agent Account'}
              {step === 2 && 'Set Up Workspace'}
              {step === 3 && 'Choose Your Plan'}
            </h1>
          </div>

          {/* Dots progress indicator */}
          <div className="flex gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`w-8 h-1 transition-all duration-300 ${
                  s <= step ? 'bg-accent' : 'bg-border-custom'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="mb-6 p-4 bg-red-950/30 border border-red-500/20 text-red-400 text-sm rounded-md font-sans">
            {error}
          </div>
        )}

        {!configured && (
          <div className="mb-6 p-4 notice-amber border text-sm rounded-md font-sans">
            {UNAVAILABLE_MESSAGE}
          </div>
        )}

        {notice && (
          <div className="mb-6 p-4 bg-emerald-950/30 border border-emerald-500/20 text-emerald-300 text-sm rounded-md font-sans">
            {notice}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-6">
          {/* STEP 1: Personal User Profile details */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Full Name */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Full Name
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <User className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    {...register('fullName')}
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="Godswill Johnson"
                  />
                </div>
                {errors.fullName && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.fullName.message}</p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Work Email
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Mail className="h-4 w-4" />
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    {...register('email')}
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="godswill@agency.com"
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.email.message}</p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    {...register('password')}
                    className="w-full pl-10 pr-12 py-3 bg-background border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.password.message}</p>
                )}
                <p className="text-[11px] text-text-muted font-sans">
                  At least 8 characters, with a letter and a number. Use the eye to check what you typed — your password is stored only as a secure hash.
                </p>
              </div>

              {/* Bot Check challenge widget */}
              <div className="p-4 border border-border-custom rounded bg-background/45 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] text-text-muted font-bold font-mono uppercase tracking-wider flex items-center gap-1.5">
                    {botVerified ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-accent" />
                    )}
                    <span>Cybersecurity Bot Challenge</span>
                  </label>
                  {botVerified && (
                    <span className="text-[8px] font-mono text-emerald-400 font-bold uppercase">
                      ✓ Verification successful
                    </span>
                  )}
                </div>

                {!botVerified ? (
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="font-mono text-xs text-text-primary bg-background border border-border-custom px-4 py-2.5 rounded w-full sm:w-auto text-center shrink-0">
                      {botNum1} + {botNum2} = ?
                    </div>
                    <input
                      type="text"
                      value={botAnswer}
                      onChange={(e) => setBotAnswer(e.target.value)}
                      placeholder="Answer"
                      className="w-full sm:w-28 px-3 py-2.5 bg-background border border-border-custom text-text-primary rounded text-sm font-mono text-center focus:outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyBot}
                      className="w-full sm:w-auto py-2.5 px-4 bg-zinc-900 border border-border-custom hover:border-accent text-text-primary text-[10px] font-mono font-bold uppercase rounded cursor-pointer transition-all"
                    >
                      Verify
                    </button>
                  </div>
                ) : (
                  <p className="text-[10px] text-text-muted">You have proven you are human. You may proceed.</p>
                )}
                {botError && !botVerified && (
                  <p className="text-xs text-red-500 mt-1 font-sans">Please complete the arithmetic sum.</p>
                )}
              </div>

            </div>
          )}

          {/* STEP 2: Organization details */}
          {step === 2 && (
            <div className="space-y-6">
              {/* Workspace Name */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Agency Workspace Name
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    {...register('orgName')}
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="Brandavox Labs"
                  />
                </div>
                {errors.orgName && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.orgName.message}</p>
                )}
              </div>

              {/* Industry */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Industry / Focus
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    {...register('orgIndustry')}
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="Digital Marketing, Public Relations, SaaS Growth"
                  />
                </div>
                {errors.orgIndustry && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.orgIndustry.message}</p>
                )}
              </div>

              {/* Team Size Selection */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Team Size
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Users className="h-4 w-4" />
                  </span>
                  <select
                    {...register('orgSize')}
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Select team size</option>
                    <option value="1">Just Me (Solo Operator)</option>
                    <option value="2-10">2–10 members</option>
                    <option value="11-50">11–50 members</option>
                    <option value="50+">50+ members</option>
                  </select>
                </div>
                {errors.orgSize && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.orgSize.message}</p>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Plan selection — rendered from PLANS in
              src/config/pricing.ts, the same source as /pricing. */}
          {step === 3 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {PLANS.map((plan) => (
                <div
                  key={plan.id}
                  onClick={() => setValue('plan', plan.id)}
                  className={`border rounded-card p-6 flex flex-col justify-between cursor-pointer transition-all duration-200 relative ${
                    selectedPlan === plan.id
                      ? 'border-accent bg-accent/5 shadow-[0_0_15px_rgba(234,88,12,0.1)]'
                      : 'border-border-custom bg-background hover:border-border-custom/80'
                  }`}
                >
                  {selectedPlan === plan.id && (
                    <span className="absolute top-3 right-3 bg-accent text-white rounded-full p-0.5 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <div>
                    <h3 className="font-display font-semibold text-lg text-text-primary mb-1">{plan.name}</h3>
                    <p className="text-xs text-text-muted mb-4 font-sans">{plan.blurb}</p>
                    <div className="font-display text-2xl font-bold mb-1">
                      {formatNgn(plan.priceNgnMonthly)}
                      <span className="text-xs text-text-muted font-sans font-normal">/mo</span>
                    </div>
                    {plan.priceNgnAnnual > 0 && (
                      <p className="text-[11px] text-text-muted font-sans mb-4">
                        or {formatNgn(plan.priceNgnAnnual)}/year — two months free
                      </p>
                    )}
                    <ul className="text-xs text-text-muted space-y-2 font-sans mb-6 mt-4">
                      <li>• {formatCredits(plan.creditsPerMonth)} credits/mo</li>
                      <li>• ~{plan.approxVideosPerMonth} story videos/mo</li>
                      {FEATURE_ROWS.map((row) => (
                        <li key={row.key} className="flex items-start gap-1.5">
                          {plan.features[row.key] ? (
                            <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                          ) : (
                            <X className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          )}
                          <span className={plan.features[row.key] ? 'text-text-primary' : ''}>
                            {plan.features[row.key] ? row.label : row.excludedLabel}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Navigation Control Buttons */}
          <div className="flex justify-between items-center pt-8 border-t border-border-custom mt-8">
            {step > 1 ? (
              <button
                type="button"
                onClick={prevStep}
                disabled={loading}
                className="flex items-center gap-2 py-3 px-6 text-sm text-text-muted hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                className="bg-surface border border-border-custom hover:border-accent text-text-primary hover:text-accent py-3 px-6 rounded-badge font-sans text-sm flex items-center gap-2 transition-all cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading || !configured}
                className="bg-accent hover:bg-accent-hover text-white py-3 px-8 rounded-badge font-sans font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating your workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Initialize Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto w-full text-center text-xs text-text-muted mt-8 font-sans">
        Already have an account?{' '}
        <Link href="/login" className="text-accent hover:text-accent-hover font-semibold hover:underline">
          Sign in
        </Link>
      </footer>
    </div>
  );
}
