import crypto from 'node:crypto';

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function normalizePhone(phone) {
  return String(phone || '').replace(/[^\d]/g, '');
}

function buildWaLink(phone, text) {
  const digits = normalizePhone(phone);
  const encoded = encodeURIComponent(String(text || '').trim());
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function createDefaultAgentRules() {
  return [
    {
      id: 'rule-warranty-auto',
      name: 'Pre-Expiry Warranty Trader Dispatch',
      audience: 'homeowner',
      description:
        'Scans scanned home warranties expiring soon, assigns matched local Auto-Warranty Partner traders, books the calendar slot, and prepares WhatsApp briefs.',
      enabled: true,
      lastRunAt: '',
      missionId: 'warranty_autopilot',
    },
    {
      id: 'rule-fines-shield',
      name: 'UK Fines, PCN & MOT Deadline Shield',
      audience: 'all',
      description:
        'Monitors 14-day 50% PCN discount windows, Dartford/ULEZ deadlines, MOT & Road Tax, creates urgent tasks, and prepares WhatsApp alerts.',
      enabled: true,
      lastRunAt: '',
      missionId: 'fines_shield',
    },
    {
      id: 'rule-savings-hunter',
      name: 'Homeowner & Tenant Savings Hunter',
      audience: 'all',
      description:
        'Audits monthly bills, applies ready tariff switches, matches eligible vouchers, and calculates exact unlocked vs remaining yearly savings.',
      enabled: true,
      lastRunAt: '',
      missionId: 'savings_audit',
    },
    {
      id: 'rule-trader-concierge',
      name: 'Local Trader Job & Lead Concierge',
      audience: 'local_trader',
      description:
        'Auto-confirms pending homeowner & warranty bookings, keeps trade listings active for jobs, and prepares WhatsApp arrival confirmations.',
      enabled: true,
      lastRunAt: '',
      missionId: 'trader_autopilot',
    },
    {
      id: 'rule-social-connector',
      name: 'People Next Door Social Connector',
      audience: 'all',
      description:
        'Reviews pending local neighbour invitations, accepts verified street connections, and adds them to your WhatsApp directory.',
      enabled: false,
      lastRunAt: '',
      missionId: 'social_connect',
    },
    {
      id: 'rule-family-coach',
      name: 'Family Schedule, Kids Points & Travel Planner',
      audience: 'community_host',
      description:
        'Compiles kids’ tasks, homework, school achievement points, upcoming family events, and budget-friendly UK travel savings.',
      enabled: true,
      lastRunAt: '',
      missionId: 'family_planner',
    },
  ];
}

export function createDefaultAgentRuns() {
  return [
    {
      id: 'run-seed-1',
      prompt: 'Run weekly Homeowner health check (bills, warranties, and fine deadlines)',
      userType: 'homeowner',
      mode: 'Autonomous Multi-Tool Plan',
      createdAt: '2026-12-21T09:00:00Z',
      summary:
        'Audited 6 monthly bills (£644.50/mo), flagged £611/yr in quick tariff switches, verified 3 warranties armed for trader auto-assign, and highlighted 2 urgent fine deadlines (PCN 14-day window & Dart Charge).',
      mutated: false,
      waLink: '',
      steps: [
        {
          id: 'st-1',
          tool: 'audit_bills_and_savings',
          title: 'Audited monthly bills & Homeowner saving areas',
          status: 'done',
          detail: 'Found £644.50/mo outgoings and £4,811/yr remaining Homeowner savings opportunity.',
        },
        {
          id: 'st-2',
          tool: 'check_warranties',
          title: 'Inspected scanned warranties & expiry windows',
          status: 'done',
          detail: 'Worcester Bosch Boiler expires 20 Jan 2027 — armed for Thameside Heating auto-assign.',
        },
        {
          id: 'st-3',
          tool: 'protect_fines_and_deadlines',
          title: 'Checked UK fine & compliance deadlines',
          status: 'done',
          detail: '2 urgent items: Richmond Parking PCN (£65 14-day window) & Dart Charge check.',
        },
      ],
    },
  ];
}

function detectIntent(prompt, missionId, userType) {
  if (missionId) return missionId;
  const q = String(prompt || '').toLowerCase();

  if (/(warranty|boiler.*expir|auto.?assign|scan.*warranty|appliance.*cover)/.test(q)) {
    return 'warranty_autopilot';
  }
  if (/(fine|pcn|ulez|dartford|mot|road tax|penalty|compliance|security alert)/.test(q)) {
    return 'fines_shield';
  }
  if (/(award|point|star|school result|homework|maya|leo|child|kid)/.test(q)) {
    return 'kids_points_action';
  }
  if (/(book|plumber|heating|electrician|ev charger|cleaner|gardener|tradesperson|trader.*visit)/.test(q)) {
    return 'book_service_action';
  }
  if (/(add.*bill|new bill|log.*bill|saving.*goal|savings goal|create.*goal)/.test(q)) {
    return 'add_bill_or_goal';
  }
  if (/(deal|voucher|discount|coupon|cashback)/.test(q)) {
    return 'claim_best_deals';
  }
  if (/(neighbour|neighbor|next door|accept.*invite|social|connect.*neighbour|networking)/.test(q)) {
    return 'social_connect';
  }
  if (/(whatsapp|message|broadcast|send.*alert|notify)/.test(q)) {
    return 'whatsapp_dispatch';
  }
  if (/(travel|holiday|trip|cornwall|weekend|getaway|railcard)/.test(q)) {
    return 'travel_plan';
  }
  if (/(confirm.*job|my trade|trader.*studio|incoming.*booking|trader.*autopilot|promote.*trade)/.test(q)) {
    return 'trader_autopilot';
  }
  if (/(guide|seo|geo|article|publish.*guide|content)/.test(q)) {
    return 'publish_seo_guide';
  }
  if (/(bill|save|saving|energy|tariff|mortgage|rent|water meter|switch)/.test(q)) {
    return 'savings_audit';
  }
  if (/(event|chore|family|calendar|schedule|house work)/.test(q)) {
    return 'family_planner';
  }

  // Default role-aware autopilot mission
  if (userType === 'local_trader') return 'trader_autopilot';
  if (userType === 'community_host') return 'community_briefing';
  return 'full_home_autopilot';
}

export function executeAgentMission({ store, prompt, missionId }) {
  const userType = store.profile?.userType || store.profile?.residencyType || 'homeowner';
  const residency = store.profile?.residencyType || (userType === 'tenant' ? 'tenant' : 'homeowner');
  const intent = detectIntent(prompt, missionId, userType);
  const steps = [];
  let summary = '';
  let mutated = false;
  let waLink = '';
  const todayIso = new Date().toISOString().slice(0, 10);

  const pushStep = (tool, title, detail) => {
    steps.push({ id: makeId('st'), tool, title, status: 'done', detail });
  };

  if (intent === 'warranty_autopilot') {
    const candidates = (store.warranties || []).filter((w) => w.autoAssignStatus !== 'assigned');
    if (candidates.length === 0) {
      pushStep(
        'scan_warranties',
        'Checked all scanned household warranties',
        `All ${(store.warranties || []).length} warranties are already assigned to vetted local traders.`
      );
      summary = 'All of your scanned warranties are already assigned to vetted local traders and synced on your Master Calendar.';
    } else {
      const target = candidates[0];
      const service =
        store.services.find((s) => s.id === target.assignedServiceId) ||
        store.services.find((s) => s.warrantyPartner) ||
        store.services[0];
      const exp = new Date(`${target.expiryDate}T12:00:00Z`);
      exp.setUTCDate(exp.getUTCDate() - (target.autoAssignDaysBefore || 30));
      const scheduledDate = exp.toISOString().slice(0, 10) > todayIso ? exp.toISOString().slice(0, 10) : '2026-12-29';

      pushStep(
        'scan_warranties',
        'Identified soonest unassigned warranty expiry',
        `${target.itemName} (Serial ${target.serialNumber}) expires on ${target.expiryDate}.`
      );

      const booking = {
        id: makeId('book'),
        serviceId: service.id,
        businessName: service.businessName,
        customerName: store.profile.memberName,
        preferredDate: scheduledDate,
        timeSlot: '09:00 – 11:00',
        notes: `[AI Agent Auto-Assigned Warranty Check] ${target.itemName} (${target.model}, Serial ${target.serialNumber}) before expiry ${target.expiryDate}.`,
        status: 'confirmed',
        createdAt: todayIso,
      };
      store.bookings.unshift(booking);
      target.autoAssignStatus = 'assigned';
      target.autoAssignEnabled = true;

      pushStep(
        'book_service_provider',
        `Auto-assigned ${service.businessName}`,
        `Confirmed pre-expiry inspection for ${scheduledDate} (09:00–11:00) on Master Calendar.`
      );

      const waText = `Hi ${service.providerName} (${service.businessName}), Home365AI Agent auto-assigned a pre-expiry warranty check for ${target.itemName} (Serial ${target.serialNumber}) at ${store.profile.postcode} on ${scheduledDate} (09:00–11:00).`;
      waLink = buildWaLink(service.whatsapp, waText);
      store.whatsappMessages.unshift({
        id: makeId('wmsg'),
        contactName: `${service.providerName} (${service.businessName})`,
        phone: service.whatsapp,
        category: 'AI Agent Warranty Dispatch',
        body: waText,
        direction: 'outbound',
        status: 'delivered',
        channel: 'AI Agent + WhatsApp Ready',
        sentAt: new Date().toISOString(),
        waLink,
      });

      pushStep(
        'dispatch_whatsapp',
        'Prepared trader WhatsApp job brief',
        `Logged pre-filled message with model & serial number for ${service.providerName}.`
      );

      mutated = true;
      summary = `I scanned your warranties, auto-assigned "${target.itemName}" to ${service.businessName} for ${scheduledDate} (before ${target.expiryDate} expiry), added it to your Master Calendar, and queued the WhatsApp brief.`;
    }
  } else if (intent === 'fines_shield') {
    const openFines = (store.fines || []).filter((f) => f.status !== 'resolved');
    const exposure = openFines.reduce((sum, f) => sum + f.amountAtRisk, 0);
    const urgent = openFines.filter((f) => f.status === 'action_needed');

    pushStep(
      'scan_fines_and_compliance',
      'Audited UK fines & compliance deadlines',
      `Found ${openFines.length} open items totalling £${exposure.toLocaleString('en-GB')} in avoidable penalty exposure (${urgent.length} urgent).`
    );

    if (urgent.length > 0) {
      const top = urgent[0];
      const taskTitle = `[AI Fine Shield] Resolve ${top.title} (Ref: ${top.reference})`;
      if (!store.tasks.some((t) => t.title === taskTitle)) {
        store.tasks.unshift({
          id: makeId('task'),
          title: taskTitle,
          assignee: store.profile.memberName,
          category: 'Home',
          dueDate: top.dueDate,
          completed: false,
          stars: 0,
        });
        mutated = true;
      }
      pushStep(
        'create_deadline_task',
        'Pinned urgent deadline to household tasks & calendar',
        `Scheduled "${top.title}" due ${top.dueDate}${top.discountedAmount ? ` (50% window: £${top.discountedAmount})` : ''}.`
      );

      const alertBody = `⚠️ Home365AI Fine Shield Reminder for ${store.profile.householdName}: ${urgent
        .map((u) => `${u.title} due ${u.dueDate} (up to £${u.amountAtRisk})`)
        .join(' | ')}. Act before deadlines to avoid escalation!`;
      waLink = buildWaLink(store.profile.whatsappNumber, alertBody);
      store.whatsappMessages.unshift({
        id: makeId('wmsg'),
        contactName: store.profile.householdName,
        phone: store.profile.whatsappNumber,
        category: 'AI Fine Shield',
        body: alertBody,
        direction: 'outbound',
        status: 'delivered',
        channel: 'AI Agent + WhatsApp Ready',
        sentAt: new Date().toISOString(),
        waLink,
      });
      mutated = true;
      pushStep(
        'queue_whatsapp_alert',
        'Prepared household WhatsApp fine countdown alert',
        `Ready to notify ${store.profile.whatsappNumber} about ${urgent.length} urgent deadline(s).`
      );
    }

    summary = `Fine Shield complete: you have ${openFines.length} open compliance/fine watches (£${exposure.toLocaleString(
      'en-GB'
    )} at risk). I pinned the top urgent deadline to your household tasks and prepared a WhatsApp reminder.`;
  } else if (intent === 'savings_audit') {
    const monthlyBills = store.bills.reduce((s, b) => s + b.monthlyAmount, 0);
    const pendingTips = store.savingsTips.filter((t) => !t.applied);
    let newlyLocked = 0;

    if (pendingTips.length > 0) {
      pendingTips[0].applied = true;
      newlyLocked = pendingTips[0].estimatedYearlySaving;
      mutated = true;
      pushStep(
        'apply_tariff_switch',
        `Applied top tariff switch: ${pendingTips[0].title}`,
        `Locked in £${newlyLocked}/yr estimated saving with ${pendingTips[0].provider}.`
      );
    }

    const matchingAreas = (store.savingAreas || []).filter(
      (a) => a.audience === residency || a.audience === 'both'
    );
    const remainingAreaSavings = matchingAreas.reduce(
      (sum, a) => sum + a.checklist.filter((c) => !c.completed).reduce((s, c) => s + c.saving, 0),
      0
    );

    pushStep(
      'audit_residency_savings',
      `Calculated ${residency === 'tenant' ? 'Tenant / Renter' : 'Homeowner'} annual savings`,
      `Monthly bills: £${monthlyBills.toFixed(2)}/mo • Remaining across ${matchingAreas.length} tailored areas: £${remainingAreaSavings.toLocaleString('en-GB')}/yr.`
    );

    const eligibleDeal = (store.deals || []).find((d) => d.memberTier === 'free');
    if (eligibleDeal) {
      eligibleDeal.claims = (eligibleDeal.claims || 0) + 1;
      mutated = true;
      pushStep(
        'match_voucher_deal',
        'Matched & claimed verified UK voucher',
        `${eligibleDeal.brand} (${eligibleDeal.discountBadge}) — code ${eligibleDeal.voucherCode} saves ~£${eligibleDeal.estimatedSaving}.`
      );
    }

    summary = `I audited your ${residency === 'tenant' ? 'Tenant' : 'Homeowner'} bills (£${monthlyBills.toFixed(
      2
    )}/mo)${newlyLocked ? `, locked in £${newlyLocked}/yr via ${pendingTips[0].provider}` : ''}, claimed your top free voucher, and identified £${remainingAreaSavings.toLocaleString(
      'en-GB'
    )}/yr in further checklist savings.`;
  } else if (intent === 'kids_points_action') {
    const q = String(prompt || '');
    const matchedChild =
      store.children.find((c) => q.toLowerCase().includes(c.name.split(' ')[0].toLowerCase())) ||
      store.children[0];
    const ptsMatch = q.match(/(\d+)\s*(pt|pts|point|points|star|stars)/i);
    const points = ptsMatch ? Math.min(50, Math.max(1, Number(ptsMatch[1]))) : 10;
    const isHomework = /homework|reading/i.test(q);
    const isActivity = /swim|football|piano|gymnastics|club|activity/i.test(q);
    const isTask = /tidy|chore|task|clean|help/i.test(q);
    const type = isHomework ? 'Homework' : isActivity ? 'Activity' : isTask ? 'Task' : 'School Result';
    const cleanTitle =
      q.length > 10 && !q.toLowerCase().startsWith('run')
        ? q.slice(0, 95)
        : `Excellent ${type} milestone recognised by Home365AI Agent`;

    if (matchedChild) {
      matchedChild.achievements = matchedChild.achievements || [];
      matchedChild.achievements.unshift({
        id: makeId('ach'),
        type,
        title: cleanTitle,
        points,
        date: todayIso,
      });
      matchedChild.rewardStars = (matchedChild.rewardStars || 0) + points;
      mutated = true;
      pushStep(
        'award_child_points',
        `Awarded +${points} pts (${type}) to ${matchedChild.name}`,
        `New balance: ${matchedChild.rewardStars} points. Eligible for rewards up to ${matchedChild.rewardStars} pts.`
      );
      const affordable = (store.childRewards || []).filter((r) => matchedChild.rewardStars >= r.cost);
      pushStep(
        'check_reward_catalog',
        'Checked redeemable family rewards',
        `${matchedChild.name} can currently redeem ${affordable.length} reward option(s).`
      );
      summary = `Awarded +${points} ${type} points to ${matchedChild.name}! Their total is now ${matchedChild.rewardStars} points (${affordable.length} ${affordable.length === 1 ? 'reward' : 'rewards'} unlocked in Kids, Travel & Events).`;
    } else {
      summary = 'No child profiles found yet — add a child in Family, Kids & Travel to track points.';
    }
  } else if (intent === 'book_service_action') {
    const q = String(prompt || '').toLowerCase();
    const matchedService =
      store.services.find(
        (s) =>
          (q.includes('electr') || q.includes('ev')) && s.category.toLowerCase().includes('electr')
      ) ||
      store.services.find((s) => q.includes('garden') && s.category.toLowerCase().includes('garden')) ||
      store.services.find((s) => q.includes('clean') && s.category.toLowerCase().includes('clean')) ||
      store.services[0];

    const booking = {
      id: makeId('book'),
      serviceId: matchedService.id,
      businessName: matchedService.businessName,
      customerName: store.profile.memberName,
      preferredDate: '2026-12-30',
      timeSlot: '09:00 – 11:00',
      notes: `[Booked by AI Agent] ${String(prompt || 'Home maintenance & quote visit').slice(0, 180)}`,
      status: 'requested',
      createdAt: todayIso,
    };
    store.bookings.unshift(booking);
    const waText = `Hi ${matchedService.providerName} (${matchedService.businessName}), Home365AI Agent requested a visit for ${store.profile.memberName} at ${store.profile.postcode} on ${booking.preferredDate} (${booking.timeSlot}). Brief: ${booking.notes}`;
    waLink = buildWaLink(matchedService.whatsapp, waText);
    store.whatsappMessages.unshift({
      id: makeId('wmsg'),
      contactName: `${matchedService.providerName} (${matchedService.businessName})`,
      phone: matchedService.whatsapp,
      category: 'AI Agent Service Booking',
      body: waText,
      direction: 'outbound',
      status: 'delivered',
      channel: 'AI Agent + WhatsApp Ready',
      sentAt: new Date().toISOString(),
      waLink,
    });
    mutated = true;

    pushStep(
      'match_local_trader',
      `Matched vetted provider: ${matchedService.businessName}`,
      `${matchedService.accreditation} • ★ ${matchedService.rating} • ${matchedService.priceUnit}`
    );
    pushStep(
      'create_service_booking',
      'Created booking & synced to Master Calendar',
      `Scheduled for ${booking.preferredDate} (${booking.timeSlot}) and prepared WhatsApp quote confirmation.`
    );
    summary = `I matched ${matchedService.businessName} (${matchedService.accreditation}), created your booking for ${booking.preferredDate} (09:00–11:00), added it to the Master Calendar, and queued a WhatsApp confirmation message.`;
  } else if (intent === 'add_bill_or_goal') {
    const q = String(prompt || '');
    const amountMatch = q.match(/£?\s*(\d+(?:\.\d{1,2})?)/);
    const amount = amountMatch ? Number(amountMatch[1]) : 45;
    if (/goal/i.test(q)) {
      const goalTitle = q.replace(/^(add|create|set)\s+/i, '').slice(0, 75) || 'AI Planned Home Savings Goal';
      store.savingsGoals.unshift({
        id: makeId('goal'),
        title: goalTitle,
        targetAmount: Math.max(100, Math.round(amount)),
        currentAmount: 0,
        monthlyContribution: Math.max(25, Math.round(amount / 12)),
        targetDate: '2027-12-01',
        category: 'Home Upgrade',
      });
      mutated = true;
      pushStep('create_savings_goal', 'Created household savings goal', `"${goalTitle}" — Target £${Math.round(amount)}.`);
      summary = `Created your new savings goal "${goalTitle}" targeting £${Math.round(amount)} in Bills, Savings & Deals.`;
    } else {
      const provider = q.replace(/^(add|log|create)\s+/i, '').slice(0, 60) || 'Household Utility Bill';
      store.bills.unshift({
        id: makeId('bill'),
        provider,
        category: /broadband|fibre|wifi/i.test(q) ? 'Broadband' : /energy|gas|electric/i.test(q) ? 'Energy' : 'Utilities',
        monthlyAmount: Math.round(amount * 100) / 100,
        dueDay: 15,
        dueDate: '2027-01-15',
        status: 'due_soon',
        contractEnds: '2027-12-31',
        autoPay: true,
        potentialSavingYearly: 60,
        notes: 'Added via Home365AI Agent.',
      });
      mutated = true;
      pushStep('add_bill', 'Added bill to monthly ledger & calendar', `${provider} — £${amount.toFixed(2)}/mo due 15 Jan 2027.`);
      summary = `Added "${provider}" (£${amount.toFixed(2)}/mo) to your Bills Ledger and Master Calendar.`;
    }
  } else if (intent === 'claim_best_deals') {
    const isPaid = store.profile.membershipTier === 'plus' || store.profile.membershipTier === 'family_pro';
    const eligible = (store.deals || []).filter((d) => isPaid || d.memberTier === 'free').slice(0, 3);
    let totalSave = 0;
    for (const deal of eligible) {
      deal.claims = (deal.claims || 0) + 1;
      totalSave += deal.estimatedSaving;
    }
    mutated = eligible.length > 0;
    pushStep(
      'scan_deals_vouchers',
      `Claimed top ${eligible.length} eligible vouchers`,
      eligible.map((d) => `${d.voucherCode} (${d.discountBadge})`).join(' • ')
    );
    summary = `I scanned all vouchers for your ${isPaid ? 'Plus/Pro' : 'Free'} plan and claimed ${eligible.length} top codes worth ~£${totalSave} total: ${eligible
      .map((d) => `${d.brand} (${d.voucherCode})`)
      .join(', ')}.`;
  } else if (intent === 'social_connect') {
    const incoming = (store.neighbours || []).filter((n) => n.connectionStatus === 'incoming');
    if (incoming.length > 0) {
      const acceptedNames = [];
      for (const nbr of incoming) {
        nbr.connectionStatus = 'connected';
        nbr.mutualCount = (nbr.mutualCount || 0) + 1;
        acceptedNames.push(nbr.name);
        if (!store.whatsappContacts.some((c) => c.phone === nbr.whatsapp)) {
          store.whatsappContacts.unshift({
            id: makeId('wa-c'),
            name: `${nbr.name} (Neighbour)`,
            role: nbr.roleLabel,
            phone: nbr.whatsapp,
            group: false,
            tags: ['Neighbour', 'Social'],
          });
        }
      }
      mutated = true;
      const first = incoming[0];
      waLink = buildWaLink(
        first.whatsapp,
        `Hi ${first.name}! Just accepted your People Next Door invite on Home365AI — great to connect as neighbours in ${store.profile.postcode}!`
      );
      pushStep(
        'accept_neighbour_invites',
        `Accepted ${incoming.length} incoming People Next Door invite(s)`,
        `Connected with ${acceptedNames.join(' & ')} and synced them to your WhatsApp directory.`
      );
      summary = `Accepted ${incoming.length} pending People Next Door networking invite(s) (${acceptedNames.join(
        ' and '
      )}) and added them to your WhatsApp contacts!`;
    } else {
      const discoverable = (store.neighbours || []).find((n) => n.connectionStatus === 'none');
      if (discoverable) {
        discoverable.connectionStatus = 'outgoing';
        discoverable.inviteNote = `Hi ${discoverable.name}! Home365AI suggested we connect as nearby neighbours in ${store.profile.postcode}.`;
        mutated = true;
        pushStep(
          'send_neighbour_invite',
          `Sent social networking invite to ${discoverable.name}`,
          `${discoverable.street} • Shared interests: ${discoverable.interests.join(', ')}.`
        );
        summary = `No incoming invites were waiting, so I sent a friendly People Next Door connection invite to ${discoverable.name} (${discoverable.street}).`;
      } else {
        pushStep('check_neighbours', 'Checked People Next Door network', 'All nearby neighbours are already connected or invited.');
        summary = 'You are already connected with or have invited everyone currently listed in People Next Door!';
      }
    }
  } else if (intent === 'trader_autopilot') {
    const pendingJobs = (store.bookings || []).filter((b) => b.status === 'requested');
    for (const job of pendingJobs) {
      job.status = 'confirmed';
    }
    const pausedServices = (store.services || []).filter((s) => s.acceptingJobs === false);
    for (const srv of pausedServices) {
      srv.acceptingJobs = true;
    }
    const primaryService = store.services[0];
    const waText = `Hi! ${store.profile.householdName} (Local Trader on Home365AI) has confirmed upcoming bookings and has availability this week across ${store.profile.postcode}. Message us anytime for fixed quotes!`;
    waLink = buildWaLink(store.profile.whatsappNumber, waText);
    if (pendingJobs.length > 0 || pausedServices.length > 0) {
      mutated = true;
    }
    pushStep(
      'confirm_trader_bookings',
      `Reviewed & confirmed ${pendingJobs.length} pending booking(s)`,
      pendingJobs.length > 0
        ? `Confirmed: ${pendingJobs.map((j) => `${j.customerName} (${j.preferredDate})`).join(', ')}.`
        : `All ${store.bookings.length} active customer & warranty jobs are already confirmed.`
    );
    pushStep(
      'verify_trader_availability',
      'Verified Local Trader Studio visibility & Auto-Warranty readiness',
      `${primaryService?.businessName || 'Your trade listing'} is live, accepting jobs, and armed for pre-expiry warranty dispatches.`
    );
    summary = `Local Trader Autopilot complete: ${
      pendingJobs.length > 0 ? `confirmed ${pendingJobs.length} pending customer booking(s)` : 'all active bookings are confirmed'
    }, ensured your trade listings are accepting jobs, and prepared your WhatsApp customer ETA message.`;
  } else if (intent === 'travel_plan') {
    const topTrip = store.travelIdeas[0];
    const railDeal = (store.deals || []).find((d) => d.category === 'Travel & Days Out');
    pushStep(
      'select_family_trip',
      `Matched top family getaway: ${topTrip?.title || 'UK Coastal Break'}`,
      `Est. budget £${topTrip?.estimatedBudget || 890} (${topTrip?.duration || '4–6 nights'}) • ${topTrip?.moneySavingTip || ''}`
    );
    if (railDeal) {
      pushStep(
        'apply_travel_voucher',
        'Paired with active Travel & Days Out voucher',
        `Use code ${railDeal.voucherCode} (${railDeal.discountBadge}) to save ~£${railDeal.estimatedSaving}.`
      );
    }
    waLink = buildWaLink(
      store.profile.whatsappNumber,
      `Family Holiday Idea from Home365AI Agent: ${topTrip?.title} (${topTrip?.destination}) — Budget ~£${topTrip?.estimatedBudget}. Tip: ${topTrip?.moneySavingTip}`
    );
    summary = `Planned your next family getaway: "${topTrip?.title}" (~£${topTrip?.estimatedBudget})${
      railDeal ? ` stacked with voucher ${railDeal.voucherCode} (saves ~£${railDeal.estimatedSaving})` : ''
    }, and prepared a WhatsApp summary to share with the family.`;
  } else if (intent === 'whatsapp_dispatch') {
    const contact = store.whatsappContacts[0];
    const body = String(prompt || '').length > 12
      ? `Home365AI Update from ${store.profile.memberName}: ${prompt}`
      : `Quick household check-in from ${store.profile.memberName} via Home365AI — all schedules and reminders are up to date!`;
    waLink = buildWaLink(contact?.phone || store.profile.whatsappNumber, body);
    store.whatsappMessages.unshift({
      id: makeId('wmsg'),
      contactName: contact?.name || store.profile.householdName,
      phone: contact?.phone || store.profile.whatsappNumber,
      category: 'AI Agent WhatsApp',
      body,
      direction: 'outbound',
      status: 'delivered',
      channel: 'AI Agent + WhatsApp Ready',
      sentAt: new Date().toISOString(),
      waLink,
    });
    mutated = true;
    pushStep(
      'compose_whatsapp',
      `Drafted & logged WhatsApp message to ${contact?.name || 'Household Group'}`,
      body.slice(0, 140)
    );
    summary = `Drafted and logged your WhatsApp message for ${contact?.name || store.profile.householdName}. Tap "Open in WhatsApp" to send immediately.`;
  } else if (intent === 'publish_seo_guide' || intent === 'community_briefing') {
    const secHigh = (store.securityAlerts || []).filter((a) => a.severity === 'high');
    const slug = `local-household-briefing-${store.profile.postcode.split(' ')[0].toLowerCase()}-${Date.now().toString().slice(-4)}`;
    const title = `${store.profile.town} Weekly Home, Safety & Savings Briefing (${todayIso})`;
    store.contentGuides.unshift({
      id: makeId('guide'),
      slug,
      title,
      category: 'Home Bills & Energy',
      audience: 'Homeowners & Tenants',
      region: `${store.profile.town}, United Kingdom`,
      readTime: '3 min read',
      updatedAt: todayIso,
      author: 'Home365AI Agent',
      metaDescription: `Local ${store.profile.town} briefing covering ${secHigh.length} priority neighbourhood alerts, energy bill switches, and upcoming community events.`,
      quickAnswer: `${store.profile.town} (${store.profile.postcode}) households have ${secHigh.length} high-priority safety advisories this week alongside £611/yr in quick utility switches and ${(store.events || []).length} upcoming family & community events.`,
      keyFacts: [
        `${secHigh.length} high-priority local safety alerts active near ${store.profile.postcode}.`,
        `${(store.deals || []).length} verified UK household vouchers active in Deals & Vouchers.`,
      ],
      sections: [
        {
          heading: 'Local Neighbourhood & Savings Highlights',
          body: `Generated automatically by Home365AI Agent for ${store.profile.town}. Review doorstep parcel advisories, lock in smart energy and broadband renewals, and RSVP to upcoming street events.`,
        },
      ],
      faqs: [
        {
          question: `How can ${store.profile.town} residents stay updated on local alerts?`,
          answer: 'Check the Calendar & Safety tab or join your street WhatsApp hub inside Home365AI.',
        },
      ],
    });
    mutated = true;
    pushStep(
      'publish_geo_guide',
      'Published indexable SEO/GEO neighbourhood briefing',
      `Live at /guides/${slug} with canonical tags, sitemap entry, and FAQPage JSON-LD.`
    );
    summary = `Published a fresh indexable SEO/GEO local briefing "${title}" at /guides/${slug} summarising ${secHigh.length} priority safety alerts and local savings.`;
  } else if (intent === 'family_planner') {
    const openTasks = store.tasks.filter((t) => !t.completed);
    const totalPts = store.children.reduce((s, c) => s + (c.rewardStars || 0), 0);
    const nextEvent = store.events[0];
    pushStep(
      'audit_family_schedule',
      'Reviewed kids’ points, chores & upcoming events',
      `${store.children.length} child profiles (${totalPts} combined points) • ${openTasks.length} open chores • Next event: ${nextEvent?.title || 'None'}.`
    );
    const waText = `Family Schedule Digest (${store.profile.householdName}): ${openTasks.length} open tasks, ${totalPts} kids’ reward points earned, and next event "${nextEvent?.title}" on ${nextEvent?.date}.`;
    waLink = buildWaLink(store.profile.whatsappNumber, waText);
    pushStep(
      'prepare_family_digest',
      'Built family WhatsApp weekly digest',
      'Ready to share with household members and school carpool parents.'
    );
    summary = `Family digest ready: your children have earned ${totalPts} combined reward points, ${openTasks.length} household tasks remain open, and "${nextEvent?.title}" is coming up on ${nextEvent?.date}.`;
  } else {
    // full_home_autopilot
    const monthlyBills = store.bills.reduce((s, b) => s + b.monthlyAmount, 0);
    const openFines = (store.fines || []).filter((f) => f.status !== 'resolved');
    const unassignedWarranties = (store.warranties || []).filter((w) => w.autoAssignStatus !== 'assigned');
    const incomingNbrs = (store.neighbours || []).filter((n) => n.connectionStatus === 'incoming');

    pushStep(
      'audit_bills_and_savings',
      `Scanned ${residency === 'tenant' ? 'Tenant' : 'Homeowner'} bills & savings`,
      `£${monthlyBills.toFixed(2)}/mo active bills • ${store.savingsTips.filter((t) => !t.applied).length} quick switches ready.`
    );
    pushStep(
      'check_warranties_and_fines',
      'Checked expiring warranties & UK fine deadlines',
      `${unassignedWarranties.length} warranties ready for trader auto-assign • ${openFines.length} open fine deadlines.`
    );
    pushStep(
      'check_people_next_door',
      'Checked People Next Door & local alerts',
      `${incomingNbrs.length} incoming neighbour invites waiting • ${(store.securityAlerts || []).length} local safety notices.`
    );
    summary = `Full Home365AI Agent Sweep complete for ${store.profile.memberName} (${userType.replace(
      '_',
      ' '
    )}): £${monthlyBills.toFixed(2)}/mo bills tracked, ${unassignedWarranties.length} warranty(ies) ready for trader auto-assign, ${
      openFines.length
    } open fine watches, and ${incomingNbrs.length} pending People Next Door invite(s). Use any 1-click Agent Mission to execute actions automatically!`;
  }

  const run = {
    id: makeId('run'),
    prompt: String(prompt || missionId || 'Run AI Agent Mission').slice(0, 260),
    userType,
    mode: `Agentic Tool Plan (${intent})`,
    createdAt: new Date().toISOString(),
    summary,
    mutated,
    waLink,
    steps,
  };

  store.agentRuns = store.agentRuns || [];
  store.agentRuns.unshift(run);
  if (store.agentRuns.length > 25) {
    store.agentRuns = store.agentRuns.slice(0, 25);
  }

  return run;
}
