import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';

export type LandingHubKey = 'money' | 'home_ops' | 'market' | 'family' | 'community';

interface LandingHeroBannerProps {
  hub: LandingHubKey;
  onBackHome: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

const LANDING_CONTENT: Record<
  LandingHubKey,
  {
    kicker: string;
    title: string;
    description: string;
    highlights: string[];
    primaryCta: string;
  }
> = {
  money: {
    kicker: 'UK Household Savings, Benefits & Rights',
    title: 'Keep more of your income and claim every UK entitlement you qualify for.',
    description:
      'Compare homeowner and tenant savings plans, calculate statutory redundancy pay and New Style JSA if you lose work, draft UK Consumer Rights Act letters, and redeem verified local vouchers.',
    highlights: [
      '15 UK government grants & job-loss support schemes with direct eligibility guides',
      'Interactive Statutory Redundancy Pay & New Style JSA estimator',
      'Sign in to save personal bills, unlock custom checklists, and track Stripe memberships',
    ],
    primaryCta: 'Create Free Savings Account',
  },
  home_ops: {
    kicker: 'Home Protection, Calendar & Local Safety',
    title: 'Never miss a warranty expiry, UK fine deadline, or essential home service.',
    description:
      'Keep appliance warranties, Gas Safe boiler services, council parking notices, MOT reminders, and verified local neighbourhood safety alerts organised in one calm place.',
    highlights: [
      'Mobile warranty scanner with automatic pre-expiry dispatch to local traders',
      'UK PCN, ULEZ, and MOT deadline tracker with early-discount alerts',
      'Sign in to unlock your personal interactive monthly Digital Home Calendar',
    ],
    primaryCta: 'Unlock Personal Home Calendar',
  },
  market: {
    kicker: 'Direct Local Marketplace & Vetted Specialists',
    title: 'Buy or sell cars and homes locally — and hire trusted neighbourhood traders.',
    description:
      'Explore multi-photo property and vehicle galleries listed directly by local households alongside vetted Gas Safe, electrical, plumbing, and garden specialists.',
    highlights: [
      'Direct WhatsApp enquiries with verified homeowners and sellers',
      'Vetted local tradespeople with transparent pricing guides and ratings',
      'Register as a Home Member or Local Trader to list properties, cars, or services',
    ],
    primaryCta: 'Register to List or Book',
  },
  family: {
    kicker: 'Family Planning, Kids Rewards & UK Travel',
    title: 'Organise school milestones, household routines, and affordable UK family getaways.',
    description:
      'Motivate children with points for homework, chores, clubs, and school achievements while discovering practical UK family weekend trips and local community events.',
    highlights: [
      'Structured kids’ points & rewards ledger for tasks, homework, and school results',
      'Curated UK family travel ideas with practical money-saving tips',
      'Sign in to sync family dates directly with your Digital Home Calendar',
    ],
    primaryCta: 'Create Family Hub Account',
  },
  community: {
    kicker: 'People Next Door, Discussions & UK Guides',
    title: 'Build trusted connections on your street and read verified UK home guides.',
    description:
      'Connect with neighbours next door, coordinate via WhatsApp, join local discussion threads, and explore SEO-indexed UK homeowner, tenant, and local area guides.',
    highlights: [
      'Invite-and-accept People Next Door social network for your postcode',
      'Practical local discussions and real tradesperson recommendations',
      'Sign in to message neighbours, post threads, and use the WhatsApp Hub',
    ],
    primaryCta: 'Join Your Neighbourhood',
  },
};

export function LandingHeroBanner({
  hub,
  onBackHome,
  onOpenLogin,
  onOpenRegister,
}: LandingHeroBannerProps) {
  const copy = LANDING_CONTENT[hub];

  return (
    <section id={`landing-hero-${hub}`} className="landing-hero" aria-label={`${copy.kicker} landing introduction`}>
      <div>
        <div style={{ marginBottom: 14 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'rgba(245, 242, 235, 0.72)', padding: '2px 0' }}
            onClick={onBackHome}
          >
            <ArrowLeft size={13} /> Home Page
          </button>
        </div>
        <div className="landing-hero-kicker">{copy.kicker}</div>
        <h1 className="landing-hero-title">{copy.title}</h1>
        <p className="landing-hero-desc">{copy.description}</p>
        <div className="hero-actions-row" style={{ marginTop: 20 }}>
          <button type="button" className="btn landing-cta-dark" onClick={onOpenRegister}>
            {copy.primaryCta} <ArrowRight size={15} />
          </button>
          <button type="button" className="btn landing-cta-ghost" onClick={onOpenLogin}>
            Sign In to Workspace
          </button>
        </div>
      </div>

      <div className="landing-hero-highlights">
        <div style={{ fontSize: '0.69rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.13em', color: '#d7b47c', marginBottom: 4 }}>
          Included on This Page
        </div>
        {copy.highlights.map((item) => (
          <div key={item} className="landing-highlight-row">
            <CheckCircle2 size={15} color="#9be8bd" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
