import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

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
    image: string;
    imageAlt: string;
  }
> = {
  money: {
    kicker: 'UK Household Savings, Benefits & Rights',
    title: 'Keep more of your income and claim every UK entitlement you qualify for.',
    description:
      'Compare homeowner and tenant savings plans, calculate statutory redundancy pay and New Style JSA if you lose work, draft UK Consumer Rights Act letters, and redeem verified local vouchers.',
    highlights: [
      '15 UK government & job-loss schemes',
      'Statutory Redundancy & JSA estimator',
      'UK Consumer Rights claim letter drafter',
    ],
    primaryCta: 'Create Free Savings Account',
    image: '/images/house-kitchen.jpg',
    imageAlt: 'Bright contemporary British home kitchen interior',
  },
  home_ops: {
    kicker: 'Home Protection, Calendar & Local Safety',
    title: 'Never miss a warranty expiry, UK fine deadline, or essential home service.',
    description:
      'Keep appliance warranties, Gas Safe boiler services, council parking notices, MOT reminders, and verified local neighbourhood safety alerts organised in one calm place.',
    highlights: [
      'Mobile warranty scanner & trader dispatch',
      'UK PCN, ULEZ & MOT deadline watch',
      'Interactive monthly Digital Home Calendar',
    ],
    primaryCta: 'Unlock Personal Home Calendar',
    image: '/images/service-plumber.jpg',
    imageAlt: 'Accredited British heating and home maintenance specialist',
  },
  market: {
    kicker: 'Direct Local Marketplace & Vetted Specialists',
    title: 'Buy or sell cars and homes locally — and hire trusted neighbourhood traders.',
    description:
      'Explore multi-photo property and vehicle galleries listed directly by local households alongside vetted Gas Safe, electrical, plumbing, and garden specialists.',
    highlights: [
      'Direct WhatsApp household enquiries',
      'Multi-photo vehicle & property galleries',
      'Vetted local specialists with transparent rates',
    ],
    primaryCta: 'Register to List or Book',
    image: '/images/house-modern.jpg',
    imageAlt: 'Architectural contemporary detached British family residence',
  },
  family: {
    kicker: 'Family Planning, Kids Rewards & UK Travel',
    title: 'Organise school milestones, household routines, and affordable UK family getaways.',
    description:
      'Motivate children with points for homework, chores, clubs, and school achievements while discovering practical UK family weekend trips and local community events.',
    highlights: [
      'Kids’ tasks, school results & rewards',
      'Curated UK family travel & railcard tips',
      'Shared school & local diary sync',
    ],
    primaryCta: 'Create Family Hub Account',
    image: '/images/travel-cornwall.jpg',
    imageAlt: 'Scenic Cornwall coastal landscape for UK family travel',
  },
  community: {
    kicker: 'People Next Door, Discussions & UK Guides',
    title: 'Build trusted connections on your street and read verified UK home guides.',
    description:
      'Connect with neighbours next door, coordinate via WhatsApp, join local discussion threads, and explore SEO-indexed UK homeowner, tenant, and local area guides.',
    highlights: [
      'Postcode-based People Next Door network',
      'Local trader advice & neighbourhood board',
      'Indexed UK homeowner & tenant guides',
    ],
    primaryCta: 'Join Your Neighbourhood',
    image: '/images/community-fair.jpg',
    imageAlt: 'Sunny British neighbourhood garden gathering in Richmond',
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
      <div className="landing-hero-copy">
        <div>
          <button
            type="button"
            className="hero-inline-link"
            style={{ fontSize: '0.76rem', letterSpacing: '0.04em', textTransform: 'uppercase' }}
            onClick={onBackHome}
          >
            <ArrowLeft size={12} /> Home Page
          </button>
        </div>

        <div className="landing-hero-kicker">{copy.kicker}</div>
        <h1 className="landing-hero-title">{copy.title}</h1>
        <p className="landing-hero-desc">{copy.description}</p>

        <div className="hero-actions-row" style={{ marginTop: 6 }}>
          <button type="button" className="btn btn-primary" onClick={onOpenRegister}>
            {copy.primaryCta} <ArrowRight size={14} />
          </button>
          <button type="button" className="btn btn-secondary" onClick={onOpenLogin}>
            Sign In to Workspace
          </button>
        </div>

        <div className="landing-hero-points">
          {copy.highlights.map((item) => (
            <span key={item} className="landing-hero-point">
              <Check size={13} color="var(--brand)" /> {item}
            </span>
          ))}
        </div>
      </div>

      <div className="landing-hero-media">
        <img src={copy.image} alt={copy.imageAlt} />
      </div>
    </section>
  );
}
