import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckSquare, Shield } from 'lucide-react';

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FD] px-4 py-10 text-[#1A1F2C]">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/sign-in"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F65F6] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to My Work Planner</span>
          </Link>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#7E8B9B]">
            <Shield className="h-4 w-4 text-[#2F65F6]" />
            <span>Privacy Policy</span>
          </div>
        </div>

        <article className="rounded-[28px] border border-white/80 bg-white/95 p-7 sm:p-10 shadow-[0_12px_32px_rgba(25,45,100,0.06)] space-y-6">
          <header className="flex items-center gap-3 border-b border-[#E9ECF5] pb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2F65F6] text-white shadow-sm">
              <CheckSquare className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1A1F2C]">
                My Work Planner — Privacy Policy
              </h1>
              <p className="text-xs text-[#7E8B9B]">
                Last updated: December 1, 2026
              </p>
            </div>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-[#475467]">
            <h2 className="text-base font-bold text-[#1A1F2C]">1. Overview</h2>
            <p>
              My Work Planner is a personal task planning, time tracking, and project workspace application.
              We only access external Google account data when you explicitly connect Google Calendar in
              your workspace Settings.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#475467]">
            <h2 className="text-base font-bold text-[#1A1F2C]">2. Google User Data Accessed</h2>
            <p>When you authorize the optional Google Calendar integration, the app requests only:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <code className="rounded bg-[#F4F7FD] px-1.5 py-0.5 text-xs">
                  https://www.googleapis.com/auth/userinfo.email
                </code>{' '}
                — used solely to display which Google account is connected inside Settings.
              </li>
              <li>
                <code className="rounded bg-[#F4F7FD] px-1.5 py-0.5 text-xs">
                  https://www.googleapis.com/auth/calendar.events
                </code>{' '}
                — used strictly for one-way synchronization (<strong className="text-[#1A1F2C]">My Work Planner → Google Calendar</strong>)
                to create, update, or remove calendar events corresponding to your scheduled tasks.
              </li>
            </ul>
            <p>
              My Work Planner does not sell Google user data, use it for advertising, or use Google
              Workspace API data to train generalized AI/ML models.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#475467]">
            <h2 className="text-base font-bold text-[#1A1F2C]">
              3. Token Storage, Encryption &amp; Sync Mappings
            </h2>
            <p>
              OAuth access tokens and refresh tokens are encrypted server-side using AES-GCM encryption in
              our Supabase backend and are stored in a restricted server-only table inaccessible from browser
              client requests. Task-to-event identifiers are stored in event mapping records solely to update
              existing events without creating duplicates.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#475467]">
            <h2 className="text-base font-bold text-[#1A1F2C]">
              4. Web Push Notifications
            </h2>
            <p>
              When you opt in to browser Push Notifications, your browser push endpoint and public
              encryption keys (<code className="text-xs">p256dh</code> and{' '}
              <code className="text-xs">auth</code>) are saved per device solely to deliver your
              scheduled task reminder alerts. You can unsubscribe at any time in Settings.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#475467]">
            <h2 className="text-base font-bold text-[#1A1F2C]">
              5. Retention &amp; Disconnection
            </h2>
            <p>
              You may disconnect Google Calendar at any time from Settings → Integrations → Google
              Calendar. Disconnecting attempts token revocation with Google, removes stored OAuth tokens from
              our database, and halts future synchronization. Previously created events remain in your
              Google Calendar unless you remove them there, preserving one-way data ownership.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[#475467]">
            <h2 className="text-base font-bold text-[#1A1F2C]">6. Contact</h2>
            <p>
              For privacy or data-removal inquiries, contact:{' '}
              <a
                href="mailto:ktsujeet1997@gmail.com"
                className="font-semibold text-[#2F65F6] hover:underline"
              >
                ktsujeet1997@gmail.com
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
