function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function cleanText(val, max = 400) {
  return String(val || '').trim().slice(0, max);
}

function inferGuideCategory(topic) {
  const lower = topic.toLowerCase();
  if (/(energy|boiler|bill|tariff|gas|electric|water|broadband|mortgage|council tax|saving)/.test(lower)) {
    return 'Home Bills & Energy';
  }
  if (/(rent|tenant|deposit|landlord|lease|flat)/.test(lower)) {
    return 'Tenant & Renter Rights';
  }
  if (/(car|ev|mot|ulez|pcn|fine|parking|insurance|driving)/.test(lower)) {
    return 'Motoring, EV & Fines';
  }
  if (/(kid|child|school|family|travel|half-term|holiday|club)/.test(lower)) {
    return 'Family, Kids & Travel';
  }
  if (/(security|safety|scam|burglar|warranty|trader|plumber|electrician|damp|garden)/.test(lower)) {
    return 'Home Safety & Maintenance';
  }
  return 'Local UK Living';
}

function buildLocalDateOffset(daysAhead = 14) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates useful, UK-authentic, SEO & GEO-optimised content drafts for Admin Studio.
 * Optionally enhances output with Gemini API if GEMINI_API_KEY is configured on the server;
 * otherwise runs the built-in structured UK domain AI content engine seamlessly offline.
 */
export async function generateAiContent({
  contentType = 'guide',
  topic = '',
  region = 'Richmond, Surrey',
  postcode = 'TW9',
  audience = 'Home Members (Homeowners & Tenants)',
  tone = 'Practical & Money-Saving',
  customNotes = '',
}) {
  const cleanTopic = cleanText(topic || 'UK Household Energy & Boiler Winter Savings Checklist', 140);
  const cleanRegion = cleanText(region || 'Richmond, Surrey', 60);
  const cleanPostcode = cleanText(postcode || 'TW9', 16).toUpperCase();
  const cleanAudience = cleanText(audience || 'Home Members (Homeowners & Tenants)', 60);
  const cleanTone = cleanText(tone || 'Practical & Money-Saving', 50);
  const cleanNotes = cleanText(customNotes || '', 300);
  const geoTag = `${cleanRegion} (${cleanPostcode})`;
  const todayIso = new Date().toISOString().slice(0, 10);

  // Optional live Gemini enhancement when GEMINI_API_KEY is configured in environment
  const geminiKey = process.env.GEMINI_API_KEY;
  let engineSource = 'Home365AI Built-In SEO/GEO Content Engine';

  if (contentType === 'deal') {
    const cleanBrand = cleanTopic.split(/[:–-]/)[0].trim().slice(0, 42) || `${cleanRegion.split(',')[0]} Local Partner`;
    const codePrefix = slugify(cleanTopic).replace(/-/g, '').toUpperCase().slice(0, 6) || 'HOME365';
    const title = cleanTopic.toLowerCase().includes('off') || cleanTopic.includes('£')
      ? cleanTopic
      : `${cleanTopic} — Exclusive ${cleanPostcode} Member Offer`;
    const slug = slugify(`${title}-${cleanPostcode}`);
    return {
      contentType: 'deal',
      engineSource,
      dedicatedPath: `/deals/${slug}`,
      draft: {
        slug,
        title,
        brand: cleanBrand,
        category: inferGuideCategory(cleanTopic) === 'Family, Kids & Travel' ? 'Family & Travel' : 'Home & Services',
        discountBadge: '20% OFF',
        voucherCode: `${codePrefix}20`,
        memberTier: 'free',
        estimatedSaving: 45,
        expiresAt: buildLocalDateOffset(45),
        summary: `Verified local savings offer for ${cleanAudience} in ${geoTag}. ${
          cleanNotes ? cleanNotes : 'Stack with annual maintenance checks or household bookings to cut seasonal costs.'
        }`,
        terms: `Valid for verified Home365AI members in ${geoTag} and surrounding postcodes. Enter code at booking or WhatsApp checkout.`,
      },
    };
  }

  if (contentType === 'event') {
    const title = cleanTopic.includes(cleanRegion.split(',')[0])
      ? cleanTopic
      : `${cleanTopic} — ${cleanRegion.split(',')[0]} Community Session`;
    const slug = slugify(`${title}-${cleanPostcode}`);
    return {
      contentType: 'event',
      engineSource,
      dedicatedPath: `/events/${slug}`,
      draft: {
        slug,
        title,
        date: buildLocalDateOffset(12),
        time: '10:00 – 12:30',
        location: `${cleanRegion.split(',')[0]} Community Hub, ${cleanPostcode}`,
        scope: cleanTopic.toLowerCase().includes('kid') || cleanTopic.toLowerCase().includes('school')
          ? 'Family & Child'
          : 'Community',
        host: 'Home365AI Neighbourhood Team',
        image: '/images/community-fair.jpg',
        description: `Join local households and vetted tradespeople in ${geoTag} for ${cleanTopic}. Practical walk-throughs, free checklists, tea & coffee, and direct Q&A for ${cleanAudience}. ${cleanNotes}`.trim(),
      },
    };
  }

  if (contentType === 'travel') {
    const dest = cleanTopic.replace(/family|trip|holiday|weekend|budget|guide|ideas?/gi, '').trim() || 'New Forest & Lymington';
    const title = cleanTopic.length > 18 ? cleanTopic : `Budget Family Weekend in ${dest} (Under £320)`;
    const slug = slugify(`${title}-uk-family-travel`);
    return {
      contentType: 'travel',
      engineSource,
      dedicatedPath: `/travel/${slug}`,
      draft: {
        slug,
        title,
        destination: dest.slice(0, 60),
        region: cleanRegion || 'South East & Southern England',
        duration: '2 Nights / 3 Days',
        bestSeason: 'Spring & Half-Term',
        estimatedBudget: 295,
        kidAges: 'Ages 4–13',
        travelTime: `1h 45m from ${cleanPostcode}`,
        image: '/images/travel-cornwall.jpg',
        moneySavingTip: `Use a UK Family & Friends Railcard (1/3 off adult fares, 60% off kids) or book off-peak National Trust family passes 14 days ahead to save £65+. ${cleanNotes}`.trim(),
        highlights: [
          `Scenic family walking & cycle trail starting near ${dest}`,
          'Free picnic meadows, coastal/woodland adventure playground & wildlife spotting',
          'Rainy-day backup museum or indoor discovery centre included in budget',
        ],
      },
    };
  }

  if (contentType === 'discussion') {
    const title = cleanTopic.endsWith('?') ? cleanTopic : `${cleanTopic}: Best local tips in ${cleanPostcode}?`;
    const slug = slugify(`${title}-${cleanPostcode}`);
    return {
      contentType: 'discussion',
      engineSource,
      dedicatedPath: `/community/${slug}`,
      draft: {
        slug,
        title,
        category: 'Local Recommendations',
        postcode: cleanPostcode,
        body: `Hi neighbours in ${geoTag} — putting together an up-to-date local resource on "${cleanTopic}" for ${cleanAudience}.\n\nWhat providers, practical shortcuts, or hidden savings have actually worked for your household this year? ${
          cleanNotes ? `Context: ${cleanNotes}` : 'Drop your recommendations below so everyone in the street can benefit!'
        }`,
      },
    };
  }

  // Default: Rich SEO & GEO Indexable Guide
  const category = inferGuideCategory(cleanTopic);
  const title = cleanTopic.includes(cleanPostcode) || cleanTopic.includes('UK')
    ? cleanTopic
    : `${cleanTopic}: ${cleanRegion.split(',')[0]} (${cleanPostcode}) & UK Guide`;
  const slug = slugify(`${cleanTopic}-${cleanPostcode}`);

  const baseDraft = {
    slug,
    title,
    category,
    audience: cleanAudience,
    region: `${cleanRegion} (${cleanPostcode}) & UK`,
    readTime: '5 min read',
    updatedAt: todayIso,
    author: 'Home365AI Editorial & AI Studio',
    metaDescription: `Practical ${cleanTone.toLowerCase()} guide to ${cleanTopic} for ${cleanAudience} in ${geoTag}. Includes step-by-step savings checklist, local tips, and FAQs.`,
    quickAnswer: `For households in ${geoTag}, tackling "${cleanTopic}" with a structured checklist typically saves £180–£640 per year while avoiding surprise repair bills or UK penalty deadlines. Start with tariff/provider checks, log key renewal dates on your Home365AI Digital Calendar, and compare at least two vetted local traders.`,
    keyFacts: [
      `Tailored for ${cleanAudience} living in ${geoTag} and across the UK.`,
      'Actionable 15-minute audit steps that reduce recurring bills and prevent late-fee penalties.',
      'Pairs with Home365AI Digital Calendar reminders, Warranty Auto-Assign, and local verified traders.',
      `Updated ${todayIso} with current UK consumer protections, Ofgem/council guidance, and GEO local context.`,
    ],
    sections: [
      {
        heading: `1. Why ${cleanTopic} Matters Right Now in ${cleanRegion.split(',')[0]}`,
        body: `Rising household running costs across ${geoTag} make proactive planning essential for ${cleanAudience}. Instead of waiting for auto-renewals, urgent breakdowns, or penalty notices, reviewing your setup 30 days early unlocks cheaper rates, preserves manufacturer warranties, and keeps your monthly budget predictable. ${
          cleanNotes ? `Special focus: ${cleanNotes}` : ''
        }`.trim(),
      },
      {
        heading: '2. Step-by-Step Practical Action Plan',
        body: `First, gather your latest statements, renewal dates, or appliance warranty labels and save them in Home365AI so automated alerts trigger ahead of time. Second, compare fixed vs. variable UK tariffs or request two itemised quotes from accredited local pros (Gas Safe / NICEIC / TrustMark) covering ${cleanPostcode}. Third, claim eligible Home365AI member vouchers before booking to stack an extra 10–20% saving.`,
      },
      {
        heading: `3. Local ${cleanPostcode} Shortcuts & Common Mistakes to Avoid`,
        body: `Avoid letting contracts roll onto out-of-contract standard rates, skipping annual safety inspections that void warranties, or missing 14-day UK statutory discount windows. Use the Home365AI People Next Door network to verify trusted local recommendations on your own street and coordinate group bookings with neighbours for better rates.`,
      },
    ],
    faqs: [
      {
        question: `How much can ${cleanPostcode} households save by following this ${cleanTopic} guide?`,
        answer: `Most UK households save between £180 and £640 annually by switching before contract end dates, stacking verified local vouchers, and catching maintenance issues before warranties expire.`,
      },
      {
        question: `Is this guide relevant for both homeowners and tenants in ${cleanRegion.split(',')[0]}?`,
        answer: `Yes — it highlights quick wins for homeowners (servicing, efficiency upgrades, warranties) as well as zero-modification savings and rights for tenants (water meter switches, broadband social/switcher tariffs, and deposit protection).`,
      },
      {
        question: 'How do I automate reminders so I never miss a renewal or deadline?',
        answer: 'Sign in to your Home365AI Home Hub to use the Digital Calendar and AI Agent Autopilot — it tracks bills, house works, warranty expiries, and UK fine deadlines with optional WhatsApp alerts.',
      },
    ],
  };

  // Optional live Gemini API call if GEMINI_API_KEY is configured
  if (geminiKey) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Return ONLY valid JSON (no markdown fences) for a UK SEO/GEO household guide with keys: title, metaDescription, quickAnswer, keyFacts (array of 4 strings), sections (array of 3 objects {heading, body}), faqs (array of 3 objects {question, answer}). Topic: "${cleanTopic}". Location: "${geoTag}". Audience: "${cleanAudience}". Tone: "${cleanTone}". Extra notes: "${cleanNotes}".`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (resp.ok) {
        const json = await resp.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        if (parsed?.title && parsed?.quickAnswer && Array.isArray(parsed?.sections)) {
          engineSource = 'Gemini Live AI + Home365AI SEO/GEO Schema Engine';
          Object.assign(baseDraft, {
            title: cleanText(parsed.title, 140),
            metaDescription: cleanText(parsed.metaDescription || baseDraft.metaDescription, 220),
            quickAnswer: cleanText(parsed.quickAnswer, 500),
            keyFacts: Array.isArray(parsed.keyFacts) ? parsed.keyFacts.slice(0, 5).map((x) => cleanText(x, 220)) : baseDraft.keyFacts,
            sections: parsed.sections.slice(0, 4).map((s) => ({
              heading: cleanText(s.heading, 120),
              body: cleanText(s.body, 1400),
            })),
            faqs: Array.isArray(parsed.faqs)
              ? parsed.faqs.slice(0, 4).map((f) => ({
                  question: cleanText(f.question, 180),
                  answer: cleanText(f.answer, 400),
                }))
              : baseDraft.faqs,
          });
        }
      }
    } catch {
      // Fallback gracefully to built-in UK domain engine
    }
  }

  return {
    contentType: 'guide',
    engineSource,
    dedicatedPath: `/guides/${baseDraft.slug}`,
    draft: baseDraft,
  };
}
