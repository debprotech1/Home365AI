import crypto from 'node:crypto';

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createDefaultUsers() {
  return [
    {
      id: 'usr-demo-1',
      name: 'Priya Patel',
      email: 'priya@home365.uk',
      passwordHash: hashPassword('home365demo'),
      householdName: 'The Patel-Morgan Household',
      userType: 'member',
      residencyType: 'homeowner',
      postcode: 'TW9 2AQ',
      town: 'Richmond, Surrey',
      whatsappNumber: '+447700900412',
      membershipTier: 'free',
      billingCycle: 'monthly',
      createdAt: '2026-12-01T09:00:00Z',
    },
    {
      id: 'usr-trader-1',
      name: 'Callum Reid',
      email: 'callum@thamesideheating.uk',
      passwordHash: hashPassword('traderdemo'),
      householdName: 'Thameside Heating & Smart Boilers',
      userType: 'local_trader',
      residencyType: 'homeowner',
      postcode: 'TW9 1DN',
      town: 'Richmond, Surrey',
      whatsappNumber: '+447700900601',
      membershipTier: 'plus',
      billingCycle: 'annual',
      createdAt: '2026-12-02T10:00:00Z',
    },
    {
      id: 'usr-admin-1',
      name: 'Deb Admin',
      email: 'admin@home365.uk',
      passwordHash: hashPassword('admin365demo'),
      householdName: 'Home365AI Administration',
      userType: 'admin',
      residencyType: 'homeowner',
      postcode: 'TW9 2AQ',
      town: 'Richmond, Surrey',
      whatsappNumber: '+447700900999',
      membershipTier: 'family_pro',
      billingCycle: 'annual',
      createdAt: '2026-12-01T08:00:00Z',
    },
  ];
}

export function createDefaultMembershipPlans() {
  return [
    {
      id: 'free',
      name: 'Home365 Free',
      monthlyPrice: 0,
      annualPrice: 0,
      badge: 'Forever Free',
      tagline: 'Essential household bills, local marketplace browsing, and community alerts.',
      features: [
        'Monthly bills ledger & homeowner/tenant savings checklists',
        'Browse Cars & Property galleries and local Home Services',
        'Direct WhatsApp click-to-chat inquiries & templates',
        'Local neighbourhood security alerts & discussion board',
        'Unified household calendar & up to 3 warranty records',
        'Kids points tracker for tasks, homework & school results',
      ],
    },
    {
      id: 'plus',
      name: 'Home365 Plus',
      monthlyPrice: 9.99,
      annualPrice: 95,
      badge: 'Most Popular • Save 20% Yearly',
      tagline: 'Automated warranty dispatch, fine protection alerts, and VIP vouchers.',
      features: [
        'Unlimited Mobile Warranty OCR scans + auto-assign traders 30 days pre-expiry',
        'Automated PCN, ULEZ, MOT, Road Tax & Council Tax fine deadline alerts',
        'Exclusive Plus Vouchers & extra 5–12% cashback on local trades & travel',
        'Priority featured badge on your Car & Property gallery listings',
        'Personalised annual bill-switching concierge & tariff drop notifications',
        'WhatsApp broadcast reminders for family schedules & house works',
      ],
    },
    {
      id: 'family_pro',
      name: 'Home365 Family Pro',
      monthlyPrice: 19.99,
      annualPrice: 189,
      badge: 'Best for Busy Homes & Landlords',
      tagline: 'Multi-member family protection, annual boiler service credit, and priority pros.',
      features: [
        'Everything in Home365 Plus for up to 6 household members / 2 properties',
        '£75/yr annual Gas Safe boiler service credit with vetted local partners',
        'Priority same-day emergency tradesperson dispatch & warranty claim support',
        'Mortgage remortgage & rent renewal comparison dossier',
        'Dedicated kids school achievement portfolio & reward wallet exports',
      ],
    },
  ];
}

export function createDefaultContentGuides() {
  return [
    {
      id: 'guide-1',
      slug: 'uk-homeowner-energy-bill-savings-2027',
      title: 'How UK Homeowners Can Cut Annual Home Energy Bills by £650+ in 2027',
      category: 'Home Bills & Energy',
      audience: 'Homeowners',
      region: 'United Kingdom (England, Wales & Scotland)',
      readTime: '6 min read',
      updatedAt: '2026-12-20',
      author: 'Home365AI Editorial Team',
      metaDescription:
        'Practical UK guide to off-peak smart tariffs, combi boiler flow-temperature tuning, Boiler Upgrade Scheme £7,500 heat pump grants, and loft insulation savings.',
      quickAnswer:
        'UK homeowners can typically save £650–£1,150 per year by combining a 58–60°C combi boiler flow-temperature setting (saving ~8% gas), shifting EV/appliance loads to off-peak smart tariffs (saving £280+/yr), topping up loft insulation to 270mm (£290/yr), and checking £7,500 Boiler Upgrade Scheme grants.',
      keyFacts: [
        'Lowering a combi boiler heating flow temperature to 58–60°C saves ~£115/yr with zero hardware cost.',
        'Overnight EV smart tariffs drop electricity rates to ~7p/kWh vs ~24p/kWh standard variable.',
        'England & Wales homeowners can claim £7,500 off air-source heat pumps via the Boiler Upgrade Scheme.',
      ],
      sections: [
        {
          heading: '1. Zero-Cost Boiler & Smart Tariff Quick Wins',
          body: 'Before spending anything on upgrades, check your combi boiler heating flow dial (not hot water) and set it to 58–60°C so the boiler stays in condensing mode. Pair a SMETS2 smart meter with an off-peak tariff and schedule dishwashers, washing machines, and EV chargers overnight.',
        },
        {
          heading: '2. Grants & Export Tariffs Worth Claiming',
          body: 'Homeowners with EPC ratings C–G should check the Great British Insulation Scheme and the £7,500 Boiler Upgrade Scheme. If you already have solar panels, compare Smart Export Guarantee (SEG) rates annually—moving from a 4p/kWh legacy rate to 15p/kWh adds £200+ every year.',
        },
      ],
      faqs: [
        {
          question: 'Does lowering boiler flow temperature affect hot tap water?',
          answer:
            'No. On combi boilers, the radiator flow temperature is separate from your domestic hot water dial (which should remain at 50–55°C).',
        },
        {
          question: 'Do I need a smart meter for off-peak EV tariffs?',
          answer:
            'Yes, UK suppliers require a communicating SMETS2 smart meter sending half-hourly readings to unlock overnight 7p/kWh windows.',
        },
      ],
    },
    {
      id: 'guide-2',
      slug: 'uk-tenants-guide-cut-rent-bills-water-broadband',
      title: 'UK Tenants’ Playbook: Save £1,400+ Yearly on Rent Renewals, Water & Broadband',
      category: 'Tenants & Renting',
      audience: 'Tenants & Renters',
      region: 'United Kingdom',
      readTime: '5 min read',
      updatedAt: '2026-12-19',
      author: 'Home365AI Editorial Team',
      metaDescription:
        'Actionable UK renters guide covering rent renewal negotiation, free Ofwat water meters, tenancy deposit protection, rolling broadband, and prepayment meter swaps.',
      quickAnswer:
        'UK tenants save an average of £1,200–£1,550 per year by presenting 4 local comparable listings 60 days before rent renewal, requesting a free water meter or assessed flat charge, switching off letting-agent insurance add-ons, and matching broadband contract lengths to tenancy break clauses.',
      keyFacts: [
        'Tenants with a 6+ month tenancy can request a free water meter—or an assessed household charge if a flat cannot fit one.',
        'Switching off key/card prepayment meters to Direct Debit smart tariffs is free under Ofgem rules.',
        'Landlords must protect deposits in TDS, DPS, or MyDeposits within 30 days.',
      ],
      sections: [
        {
          heading: '1. Negotiating Fair Rent Renewals with Data',
          body: 'Landlords value reliable, zero-void tenants. Sixty days before renewal, gather 3–4 similar local flats or houses and politely propose a capped renewal or 18-month lock-in in exchange for guaranteed occupancy.',
        },
        {
          heading: '2. Avoiding Hidden Renter Traps',
          body: 'Watch out for non-refundable monthly zero-deposit fees, overpriced letting-agent contents policies, and 24-month broadband contracts that charge £150+ early exit fees when you move flats.',
        },
      ],
      faqs: [
        {
          question: 'Can my landlord refuse a water meter request?',
          answer:
            'If your fixed-term tenancy is 6 months or longer, landlords generally cannot unreasonably refuse a water meter, and if installation is impractical, the water company must offer an assessed household charge.',
        },
      ],
    },
    {
      id: 'guide-3',
      slug: 'uk-motoring-fines-pcn-ulez-mot-checklist',
      title: 'Avoid £1,000+ UK Motoring Fines: PCN 14-Day Rules, ULEZ Auto-Pay & MOT Deadlines',
      category: 'Motoring & EV',
      audience: 'Homeowners & Tenants',
      region: 'London & United Kingdom',
      readTime: '4 min read',
      updatedAt: '2026-12-18',
      author: 'Home365AI Motoring Desk',
      metaDescription:
        'Complete UK checklist to avoid PCN parking escalations, ULEZ and Dartford Crossing penalties, late MOT fines, and road tax lapses.',
      quickAnswer:
        'Set automated alerts for MOT (up to £1,000 fine), Vehicle Excise Duty (VED), ULEZ/Congestion Charge Auto-Pay, and Dartford Crossing midnight deadlines. Paying or informally appealing a council PCN within 14 days preserves the 50% discount window.',
      keyFacts: [
        'Driving without a valid MOT carries a fine up to £1,000 (and up to £2,500 if dangerous defects exist).',
        'Council Parking PCNs double after 14 days—logging them immediately protects the 50% reduced rate.',
        'Dartford Crossing (Dart Charge) must be paid by midnight the following day to avoid a £70 PCN.',
      ],
      sections: [
        {
          heading: '1. Register Auto-Pay Before Driving Into Clean Air Zones',
          body: 'TfL Auto-Pay covers both ULEZ and the London Congestion Charge automatically with zero daily manual payment risk. Similarly, a pre-funded Dart Charge account prevents surprise £70 postal fines after family road trips.',
        },
      ],
      faqs: [
        {
          question: 'Does an informal appeal pause the 14-day PCN discount?',
          answer:
            'Most UK local councils freeze the 14-day 50% discount period while reviewing an informal challenge submitted within 14 days of issue—always check the notice wording.',
        },
      ],
    },
    {
      id: 'guide-4',
      slug: 'home-appliance-warranty-auto-maintenance-guide',
      title: 'Why Scanning Home Warranties Early Saves £400+ on Boiler & Appliance Repairs',
      category: 'Home Maintenance & Warranties',
      audience: 'Homeowners',
      region: 'United Kingdom',
      readTime: '4 min read',
      updatedAt: '2026-12-21',
      author: 'Home365AI Maintenance Team',
      metaDescription:
        'How keeping digital warranty scans and booking vetted local engineers 30 days before expiry prevents voided boiler warranties and costly breakdown bills.',
      quickAnswer:
        'Most UK boiler and appliance manufacturers require proof of annual servicing and timely fault reporting before warranty expiry. Scanning receipts into a central calendar and auto-assigning a vetted trader 30 days prior preserves multi-year manufacturer warranties worth £400–£1,200.',
      keyFacts: [
        'Missing a single annual Gas Safe boiler service can invalidate a 7- or 10-year manufacturer warranty.',
        'Booking a pre-expiry inspection 30 days early catches worn seals, thermostats, and valves under cover.',
      ],
      sections: [
        {
          heading: '1. Keep Serial Numbers & Proof of Purchase Searchable',
          body: 'Paper receipts fade within 12 months. Scanning model numbers, serial plates, and expiry dates lets you dispatch a vetted Gas Safe or appliance engineer with the exact part details before cover lapses.',
        },
      ],
      faqs: [
        {
          question: 'When should I schedule a pre-expiry warranty inspection?',
          answer:
            'Aim for 30 to 45 days before the warranty end date so any manufacturer parts claim or engineer revisit completes in time.',
        },
      ],
    },
    {
      id: 'guide-5',
      slug: 'uk-family-travel-budget-railcard-childcare-tips',
      title: 'UK Family Travel & Kids Rewards: Cut Holiday Costs by 35% Without Sacrificing Fun',
      category: 'Family, Kids & Education',
      audience: 'Homeowners & Tenants',
      region: 'United Kingdom',
      readTime: '5 min read',
      updatedAt: '2026-12-17',
      author: 'Home365AI Family Desk',
      metaDescription:
        'Smart UK family travel ideas, Family & Friends Railcard savings, National Trust passes, and positive points systems for kids homework and school achievements.',
      quickAnswer:
        'UK families can cut travel and holiday club costs by 30–35% using a Family & Friends Railcard (1/3 off adult fares, 60% off kids), booking coastal cottages outside peak August weeks, and paying eligible school holiday camps via GOV.UK Tax-Free Childcare (20% top-up).',
      keyFacts: [
        'Family & Friends Railcard pays for itself in a single return family train journey.',
        'GOV.UK Tax-Free Childcare covers registered holiday sports camps and after-school clubs up to £2,000/child/yr.',
      ],
      sections: [
        {
          heading: '1. Turning School Results & Chores into Family Adventures',
          body: 'Linking kids’ reading logs, homework streaks, club attendance, and school certificates to a shared points jar makes choosing weekend outings and holiday treats motivating and transparent.',
        },
      ],
      faqs: [
        {
          question: 'Can Tax-Free Childcare be used for summer holiday clubs?',
          answer:
            'Yes—as long as the holiday club or sports camp is Ofsted-registered (or equivalent UK regulator) and signed up to the GOV.UK Tax-Free Childcare scheme.',
        },
      ],
    },
  ];
}

export function createDefaultDeals() {
  return [
    {
      id: 'deal-1',
      title: '£75 Dual-Fuel Smart Switch Credit + Free Smart Meter',
      brand: 'Octopus Energy Partner Offer',
      category: 'Energy & Broadband',
      discountBadge: '£75 Credit',
      voucherCode: 'HOME365OCT75',
      memberTier: 'free',
      estimatedSaving: 75,
      expiresAt: '2027-02-28',
      claims: 142,
      summary: 'Switch dual-fuel home energy to an off-peak EV or flexible smart tariff and receive £75 bill credit.',
      terms: 'Valid for UK homeowners and tenants switching direct debit tariffs.',
    },
    {
      id: 'deal-2',
      title: '20% Off Annual Gas Safe Boiler Service & Smart Thermostat Setup',
      brand: 'Thameside Heating & Smart Boilers',
      category: 'Local Trades',
      discountBadge: '20% OFF',
      voucherCode: 'BOILER20TW9',
      memberTier: 'free',
      estimatedSaving: 35,
      expiresAt: '2027-01-31',
      claims: 68,
      summary: 'Local vetted engineer discount on winter boiler servicing, landlord CP12 safety checks, and radiator balancing.',
      terms: 'Available across TW1–TW10 and KT1–KT10 postcodes.',
    },
    {
      id: 'deal-3',
      title: '£90 Cashback on 1Gbps Full-Fibre or 12-Month Renter Broadband',
      brand: 'Community Fibre & Hyperoptic',
      category: 'Energy & Broadband',
      discountBadge: '£90 Cashback',
      voucherCode: 'FIBRE365PRO',
      memberTier: 'plus',
      estimatedSaving: 90,
      expiresAt: '2027-03-15',
      claims: 93,
      summary: 'Exclusive Home365 Plus member voucher for new full-fibre installations with zero setup fee.',
      terms: 'Includes flexible 12-month tenancy-friendly options.',
    },
    {
      id: 'deal-4',
      title: '£100 Off OZEV-Approved Home EV Charger Installation',
      brand: 'BrightSpark EV & Home Electrics',
      category: 'Motoring & EV',
      discountBadge: '£100 OFF',
      voucherCode: 'EVCHARGE100',
      memberTier: 'plus',
      estimatedSaving: 100,
      expiresAt: '2027-04-01',
      claims: 47,
      summary: 'Save £100 on Zappi, Ohme, or Hypervolt 7kW smart charger installation including full DNO notification.',
      terms: 'Home365 Plus & Family Pro exclusive voucher.',
    },
    {
      id: 'deal-5',
      title: '15% Off Eco Deep Clean & End-of-Tenancy Deposit Guarantee Clean',
      brand: 'SparkleHome Eco Cleaning',
      category: 'Home & Garden',
      discountBadge: '15% OFF',
      voucherCode: 'SPARKLE15UK',
      memberTier: 'free',
      estimatedSaving: 48,
      expiresAt: '2027-02-20',
      claims: 81,
      summary: 'Child-safe, non-toxic deep home cleaning or full end-of-tenancy oven and carpet package.',
      terms: 'Minimum 3-hour booking.',
    },
    {
      id: 'deal-6',
      title: '1/3 Off Family Rail + 12% Off Cornish & Cotswolds Family Cottages',
      brand: 'Railcard & National Coastal Cottages',
      category: 'Travel & Days Out',
      discountBadge: '12% OFF + Rail',
      voucherCode: 'FAMTRIP365',
      memberTier: 'plus',
      estimatedSaving: 145,
      expiresAt: '2027-05-31',
      claims: 112,
      summary: 'Stack member cottage discounts with Family & Friends Railcard savings for half-term and summer breaks.',
      terms: 'Valid on 3+ night UK family stays.',
    },
    {
      id: 'deal-7',
      title: '£25 Off First Two Weekly Organic Family Grocery Deliveries',
      brand: 'Riverford & Ocado Local Bundle',
      category: 'Groceries & Family',
      discountBadge: '£25 OFF',
      voucherCode: 'FRESHHOME25',
      memberTier: 'free',
      estimatedSaving: 25,
      expiresAt: '2027-02-14',
      claims: 129,
      summary: 'Cut mid-week food waste with seasonal UK veg boxes and family meal bundles.',
      terms: 'Minimum £60 basket.',
    },
  ];
}

export function createDefaultWarranties() {
  return [
    {
      id: 'war-1',
      itemName: 'Worcester Bosch Greenstar 4000 Combi Boiler',
      brand: 'Worcester Bosch',
      model: 'GR4700iW 30 C',
      serialNumber: 'WB-2024-884192',
      category: 'Plumbing & Heating',
      purchaseDate: '2022-01-20',
      expiryDate: '2027-01-20',
      warrantyYears: 5,
      autoAssignEnabled: true,
      autoAssignDaysBefore: 30,
      assignedServiceId: 'srv-1',
      assignedBusinessName: 'Thameside Heating & Smart Boilers',
      autoAssignStatus: 'armed',
      scanSource: 'Mobile Receipt Scan',
      notes: 'Annual Gas Safe service required before 20 Jan to keep manufacturer cover valid.',
    },
    {
      id: 'war-2',
      itemName: 'Myenergi Zappi 7kW Smart EV Charger',
      brand: 'Myenergi',
      model: 'ZAPPI-2H07UB-T',
      serialNumber: 'MYE-772104-UK',
      category: 'Electrical & EV',
      purchaseDate: '2024-02-12',
      expiryDate: '2027-02-12',
      warrantyYears: 3,
      autoAssignEnabled: true,
      autoAssignDaysBefore: 30,
      assignedServiceId: 'srv-2',
      assignedBusinessName: 'BrightSpark EV & Home Electrics',
      autoAssignStatus: 'armed',
      scanSource: 'Mobile Barcode Scan',
      notes: 'Includes CT clamp solar diverter check before 3-year warranty closes.',
    },
    {
      id: 'war-3',
      itemName: 'Bosch Series 6 Heat-Pump Washing Machine',
      brand: 'Bosch',
      model: 'WGG2440XGB',
      serialNumber: 'BSH-903418-GB',
      category: 'Plumbing & Heating',
      purchaseDate: '2025-05-04',
      expiryDate: '2027-05-04',
      warrantyYears: 2,
      autoAssignEnabled: false,
      autoAssignDaysBefore: 30,
      assignedServiceId: 'srv-1',
      assignedBusinessName: 'Thameside Heating & Smart Boilers',
      autoAssignStatus: 'armed',
      scanSource: 'Invoice PDF Upload',
      notes: 'John Lewis 2-year guarantee + inlet valve inspection.',
    },
  ];
}

export function createDefaultSecurityAlerts() {
  return [
    {
      id: 'sec-1',
      title: 'Doorstep Parcel Theft Watch — Kew Road & Parkshot',
      category: 'Neighbourhood Crime',
      severity: 'high',
      location: 'Kew Road, TW9',
      reportedBy: 'TW9 Neighbourhood Watch',
      verified: true,
      reportedAt: '2026-12-21T16:40:00Z',
      confirmations: 14,
      confirmed: false,
      advice:
        'Three porch deliveries were taken between 14:00 and 16:00. Use safe-place lockers or ask a neighbour via the WhatsApp street group.',
    },
    {
      id: 'sec-2',
      title: 'Bogus Water-Meter Caller Warning in Richmond & Twickenham',
      category: 'Scam & Doorstep Safety',
      severity: 'high',
      location: 'TW1 & TW9',
      reportedBy: 'Richmond Community Safety Team',
      verified: true,
      reportedAt: '2026-12-20T11:20:00Z',
      confirmations: 23,
      confirmed: true,
      advice:
        'Thames Water engineers always carry photo ID and pre-booked appointments. Never grant doorstep access without verifying via the official number.',
    },
    {
      id: 'sec-3',
      title: 'Yellow High-Wind & Falling Branch Advisory',
      category: 'Weather & Safety',
      severity: 'advisory',
      location: 'Greater London & Surrey',
      reportedBy: 'Met Office Local Feed',
      verified: true,
      reportedAt: '2026-12-21T08:00:00Z',
      confirmations: 9,
      confirmed: false,
      advice:
        'Secure wheelie bins, garden trampolines, and loose fence panels ahead of gusty 48 mph winds overnight.',
    },
    {
      id: 'sec-4',
      title: 'Planned Streetlight & Fibre Trench Works on Mortlake Road',
      category: 'Utilities & Roads',
      severity: 'advisory',
      location: 'Mortlake Road, TW9',
      reportedBy: 'Council Highways',
      verified: true,
      reportedAt: '2026-12-19T14:15:00Z',
      confirmations: 6,
      confirmed: false,
      advice:
        'Temporary two-way signals from 09:30 to 15:30 through 24 Dec. Allow 10 extra minutes for school runs.',
    },
  ];
}

export function createDefaultFines() {
  return [
    {
      id: 'fine-1',
      title: 'Council Parking PCN — 14-Day 50% Discount Deadline',
      fineType: 'Parking / Bus Lane PCN',
      authority: 'London Borough of Richmond',
      reference: 'RM-8842910',
      amountAtRisk: 130,
      discountedAmount: 65,
      dueDate: '2026-12-28',
      status: 'action_needed',
      whatsappAlert: true,
      notes: 'Pay £65 or submit informal appeal before 28 Dec to freeze the 50% discount window.',
    },
    {
      id: 'fine-2',
      title: 'Dartford Crossing (Dart Charge) Trip Check',
      fineType: 'ULEZ / Congestion / Tolls',
      authority: 'National Highways',
      reference: 'EV SUV • LK24 HME',
      amountAtRisk: 70,
      discountedAmount: 35,
      dueDate: '2026-12-23',
      status: 'action_needed',
      whatsappAlert: true,
      notes: 'Confirm Dart Charge Auto-Pay settled £2.50 crossing before midnight tomorrow to avoid £70 PCN.',
    },
    {
      id: 'fine-3',
      title: 'Hybrid Hatchback Annual MOT & Road Tax (VED)',
      fineType: 'MOT & Road Tax (VED)',
      authority: 'DVLA / DVSA',
      reference: 'Yaris Hybrid • GY23 KPN',
      amountAtRisk: 1000,
      discountedAmount: 0,
      dueDate: '2027-01-19',
      status: 'upcoming',
      whatsappAlert: true,
      notes: 'Book MOT up to 1 month minus a day early to preserve renewal date and avoid £1,000 fine.',
    },
    {
      id: 'fine-4',
      title: 'Annual Gas Safety & Boiler Warranty Compliance',
      fineType: 'Home & Landlord Compliance',
      authority: 'Gas Safe Register',
      reference: 'TW9 2AQ Boiler',
      amountAtRisk: 450,
      discountedAmount: 0,
      dueDate: '2027-01-20',
      status: 'upcoming',
      whatsappAlert: true,
      notes: 'Linked with Thameside Heating warranty auto-assign 30 days ahead.',
    },
    {
      id: 'fine-5',
      title: 'TV Licence & Council Tax Direct Debit Verification',
      fineType: 'Council Tax & Licensing',
      authority: 'TV Licensing / Local Council',
      reference: 'Annual Renewal',
      amountAtRisk: 1000,
      discountedAmount: 0,
      dueDate: '2027-03-31',
      status: 'resolved',
      whatsappAlert: false,
      notes: 'Direct Debit confirmed active — zero penalty risk.',
    },
  ];
}

export function createDefaultHouseWorks() {
  return [
    {
      id: 'hw-1',
      title: 'Winter Gutter Clear & Downpipe Flush',
      category: 'Exterior',
      dueDate: '2026-12-27',
      frequency: 'Every 6 months',
      assignedTo: 'GreenLeaf Family Gardens & Care',
      estimatedCost: 65,
      completed: false,
    },
    {
      id: 'hw-2',
      title: 'Smoke & Carbon Monoxide Alarm Monthly Test',
      category: 'Safety',
      dueDate: '2026-12-30',
      frequency: 'Monthly',
      assignedTo: 'Sam Morgan',
      estimatedCost: 0,
      completed: false,
    },
    {
      id: 'hw-3',
      title: 'Annual Combi Boiler Service & Pressure Check',
      category: 'Heating',
      dueDate: '2026-12-28',
      frequency: 'Annual',
      assignedTo: 'Thameside Heating & Smart Boilers',
      estimatedCost: 75,
      completed: false,
    },
    {
      id: 'hw-4',
      title: 'Descale Washing Machine & Clean Dishwasher Filter',
      category: 'Appliances',
      dueDate: '2027-01-04',
      frequency: 'Quarterly',
      assignedTo: 'Priya Patel',
      estimatedCost: 8,
      completed: false,
    },
  ];
}

export function createDefaultTravelIdeas() {
  return [
    {
      id: 'trv-1',
      title: 'North Cornwall Coastal Cottage & Rock-Pooling Week',
      destination: 'St Ives & Padstow, Cornwall',
      region: 'UK Coast',
      duration: '4–6 nights',
      bestSeason: 'May Half-Term / Early July',
      estimatedBudget: 890,
      kidAges: 'Ages 4–14',
      travelTime: '4h 30m drive / GWR train from Paddington',
      image: '/images/travel-cornwall.jpg',
      saved: true,
      moneySavingTip: 'Book a Family & Friends Railcard (saves £140+ on GWR tickets) and pack beach picnics to save £220 over 5 days.',
      highlights: ['Carbis Bay sheltered family beach', 'Camel Trail flat family cycle path', 'Eden Project rainy-day backup'],
    },
    {
      id: 'trv-2',
      title: 'New Forest Cycling, Wild Ponies & Cabin Weekend',
      destination: 'Brockenhurst, Hampshire',
      region: 'UK Countryside',
      duration: '2–3 nights',
      bestSeason: 'Spring & Autumn',
      estimatedBudget: 420,
      kidAges: 'Ages 3–12',
      travelTime: '1h 35m drive or 1h 25m Waterloo train',
      image: '/images/community-fair.jpg',
      saved: true,
      moneySavingTip: 'Bring your own kids’ bikes on a roof/tow rack (saves £65/day rental) and use National Trust pass for free parking.',
      highlights: ['Traffic-free gravel forest trails', 'Beaulieu Motor Museum', 'Wild ponies & picnic streams'],
    },
    {
      id: 'trv-3',
      title: 'York Railway Museum, Castle Walls & Yorkshire Dales',
      destination: 'York, North Yorkshire',
      region: 'UK City & Heritage',
      duration: '3 nights',
      bestSeason: 'Easter / October Half-Term',
      estimatedBudget: 540,
      kidAges: 'Ages 5–15',
      travelTime: '1h 55m LNER train from King’s Cross',
      image: '/images/house-victorian.jpg',
      saved: false,
      moneySavingTip: 'National Railway Museum entry is free! Book LNER advance family tickets 8–10 weeks early for £18–£24 per seat.',
      highlights: ['Free National Railway Museum', 'The Shambles & York Minster', 'River Ouse family boat cruise'],
    },
    {
      id: 'trv-4',
      title: 'Lake District Boat Cruises & Easy Tarn Walks',
      destination: 'Ambleside & Windermere, Cumbria',
      region: 'UK Lakes',
      duration: '4 nights',
      bestSeason: 'June – September',
      estimatedBudget: 760,
      kidAges: 'Ages 5–14',
      travelTime: '3h 15m Avanti train + bus',
      image: '/images/house-modern.jpg',
      saved: false,
      moneySavingTip: 'Stay in a self-catering village cottage just outside Windermere to save 30% on accommodation.',
      highlights: ['Windermere Lake Steamers', 'Beatrix Potter World', 'Tarn Hows pushchair-friendly loop'],
    },
  ];
}

export function createDefaultChildRewards() {
  return [
    { id: 'rew-1', title: 'Pick Friday Family Movie & Homemade Pizza Topping', cost: 20 },
    { id: 'rew-2', title: 'Weekend Ice Cream & Boat Trip at Richmond Riverside', cost: 35 },
    { id: 'rew-3', title: '£15 Bookshop or LEGO Mini-Set Voucher', cost: 55 },
    { id: 'rew-4', title: 'Choose Next Family Day-Out Destination', cost: 80 },
  ];
}

export function createDefaultChildAchievements(childId) {
  if (childId === 'child-1') {
    return [
      { id: 'ach-1', type: 'School Result', title: '10/10 Weekly Spellings & Times Tables Gold Badge', points: 10, date: '2026-12-18' },
      { id: 'ach-2', type: 'Activity', title: 'Completed 200m Freestyle Badge at Swimming Squad', points: 6, date: '2026-12-16' },
      { id: 'ach-3', type: 'Homework', title: '5-Day Reading Log Streak Completed Early', points: 5, date: '2026-12-19' },
      { id: 'ach-4', type: 'Task', title: 'Tidied Bedroom & Helped Set Dinner Table', points: 3, date: '2026-12-20' },
    ];
  }
  return [
    { id: 'ach-5', type: 'School Result', title: 'Star of the Week Certificate for Phonics Reading', points: 10, date: '2026-12-18' },
    { id: 'ach-6', type: 'Activity', title: 'Great Listening at Gymnastics Club', points: 5, date: '2026-12-15' },
    { id: 'ach-7', type: 'Homework', title: 'Finished Weekend Number Bonds Booklet', points: 4, date: '2026-12-19' },
  ];
}

export function createDefaultNeighbours() {
  return [
    {
      id: 'nbr-1',
      name: 'Sarah & Ben Jenkins',
      street: 'Kew Road (3 doors down)',
      postcode: 'TW9 2AR',
      distance: '0.1 mi away',
      userType: 'homeowner',
      roleLabel: 'Homeowner • Oakfield Parents',
      bio: 'Parents of two at Oakfield Primary. Always happy to share Wednesday swimming carpools, spare tools, or parcel drop-offs.',
      interests: ['School Run Carpool', 'Family Travel', 'Gardening & DIY'],
      whatsapp: '+447700900711',
      mutualCount: 5,
      connectionStatus: 'incoming',
      inviteNote: 'Hi Priya! We spotted you in the Year 4 swimming thread — would love to connect as neighbours on Kew Road.',
    },
    {
      id: 'nbr-2',
      name: 'Aisha Mensah',
      street: 'Parkshot Gardens',
      postcode: 'TW9 2RG',
      distance: '0.2 mi away',
      userType: 'local_trader',
      roleLabel: 'Local Trader • EV & Home Electrics',
      bio: 'NICEIC electrician and EV charger installer living locally. Happy to advise neighbours on home solar batteries and off-peak tariffs.',
      interests: ['EV & Solar', 'Smart Homes', 'Local Networking'],
      whatsapp: '+447700900619',
      mutualCount: 8,
      connectionStatus: 'incoming',
      inviteNote: 'Hello neighbour! Connecting with local TW9 homeowners interested in EV charging & solar tips.',
    },
    {
      id: 'nbr-3',
      name: 'Claire & Tom Whitaker',
      street: 'Kew Road',
      postcode: 'TW9 2AP',
      distance: '0.1 mi away',
      userType: 'homeowner',
      roleLabel: 'Homeowner • Street Watch Coordinator',
      bio: 'Restoring our Victorian terrace and helping run the Kew Green Winter Coffee Morning & Toy Swap.',
      interests: ['Neighbourhood Watch', 'Victorian Homes', 'Coffee Mornings'],
      whatsapp: '+447700900371',
      mutualCount: 9,
      connectionStatus: 'connected',
      inviteNote: 'Connected since November — Kew Road street group.',
    },
    {
      id: 'nbr-4',
      name: 'Rohan & Maya Nair',
      street: 'Lichfield Terrace',
      postcode: 'TW9 1AS',
      distance: '0.3 mi away',
      userType: 'tenant',
      roleLabel: 'Tenant / Renter • Weekend Runners',
      bio: 'Renting near Richmond Station. Looking to meet local families for Richmond Park walks, board games, and local café recommendations.',
      interests: ['Richmond Park Walks', 'Tenant Tips', 'Board Games & Social'],
      whatsapp: '+447700900790',
      mutualCount: 3,
      connectionStatus: 'none',
      inviteNote: '',
    },
    {
      id: 'nbr-5',
      name: 'Callum Reid',
      street: 'Sheen Road',
      postcode: 'TW9 1AD',
      distance: '0.4 mi away',
      userType: 'local_trader',
      roleLabel: 'Local Trader • Gas Safe Heating Pro',
      bio: 'Local heating engineer and weekend youth football coach at Old Deer Park.',
      interests: ['Boiler Efficiency', 'Junior Football', 'Local Business'],
      whatsapp: '+447700900601',
      mutualCount: 11,
      connectionStatus: 'connected',
      inviteNote: 'Connected local trader & football coach.',
    },
    {
      id: 'nbr-6',
      name: 'Hannah Gallagher',
      street: 'St Margarets Road',
      postcode: 'TW1 1PN',
      distance: '0.5 mi away',
      userType: 'community_host',
      roleLabel: 'Community Organiser • Book & Eco Club',
      bio: 'Organising monthly street book swaps, kids toy libraries, and eco-home open walks across TW1 & TW9.',
      interests: ['Book Club', 'Eco Homes', 'Community Events'],
      whatsapp: '+447700900245',
      mutualCount: 6,
      connectionStatus: 'none',
      inviteNote: '',
    },
  ];
}

export function createDefaultFriendInvites() {
  return [
    {
      id: 'inv-1',
      friendName: 'Ananya Roy',
      contact: '+447700900832',
      suggestedRole: 'homeowner',
      note: 'Join us on Home365AI — great for UK energy switches, vetted local traders, and our street WhatsApp hub!',
      status: 'joined',
      sentAt: '2026-12-15',
    },
    {
      id: 'inv-2',
      friendName: 'Devika Sharma',
      contact: 'devika.sharma@example.co.uk',
      suggestedRole: 'tenant',
      note: 'Check out the Tenant savings checklist and local deals here!',
      status: 'sent',
      sentAt: '2026-12-20',
    },
  ];
}

export function createDefaultFrontendConfig() {
  return {
    siteName: 'Home365AI',
    tagline: 'Home, Traders & Neighbours',
    supportEmail: 'support@home365.uk',
    themePreset: 'forest',
    announcementEnabled: true,
    announcementText: 'Winter Energy & Boiler Check Season: Claim 20% off local Gas Safe servicing in Deals & Vouchers.',
    announcementCtaLabel: 'View Deals',
    announcementCtaTab: 'deals',
    heroHeadline: 'Private stewardship for home, family, and neighbourhood.',
    heroSubtitle:
      'Manage monthly bills and tailored UK savings, claim government benefits and consumer rights, commission vetted local tradespeople, and stay connected with neighbours in one considered directory.',
    heroPrimaryCta: 'Explore Household Savings',
    enabledModules: {
      money: true,
      home_ops: true,
      market: true,
      family: true,
      community: true,
      aiAgent: true,
      deals: true,
      neighbours: true,
    },
    stripeConfig: {
      currency: 'GBP',
      enableMemberships: true,
      enableListingBoosts: true,
      enableTraderSpotlight: true,
      enableServiceDeposits: true,
      listingBoostPrice: 19.99,
      traderSpotlightPrice: 29.99,
      serviceDepositPrice: 25.0,
    },
  };
}

export function createDefaultPayments() {
  return [
    {
      id: 'pay-seed-1',
      sessionId: 'cs_test_a1b2c3d4home365plus',
      userId: 'usr-trader-1',
      customerName: 'Callum Reid',
      customerEmail: 'callum@thamesideheating.uk',
      userType: 'local_trader',
      paymentType: 'membership',
      itemTitle: 'Home365 Plus Membership (Annual)',
      amount: 95.0,
      currency: 'GBP',
      status: 'succeeded',
      gatewayMode: 'Stripe Test Sandbox',
      cardLast4: '4242',
      referenceId: 'plus',
      createdAt: '2026-12-18T11:30:00Z',
    },
    {
      id: 'pay-seed-2',
      sessionId: 'cs_test_e5f6g7h8traderboost',
      userId: 'usr-trader-1',
      customerName: 'Callum Reid',
      customerEmail: 'callum@thamesideheating.uk',
      userType: 'local_trader',
      paymentType: 'trader_spotlight',
      itemTitle: 'Local Trader Verified Spotlight (30 Days) — Thameside Heating',
      amount: 29.99,
      currency: 'GBP',
      status: 'succeeded',
      gatewayMode: 'Stripe Test Sandbox',
      cardLast4: '4242',
      referenceId: 'srv-1',
      createdAt: '2026-12-19T14:15:00Z',
    },
    {
      id: 'pay-seed-3',
      sessionId: 'cs_test_j9k0l1m2carboost',
      userId: 'usr-demo-1',
      customerName: 'Priya Patel',
      customerEmail: 'priya@home365.uk',
      userType: 'member',
      paymentType: 'listing_boost',
      itemTitle: 'Featured Gallery Boost (30 Days) — 3-Bed Victorian Family Home',
      amount: 19.99,
      currency: 'GBP',
      status: 'succeeded',
      gatewayMode: 'Stripe Test Sandbox',
      cardLast4: '4242',
      referenceId: 'list-3',
      createdAt: '2026-12-20T09:45:00Z',
    },
  ];
}

export function createDefaultGeoAreas() {
  return [
    {
      id: 'geo-tw9',
      slug: 'tw9-richmond',
      postcode: 'TW9',
      town: 'Richmond & Kew, Surrey',
      region: 'Greater London / Surrey',
      lat: 51.4613,
      lng: -0.3037,
      headline: 'Richmond & Kew (TW9) Home Savings, Local Traders & Community Hub',
      summary: 'Compare energy bills, hire Gas Safe & NICEIC local pros, browse TW9 cars & Victorian homes, track ULEZ/council fines, and join verified Kew & Richmond neighbours.',
      updatedAt: '2026-12-22',
    },
    {
      id: 'geo-tw1',
      slug: 'tw1-twickenham',
      postcode: 'TW1',
      town: 'Twickenham & St Margarets',
      region: 'South West London',
      lat: 51.4486,
      lng: -0.3269,
      headline: 'Twickenham & St Margarets (TW1) Household Hub, Deals & Vetted Pros',
      summary: 'Local household bill checklists, trusted Twickenham electricians & heating engineers, family events, and direct neighbour referrals.',
      updatedAt: '2026-12-22',
    },
    {
      id: 'geo-sw15',
      slug: 'sw15-putney',
      postcode: 'SW15',
      town: 'Putney & Barnes',
      region: 'South West London',
      lat: 51.4615,
      lng: -0.2165,
      headline: 'Putney & Barnes (SW15) Local Savings, Traders & Property Gallery',
      summary: 'Tenant & homeowner bill savings, pre-expiry appliance warranty dispatch, local car/house listings, and SW15 neighbourhood alerts.',
      updatedAt: '2026-12-22',
    },
    {
      id: 'geo-kt1',
      slug: 'kt1-kingston',
      postcode: 'KT1',
      town: 'Kingston upon Thames',
      region: 'Surrey / Greater London',
      lat: 51.4123,
      lng: -0.3007,
      headline: 'Kingston upon Thames (KT1) Home Bills, Local Services & Family Guide',
      summary: 'Cut annual UK utility & council bills, discover family travel deals from KT1, and book accredited local tradespeople with refundable Stripe deposits.',
      updatedAt: '2026-12-22',
    },
  ];
}



