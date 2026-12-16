// Zreela — public landing page
// Location: src/app/page.tsx
//
// Structure modelled on a story-video studio homepage: prompt-first hero,
// template cards, studio grid, how-it-works, FAQ. All copy is original and
// describes only what the Phase 1 product does: scripts, storyboard images
// with motion, voiceover, finished MP4 renders and script translation.

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clapperboard,
  Film,
  Fingerprint,
  Image as ImageIcon,
  Languages,
  MessageCircle,
  Mic,
  Palette,
  PenLine,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PRODUCT } from '@/lib/brand';
import { PLANS, formatNgn } from '@/config/pricing';
import { TEMPLATES } from '@/lib/story/niches';
import JsonLd from '@/components/JsonLd';
import ScrollReveal from '@/components/ScrollReveal';
import TemplatePreviewVideo from '@/components/TemplatePreviewVideo';
import RotatingPhrase from '@/components/RotatingPhrase';
import HeroBackgroundVideo from '@/components/HeroBackgroundVideo';
import LogoIntro from '@/components/LogoIntro';
import ThemeToggle from '@/components/ThemeToggle';

const IDEA_CHIPS: { label: string; prompt: string }[] = [
  {
    label: 'Tell a folktale',
    prompt:
      'A folktale about a proud young hunter who breaks the oldest rule of the forest, and what answers him on the walk home.',
  },
  {
    label: 'Retell a Bible story',
    prompt:
      'Retell the story of Esther going before the king — start at the moment of danger, then show how she got there.',
  },
  {
    label: 'Explain a mystery',
    prompt:
      'Explain the mystery of a ship found sailing with no crew on board — what was found, what is known, and the one detail nobody can explain.',
  },
  {
    label: 'Teach a money lesson',
    prompt:
      'A market trader who sells out every day but never has money left at the end of the week — tell his story and show where the money leaks.',
  },
  {
    label: 'History in minutes',
    prompt:
      'Tell the story of the day a small river town became the centre of an empire\u2019s gold trade, through the people who were there.',
  },
];

const STUDIOS = [
  {
    icon: BookOpen,
    name: 'Story Studio',
    description: 'Turn an idea into a full script with scenes, hooks and narration.',
    href: '/story',
  },
  {
    icon: ImageIcon,
    name: 'Image Studio',
    description: 'Create the pictures for each scene of your storyboard.',
    href: '/image',
  },
  {
    icon: Mic,
    name: 'Voice Studio',
    description: 'Turn your script into a clear, natural voiceover.',
    href: '/voice',
  },
  {
    icon: Fingerprint,
    name: 'Voice Cloning',
    description: 'Record or upload a voice sample now — true voice cloning is coming soon.',
    href: '/voice-cloning',
  },
  {
    icon: Scissors,
    name: 'Short Clips Studio',
    description: 'Make short vertical story films, scene by scene, ready to share.',
    href: '/short-clips',
  },
  {
    icon: Clapperboard,
    name: 'Motion Studio',
    description: 'Add gentle image-motion over still scene pictures, with scene timing.',
    href: '/motion',
  },
  {
    icon: Languages,
    name: 'Translation Studio',
    description: 'Translate your scripts so the same story can reach new audiences.',
    href: '/translation',
  },
  {
    icon: Palette,
    name: 'Design Studio',
    description: 'Design covers, thumbnails and graphics for your videos.',
    href: '/design',
  },
];

const CAPABILITIES = [
  {
    icon: PenLine,
    title: 'A script that knows where it is going',
    body: `Start from an idea, a template or a niche you want to build a channel around. ${PRODUCT.name} writes the full script — opening hook, scene by scene — and breaks it into a storyboard you can read, edit and approve before anything is made.`,
    points: ['Full script with scene breakdown', 'Hooks written for the first seconds', 'Edit any line before you proceed'],
  },
  {
    icon: ImageIcon,
    title: 'Pictures and a voice for every scene',
    body: 'Each scene gets its own image, and the Motion Studio adds gentle image-motion over those still pictures. Pick a voice for the narration and hear the whole story read the way you wrote it.',
    points: ['One image per scene, in a consistent style', 'Image-motion over stills in limited mode', 'Server voices for narration; voice cloning coming soon'],
  },
  {
    icon: Film,
    title: 'One finished video, ready to publish',
    body: 'When the script, pictures and voice are ready, render everything into a single finished MP4 — scenes, motion, voiceover and timing already combined. Translate the script and render again to reach a new audience with the same story.',
    points: ['Finished MP4 renders', 'Landscape and vertical formats', 'Translate a script and re-render'],
  },
];

const STEPS = [
  {
    title: 'Describe the idea',
    body: 'Type what the story is about, or start from a template. One sentence is enough to begin.',
  },
  {
    title: 'Approve the script',
    body: 'Read the script and scene breakdown. Change anything. Nothing is made until you are happy with the words.',
  },
  {
    title: 'Storyboard & voice',
    body: 'Generate an image for each scene, add motion, and choose the voice that tells the story.',
  },
  {
    title: 'Render & publish',
    body: 'Render the finished video as an MP4, download it, and publish it wherever your audience watches.',
  },
];

const FAQS = [
  {
    q: `What is ${PRODUCT.name}?`,
    a: `${PRODUCT.name} is a creation studio for story videos. You describe an idea, and it helps you write the script, create pictures for each scene, add a voiceover, and render everything into one finished video — all in one workspace, instead of five different tools.`,
  },
  {
    q: 'What can I make with it?',
    a: 'Story videos of many kinds: folktales and moral stories, Bible stories retold, mysteries, history told as story, money and business lessons, science wonders, human-interest stories and sports stories. Templates give you proven formats to start from, in landscape for long videos or vertical for shorts and reels.',
  },
  {
    q: 'Do I need a camera or a studio?',
    a: 'No. The videos are built from your script, generated scene images with motion, and a voiceover. You never need to appear on camera — that is the point. Voice cloning is coming soon; today the narration uses Zreela server voices, and you can record a voice sample ready for when cloning lands.',
  },
  {
    q: 'How do credits work?',
    a: 'Each plan comes with three credit pools: text credits for scripts and translation, image credits for storyboard pictures, and render credits for finished videos. Writing and planning are cheap; images and renders are counted per piece, so you always know what a video will cost before you make it.',
  },
  {
    q: 'Can I use what I make commercially?',
    a: `Yes. Videos you create with ${PRODUCT.name} are yours to publish and monetise on your own channels. You are responsible for the stories you choose to tell — make sure any story, character or material you base a video on is yours to use.`,
  },
  {
    q: 'What do I need to start?',
    a: 'An account and an idea. The Free plan lets you explore the studios, browse the niche library and plan your first stories. When you are ready to generate scripts, images, voices and renders, choose a paid plan that fits how much you publish.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [idea, setIdea] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const startCreating = () => {
    const text = idea.trim();
    router.push(text ? `/story?idea=${encodeURIComponent(text)}` : '/story');
  };

  return (
    <div className="glow-bg min-h-screen overflow-x-clip bg-background text-text-primary flex flex-col font-sans selection:bg-accent selection:text-white">
      <LogoIntro />
      <JsonLd />
      <ScrollReveal />
      {/* NAV */}
      <header className="border-b border-border-custom bg-background/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="logo-shine logo-chip flex shrink-0 items-center gap-3">
            <img src="/brand/zreela-lockup-plain.png" alt="Zreela" className="logo-animated h-8 sm:h-10 w-auto max-w-none shrink-0" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-xs font-mono uppercase tracking-wider text-text-muted">
            <a href="#studios" className="nav-link">Studios</a>
            <a href="#how-it-works" className="nav-link">How it works</a>
            <a href="#templates" className="nav-link">Templates</a>
            <Link href="/pricing" className="nav-link">Pricing</Link>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:block whitespace-nowrap text-xs font-mono uppercase tracking-wider text-text-primary hover:text-accent transition-colors px-4 py-2"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="neon-btn whitespace-nowrap bg-accent hover:bg-accent-hover text-white text-[11px] sm:text-xs font-mono uppercase tracking-wider px-3 sm:px-4 py-2.5 rounded-badge transition-colors flex items-center gap-1.5"
            >
              <span>Start creating</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO + PROMPT COMPOSER */}
      <section className="relative overflow-hidden min-h-[calc(100svh-4rem)] flex items-center">
        <HeroBackgroundVideo />
        <div className="hero-shade" aria-hidden="true" />
        <div className="relative z-10 max-w-7xl mx-auto px-6 py-14 lg:py-16 w-full">
        <div className="max-w-2xl space-y-6" data-reveal="right" data-reveal-sync="">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-surface border border-border-custom rounded-badge text-[10px] font-mono text-accent uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Story &amp; faceless video studio</span>
          </div>

          <h1
            className="font-display text-4xl md:text-6xl font-bold leading-[1.05] tracking-tight text-text-primary"
            aria-label="Turn an idea into a finished story video"
          >
            <span aria-hidden="true">
              Turn an idea into a <RotatingPhrase />
            </span>
          </h1>

          <p className="text-base md:text-lg text-text-muted leading-relaxed max-w-xl">
            Posting story videos should not mean hiring actors, renting a studio or
            spending your weekend in an editor. Describe the story and {PRODUCT.name}{' '}
            writes the script, builds the storyboard, voices the narration and renders
            the complete video — no camera, no editing timeline, no juggling five tools.
          </p>
        </div>

        {/* Prompt composer */}
        <div className="max-w-2xl mt-8" data-reveal="left" data-reveal-sync="">
          <div className="neon-glow prompt-glow bg-surface border border-border-custom rounded-card p-4 md:p-5 space-y-4 focus-within:border-accent/60 transition-colors">
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) startCreating();
              }}
              rows={3}
              placeholder="Describe the story you want to make…"
              className="w-full bg-transparent resize-none outline-none text-sm md:text-base text-text-primary placeholder:text-text-muted leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-accent" />
                Script · Storyboard · Voice · Render
              </span>
              {/* Real link, not a JS-only button: before hydration (or if
                  hydration fails) Create still takes the visitor to the
                  story studio, carrying their typed idea when there is one. */}
              <a
                href={idea.trim() ? `/story?idea=${encodeURIComponent(idea.trim())}` : '/story'}
                onClick={(e) => { e.preventDefault(); startCreating(); }}
                className="neon-btn bg-accent hover:bg-accent-hover text-white text-xs font-mono uppercase tracking-wider px-5 py-3 rounded-badge transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>Create</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Price anchor + clear doors, first screen */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Link
              href="#pricing"
              className="inline-flex items-center gap-2 bg-surface border border-border-custom hover:border-accent/60 text-text-primary text-xs font-semibold px-4 py-2.5 rounded-full transition-colors"
            >
              Start free with 30 credits
              <span className="text-text-muted font-normal">· Paid plans from {formatNgn(7500)}/month</span>
              <ArrowRight className="w-3.5 h-3.5 text-accent" />
            </Link>
            <a
              href="https://wa.me/2349029588099?text=Hello%20Brandavox%2C%20I%20want%20to%20start%20with%20Zreela"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#128C4B] hover:bg-[#0E733D] text-white text-xs font-semibold px-4 py-2.5 rounded-full transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp +234 902 958 8099
            </a>
          </div>
          <p className="mt-4 max-w-xl bg-surface/95 border border-border-custom rounded-badge px-4 py-3 text-xs leading-relaxed text-text-muted">
            <span className="font-semibold text-text-primary">Honest note on motion:</span>{' '}
            Zreela is in limited mode today. Scenes use image-motion over still
            pictures with voiceover — not actors truly moving and talking yet.
          </p>

          {/* Intent chips */}
          <div className="flex flex-wrap gap-2 mt-5">
            {IDEA_CHIPS.map((chip) => (
              <a
                key={chip.label}
                href={`/story?idea=${encodeURIComponent(chip.prompt)}`}
                onClick={(e) => { e.preventDefault(); setIdea(chip.prompt); }}
                className="text-xs font-sans text-text-muted hover:text-text-primary bg-surface hover:border-accent/50 border border-border-custom px-3.5 py-2 rounded-full transition-colors cursor-pointer"
              >
                {chip.label}
              </a>
            ))}
          </div>
        </div>
        </div>

        {/* Floating scene card over the clear side of the hero video */}
        <aside
          aria-hidden="true"
          className="hero-scene-card pointer-events-none hidden lg:block absolute right-[4vw] bottom-[12vh] w-[340px] bg-surface/90 backdrop-blur-md border border-border-custom rounded-card p-5 shadow-2xl"
        >
          <span className="font-display font-bold text-accent text-sm">Scene 4 of 6</span>
          <p className="mt-1.5 text-sm text-text-muted leading-relaxed">
            &ldquo;The tortoise smiled, because the drum was already his.&rdquo;
          </p>
          <div className="mt-3 h-2 rounded-full bg-border-custom/60 overflow-hidden">
            <div className="hero-scene-bar h-full rounded-full bg-gradient-to-r from-[#2262FF] to-[#5EE3FF]" />
          </div>
          <span className="mt-2.5 block text-[10px] font-mono uppercase tracking-wider text-text-muted">
            Storyboard · Voice · Motion · Rendering
          </span>
        </aside>
      </section>

      {/* TEMPLATE MARQUEE */}
      <div aria-hidden="true" className="pointer-events-none bg-[#0B1B33] text-[#DFF3FF] py-4 overflow-hidden">
        <div className="template-marquee-track font-display font-bold text-sm tracking-[0.14em]">
          {[0, 1].map((copy) => (
            <span key={copy}>
              {'FOLKTALE • MYSTERY • HISTORY • MARKET LESSON • 60-SECOND WONDER • HUMAN STORY • '}
            </span>
          ))}
        </div>
      </div>

      {/* PRICING — visible on the homepage, never reveal-hidden */}
      <section id="pricing" className="border-t border-border-custom py-20 lg:py-24 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="max-w-2xl space-y-3">
            <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
              Pricing in naira
            </span>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-text-primary">
              Start free. Pay only when you publish more.
            </h2>
            <p className="text-sm md:text-base text-text-muted leading-relaxed">
              Every plan includes the full workspace — script, storyboard, voice and
              finished render. What changes is how much you can make each month.
              Annual billing is ten months for twelve. One finished story video of
              about 30 seconds costs roughly 15 credits, all in.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
            {PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`neon-card bg-surface border rounded-card p-6 flex flex-col gap-4 hover:border-accent/60 hover:-translate-y-0.5 transition-all ${
                  plan.id === 'creator' ? 'border-accent/70' : 'border-border-custom'
                }`}
              >
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-base text-text-primary flex items-center gap-2">
                    {plan.name}
                    {plan.id === 'creator' && (
                      <span className="text-[9px] font-mono uppercase tracking-wider bg-accent text-white px-2 py-0.5 rounded-full">
                        Popular
                      </span>
                    )}
                  </h3>
                  <p className="flex items-baseline gap-1">
                    <span className="font-display text-3xl font-bold text-text-primary">
                      {formatNgn(plan.priceNgnMonthly)}
                    </span>
                    <span className="text-xs text-text-muted">/month</span>
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {plan.priceNgnAnnual > 0
                      ? `or ${formatNgn(plan.priceNgnAnnual)}/year`
                      : 'No card needed to start'}
                  </p>
                </div>
                <ul className="space-y-2 text-xs text-text-muted flex-1">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>{plan.creditsPerMonth.toLocaleString('en-NG')} credits every month</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>About {plan.approxVideosPerMonth} story videos a month</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>
                      {plan.features.noWatermark
                        ? 'No watermark, commercial use'
                        : 'Zreela watermark, personal use'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>
                      {plan.features.voiceCloning
                        ? 'Voice cloning included'
                        : 'Voice Studio narration'}
                    </span>
                  </li>
                </ul>
                <Link
                  href={`/register?plan=${plan.id}`}
                  className={`w-full text-center text-xs font-mono uppercase tracking-wider py-3 rounded-badge font-semibold transition-colors ${
                    plan.id === 'creator'
                      ? 'neon-btn bg-accent hover:bg-accent-hover text-white'
                      : 'bg-background hover:bg-surface border border-border-custom text-text-primary hover:border-accent/60'
                  }`}
                >
                  {plan.id === 'free' ? 'Start free' : `Choose ${plan.name}`}
                </Link>
              </div>
            ))}
          </div>

          <div className="neon-card bg-surface border border-accent/40 rounded-card p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h3 className="font-display text-xl font-bold text-text-primary">
                Founding offer: {formatNgn(35000)} for 3 months of Creator
              </h3>
              <p className="text-sm text-text-muted leading-relaxed">
                For early creators who will publish while Zreela grows. Message us on
                WhatsApp to claim it — paid plans are activated manually after
                confirmed payment, so a real person confirms your plan with you.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href="https://wa.me/2349029588099?text=Hello%20Brandavox%2C%20I%20want%20the%20Zreela%20Founding%20offer"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#128C4B] hover:bg-[#0E733D] text-white text-xs font-mono uppercase tracking-wider px-5 py-3 rounded-badge font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Claim on WhatsApp
              </a>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 bg-background border border-border-custom hover:border-accent/60 text-text-primary text-xs font-mono uppercase tracking-wider px-5 py-3 rounded-badge font-semibold transition-colors"
              >
                Full pricing
                <ArrowRight className="w-3.5 h-3.5 text-accent" />
              </Link>
            </div>
          </div>

          <p className="text-xs md:text-sm text-text-muted leading-relaxed max-w-3xl">
            <span className="font-semibold text-text-primary">Where Zreela honestly is today:</span>{' '}
            the free route runs in limited mode — generated still pictures for each
            scene, gentle image-motion over those stills, voiceover and a finished
            render. It is not actors truly moving and talking yet, and we will not
            sell it as that. What you make is genuinely generated for your story,
            never stock footage dressed up as your film.
          </p>
        </div>
      </section>

      {/* CAPABILITIES */}
      <section className="border-t border-border-custom bg-surface/20 py-24">
        <div className="max-w-7xl mx-auto px-6 space-y-20">
          <div className="max-w-xl space-y-3" data-reveal="left">
            <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
              What it does
            </span>
            <h2 className="font-display text-3xl font-bold text-text-primary">
              Every step of the story, in one place
            </h2>
            <p className="text-sm text-text-muted leading-relaxed">
              A story video is four jobs: the words, the pictures, the voice and the
              finished file. {PRODUCT.name} does all four, in order, with you approving
              each step.
            </p>
          </div>

          {CAPABILITIES.map((cap, idx) => {
            const Icon = cap.icon;
            const flip = idx % 2 === 1;
            return (
              <div
                key={cap.title}
                className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center"
              >
                <div className={`space-y-5 ${flip ? 'lg:order-2' : ''}`} data-reveal="right" data-reveal-sync="">
                  <div className="w-11 h-11 rounded-badge bg-accent/5 border border-accent/10 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-accent" />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-text-primary">{cap.title}</h3>
                  <p className="text-sm text-text-muted leading-relaxed">{cap.body}</p>
                  <ul className="space-y-2.5">
                    {cap.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm text-text-primary">
                        <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={`${flip ? 'lg:order-1' : ''}`} data-reveal="left" data-reveal-sync="">
                  <div className="neon-card neon-glow bg-surface border border-border-custom rounded-card p-6 md:p-8 space-y-4">
                    <div className="flex items-center justify-between border-b border-border-custom pb-3">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-text-muted">
                        Step {idx + 1} of the pipeline
                      </span>
                      <Icon className="w-4 h-4 text-accent" />
                    </div>
                    <div className="space-y-3">
                      {cap.points.map((point, i) => (
                        <div
                          key={point}
                          data-reveal="up"
                          className="flex items-center gap-3 bg-background border border-border-custom rounded-badge px-4 py-3"
                        >
                          <span className="font-display font-bold text-accent text-sm">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <span className="text-xs text-text-primary">{point}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                      You review and approve this stage before the next one begins.
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* TEMPLATES */}
      <section id="templates" className="border-t border-border-custom py-24">
        <div className="max-w-7xl mx-auto px-6 space-y-14">
          <div className="max-w-xl space-y-3" data-reveal="left">
            <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
              Templates
            </span>
            <h2 className="font-display text-3xl font-bold text-text-primary">
              Start from a format that already works
            </h2>
            <p className="text-sm text-text-muted leading-relaxed">
              Pick a template and {PRODUCT.name} loads its structure — the opening, the
              pacing, the way the story lands. Change the story; keep the shape.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {TEMPLATES.map((template, tIdx) => (
              <div
                key={template.slug}
                data-reveal={tIdx % 2 === 0 ? 'left' : 'right'}
                className="neon-card neon-glow group bg-surface border border-border-custom rounded-card overflow-hidden flex flex-col hover:border-accent/50 transition-colors"
              >
                <div className={`h-28 bg-gradient-to-br ${template.gradient} relative overflow-hidden`}>
                  <TemplatePreviewVideo src={template.video} />
                  <span className="absolute bottom-3 left-4 z-10 text-[10px] font-mono uppercase tracking-wider text-white/90 bg-black/30 px-2 py-1 rounded-badge">
                    {template.format}
                  </span>
                </div>
                <div className="p-6 space-y-3 flex flex-col flex-1">
                  <h3 data-reveal="up" className="font-display font-semibold text-base text-text-primary">
                    {template.name}
                  </h3>
                  <p data-reveal="up" className="text-xs text-text-muted leading-relaxed flex-1">
                    {template.description}
                  </p>
                  <Link
                    href={`/story?template=${template.slug}`}
                    data-reveal="up"
                    className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-accent hover:text-text-primary transition-colors pt-1"
                  >
                    <span>Recreate</span>
                    <ArrowRight className="w-3.5 h-3.5 translate-x-0 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STUDIOS */}
      <section id="studios" className="border-t border-border-custom bg-surface/20 py-24">
        <div className="max-w-7xl mx-auto px-6 space-y-14">
          <div className="max-w-xl space-y-3" data-reveal="left">
            <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
              The studios
            </span>
            <h2 className="font-display text-3xl font-bold text-text-primary">
              One workspace, every tool included
            </h2>
            <p className="text-sm text-text-muted leading-relaxed">
              The story pipeline uses the studios together. Each one also works on its
              own, whenever you need just that job done.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STUDIOS.map((studio) => {
              const Icon = studio.icon;
              return (
                <Link
                  key={studio.href}
                  href={studio.href}
                  data-reveal="wipe"
                  className="neon-card neon-glow group bg-surface border border-border-custom p-6 rounded-card space-y-4 hover:border-accent/50 transition-colors flex flex-col"
                >
                  <div data-reveal="up" className="w-10 h-10 rounded-badge bg-accent/5 border border-accent/10 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-accent" />
                  </div>
                  <div data-reveal="up" className="space-y-1.5 flex-1">
                    <h3 className="font-display font-semibold text-sm text-text-primary">
                      {studio.name}
                    </h3>
                    <p className="text-xs text-text-muted leading-relaxed">{studio.description}</p>
                  </div>
                  <span data-reveal="up" className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-text-muted group-hover:text-accent transition-colors">
                    Open studio
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="border-t border-border-custom py-24">
        <div className="max-w-7xl mx-auto px-6 space-y-14">
          <div className="max-w-xl space-y-3" data-reveal="left">
            <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
              How it works
            </span>
            <h2 className="font-display text-3xl font-bold text-text-primary">
              Idea in. Finished video out.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((step, idx) => (
              <div key={step.title} data-reveal="wipe" className="neon-card neon-glow bg-surface border border-border-custom rounded-card p-6 space-y-4">
                <span data-reveal="up" className="font-display text-4xl font-bold text-accent/80 block">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <h3 data-reveal="up" className="font-display font-semibold text-base text-text-primary">{step.title}</h3>
                <p data-reveal="up" className="text-xs text-text-muted leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>

          <div className="neon-card neon-glow bg-surface border border-border-custom rounded-card p-8 md:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6" data-reveal="wipe">
            <div className="space-y-2" data-reveal="up">
              <h3 className="font-display text-2xl font-bold text-text-primary">
                Your first story is one sentence away
              </h3>
              <p className="text-sm text-text-muted leading-relaxed max-w-lg">
                Create a free account, describe an idea, and see the script and storyboard
                take shape before you spend anything on renders.
              </p>
            </div>
            <Link
              href="/register"
              data-reveal="up"
              className="neon-btn bg-accent hover:bg-accent-hover text-white text-xs font-mono uppercase tracking-wider px-6 py-3.5 rounded-badge transition-colors flex items-center gap-2 shrink-0"
            >
              <span>Start creating</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-border-custom bg-surface/20 py-24">
        <div className="max-w-3xl mx-auto px-6 space-y-10">
          <div className="space-y-3 text-center" data-reveal="up">
            <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
              Questions
            </span>
            <h2 className="font-display text-3xl font-bold text-text-primary">
              Before you start
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const open = openFaq === idx;
              return (
                <div key={faq.q} data-reveal="wipe" className="neon-card neon-glow bg-surface border border-border-custom rounded-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    aria-expanded={open}
                    className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left cursor-pointer"
                  >
                    <span className="font-display font-semibold text-sm text-text-primary">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-accent shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {open && (
                    <div className="px-6 pb-5">
                      <p className="text-sm text-text-muted leading-relaxed">{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer-shell glow-bg border-t border-border-custom bg-surface py-16 text-xs text-text-muted mt-auto">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-4 gap-12 pb-10">
          <div className="space-y-4">
            <div className="logo-chip logo-shine">
              <img src="/brand/zreela-lockup-plain.png" alt="Zreela" className="logo-animated h-8 w-auto" />
            </div>
            <p className="leading-relaxed max-w-xs">
              {PRODUCT.tagline}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-wider">{PRODUCT.parent}</p>
          </div>

          <div className="space-y-3 font-mono">
            <span className="text-[10px] text-text-primary uppercase tracking-widest font-bold block">Product</span>
            <ul className="space-y-2">
              <li><a href="#templates" className="nav-link">Templates</a></li>
              <li><a href="#how-it-works" className="nav-link">How it works</a></li>
              <li><Link href="/pricing" className="nav-link">Pricing</Link></li>
              <li><Link href="/register" className="nav-link">Start creating</Link></li>
            </ul>
          </div>

          <div className="space-y-3 font-mono">
            <span className="text-[10px] text-text-primary uppercase tracking-widest font-bold block">Studios</span>
            <ul className="space-y-2">
              {STUDIOS.slice(0, 5).map((studio) => (
                <li key={studio.href}>
                  <Link href={studio.href} className="nav-link">
                    {studio.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 font-mono">
            <span className="text-[10px] text-text-primary uppercase tracking-widest font-bold block">Company</span>
            <ul className="space-y-2">
              <li><Link href="/about" className="nav-link">About</Link></li>
              <li><Link href="/privacy" className="nav-link">Privacy</Link></li>
              <li><Link href="/terms" className="nav-link">Terms</Link></li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6 pt-8 border-t border-border-custom/50 flex justify-center text-center text-[10px] font-mono uppercase tracking-wider">
          <span>© 2026 {PRODUCT.name}. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
}
