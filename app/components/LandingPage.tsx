"use client";

import Link from "next/link";
import {
     ArrowRight,
     Bell,
     Clock3,
     ShieldCheck,
     Zap,
} from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

interface LandingPageProps {
     session: { userId: string; pubkey: string } | null;
}

const features = [
     {
          icon: ShieldCheck,
          title: "Keep control of your funds",
          description:
               "Payments are sent through your connected wallet. Sallty never holds your Bitcoin or private keys.",
     },
     {
          icon: Clock3,
          title: "Set a schedule once",
          description:
               "Choose a recurring schedule for payroll, grants, or other Lightning payments.",
     },
     {
          icon: Bell,
          title: "Stay informed",
          description:
               "See payment results and receive alerts when a scheduled payment needs attention.",
     },
];

const steps = [
     {
          number: "01",
          title: "Connect a wallet",
          description: "Sign in with Nostr and connect a supported Lightning wallet.",
     },
     {
          number: "02",
          title: "Add recipients",
          description: "Enter Lightning addresses and set the amount and schedule.",
     },
     {
          number: "03",
          title: "Review payments",
          description: "Sallty runs the schedule and keeps you updated on each payment.",
     },
];

const faqs = [
     {
          question: "Does Sallty hold my Bitcoin?",
          answer:
               "No. Sallty does not custody your Bitcoin or private keys. Payments are initiated through the wallet you connect, and you remain in control of that wallet.",
     },
     {
          question: "Which wallets can I connect?",
          answer:
               "You can connect Nostr Wallet Connect (NIP-47) wallets, or connect directly using LNbits or Blink.",
     },
     {
          question: "What happens if a payment fails?",
          answer:
               "You can review the payment result and receive an alert. Failed recipients can be retried without repeating successful payments.",
     },
];

export function LandingPage({ session }: LandingPageProps) {
     const destination = session ? "/dashboard" : "/login";
     const actionLabel = session ? "Open dashboard" : "Get started";

     return (
          <div className="min-h-screen flex flex-col bg-base-100 text-base-content">
               <header className="border-b border-base-content/10">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                         <Link href="/" className="flex items-center gap-2.5 font-bold text-lg">
                              <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-content">
                                   <Zap size={19} aria-hidden="true" />
                              </span>
                              <span>Sallty</span>
                         </Link>

                         <nav aria-label="Main navigation" className="hidden items-center gap-7 text-sm text-base-content/70 sm:flex">
                              <a className="hover:text-base-content" href="#features">Features</a>
                              <a className="hover:text-base-content" href="#how-it-works">How it works</a>
                              <a className="hover:text-base-content" href="#faq">FAQ</a>
                         </nav>

                         <div className="flex items-center gap-2">
                              <ThemeToggle />
                              <Link href={destination} className="btn btn-primary btn-sm rounded-lg px-4">
                                   {session ? "Dashboard" : "Sign in"}
                              </Link>
                         </div>
                    </div>
               </header>

               <main className="flex-1">
                    <section className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6 sm:py-32">
                         <div>
                              <p className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-primary">
                                   <ShieldCheck size={17} aria-hidden="true" />
                                   Non-custodial Lightning payments
                              </p>
                              <h1 className="text-balance text-4xl font-bold leading-tight sm:text-5xl">
                                   Lightning payouts, without the busywork.
                              </h1>
                              <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg leading-8 text-base-content/70">
                                   Schedule recurring payments to multiple recipients while your funds stay in your own wallet.
                              </p>
                              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                                   <Link href={destination} className="btn btn-primary rounded-lg px-6">
                                        {actionLabel}
                                        <ArrowRight size={17} aria-hidden="true" />
                                   </Link>
                                   <a href="#how-it-works" className="btn btn-ghost rounded-lg border border-base-content/15 px-6">
                                        See how it works
                                   </a>
                              </div>
                              <p className="mt-5 text-sm text-base-content/60">
                                   Works with NWC, LNbits, and Blink.
                              </p>
                         </div>
                    </section>

                    <section id="features" className="border-y border-base-content/10 bg-base-200/30">
                         <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                              <div className="max-w-2xl">
                                   <h2 className="text-balance text-3xl font-bold sm:text-4xl">
                                        Everything you need for recurring payouts
                                   </h2>
                                   <p className="mt-4 text-pretty leading-7 text-base-content/70">
                                        A straightforward way to manage scheduled Lightning payments.
                                   </p>
                              </div>
                              <div className="mt-10 grid gap-8 md:grid-cols-3">
                                   {features.map(({ icon: Icon, title, description }) => (
                                        <article key={title} className="border-t border-base-content/15 pt-5">
                                             <Icon className="size-5 text-primary" aria-hidden="true" />
                                             <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                                             <p className="mt-2 text-pretty text-sm leading-6 text-base-content/70">
                                                  {description}
                                             </p>
                                        </article>
                                   ))}
                              </div>
                         </div>
                    </section>

                    <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                         <h2 className="text-balance text-3xl font-bold sm:text-4xl">How it works</h2>
                         <div className="mt-9 grid gap-8 md:grid-cols-3">
                              {steps.map((step) => (
                                   <article key={step.number} className="flex gap-4">
                                        <span className="pt-0.5 font-mono text-sm tabular-nums text-primary">
                                             {step.number}
                                        </span>
                                        <div>
                                             <h3 className="font-semibold">{step.title}</h3>
                                             <p className="mt-2 text-pretty text-sm leading-6 text-base-content/70">
                                                  {step.description}
                                             </p>
                                        </div>
                                   </article>
                              ))}
                         </div>
                    </section>

                    <section id="faq" className="border-t border-base-content/10 bg-base-200/30">
                         <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
                              <h2 className="text-balance text-3xl font-bold sm:text-4xl">
                                   Frequently asked questions
                              </h2>
                              <div className="mt-8 divide-y divide-base-content/10 border-y border-base-content/10">
                                   {faqs.map((faq) => (
                                        <details key={faq.question} className="group py-5">
                                             <summary className="cursor-pointer font-semibold marker:text-primary">
                                                  {faq.question}
                                             </summary>
                                             <p className="mt-3 max-w-2xl text-pretty text-sm leading-6 text-base-content/70">
                                                  {faq.answer}
                                             </p>
                                        </details>
                                   ))}
                              </div>
                         </div>
                    </section>
               </main>

               <footer className="border-t border-base-content/10">
                    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-base-content/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                         <p className="font-semibold text-base-content">Sallty</p>
                         <p>Lightning payouts with you in control.</p>
                    </div>
               </footer>
          </div>
     );
}
