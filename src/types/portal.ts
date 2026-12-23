export type UserType = 'member' | 'local_trader' | 'admin' | 'homeowner' | 'tenant' | 'community_host';

export interface HouseholdProfile {
  householdName: string;
  memberName: string;
  userType: UserType;
  residencyType: 'homeowner' | 'tenant';
  postcode: string;
  town: string;
  whatsappNumber: string;
  currency: string;
  membershipTier: 'free' | 'plus' | 'family_pro';
  billingCycle: 'monthly' | 'annual';
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  householdName: string;
  userType: UserType;
  residencyType: 'homeowner' | 'tenant';
  postcode: string;
  town: string;
  whatsappNumber: string;
  membershipTier: 'free' | 'plus' | 'family_pro';
  billingCycle: 'monthly' | 'annual';
  suspended?: boolean;
  createdAt: string;
}

export interface NeighbourProfile {
  id: string;
  name: string;
  street: string;
  postcode: string;
  distance: string;
  userType: UserType;
  roleLabel: string;
  bio: string;
  interests: string[];
  whatsapp: string;
  mutualCount: number;
  connectionStatus: 'none' | 'incoming' | 'outgoing' | 'connected';
  inviteNote: string;
}

export interface FriendInvite {
  id: string;
  friendName: string;
  contact: string;
  suggestedRole: UserType;
  note: string;
  status: 'sent' | 'joined';
  sentAt: string;
}

export interface MembershipPlan {
  id: 'free' | 'plus' | 'family_pro';
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  badge: string;
  tagline: string;
  features: string[];
}

export interface SavingChecklistItem {
  id: string;
  label: string;
  saving: number;
  completed: boolean;
}

export interface SavingArea {
  id: string;
  title: string;
  audience: 'homeowner' | 'tenant' | 'both';
  category: string;
  difficulty: string;
  ukSchemeNote: string;
  summary: string;
  checklist: SavingChecklistItem[];
}

export interface Bill {
  id: string;
  provider: string;
  category: string;
  monthlyAmount: number;
  dueDay: number;
  dueDate: string;
  status: 'paid' | 'due_soon' | 'overdue';
  contractEnds: string;
  autoPay: boolean;
  potentialSavingYearly: number;
  notes: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  monthlyContribution: number;
  targetDate: string;
  category: string;
}

export interface SavingsTip {
  id: string;
  title: string;
  provider: string;
  estimatedYearlySaving: number;
  effort: string;
  applied: boolean;
  summary: string;
}

export interface ListingPhoto {
  url: string;
  caption: string;
}

export interface MarketplaceListing {
  id: string;
  type: 'car' | 'house';
  transaction: 'sale' | 'rent';
  title: string;
  price: number;
  location: string;
  sellerName: string;
  sellerWhatsapp: string;
  image: string;
  gallery?: ListingPhoto[];
  postedAt: string;
  saved: boolean;
  verified: boolean;
  featured?: boolean;
  description: string;
  specs: Record<string, string>;
  inquiries: number;
}

export interface ServiceReview {
  id: string;
  author: string;
  rating: number;
  date: string;
  comment: string;
}

export interface ServiceProvider {
  id: string;
  businessName: string;
  providerName: string;
  category: string;
  rating: number;
  reviewCount: number;
  startingPrice: number;
  priceUnit: string;
  responseTime: string;
  coverage: string;
  accreditation: string;
  whatsapp: string;
  warrantyPartner?: boolean;
  acceptingJobs?: boolean;
  featured?: boolean;
  image: string;
  summary: string;
  reviews: ServiceReview[];
}

export interface ServiceBooking {
  id: string;
  serviceId: string;
  businessName: string;
  customerName: string;
  preferredDate: string;
  timeSlot: string;
  notes: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled';
  depositPaid?: boolean;
  createdAt: string;
}

export interface ContentGuide {
  id: string;
  slug: string;
  title: string;
  category: string;
  audience: string;
  region: string;
  readTime: string;
  updatedAt: string;
  author: string;
  metaDescription: string;
  quickAnswer: string;
  keyFacts: string[];
  sections: { heading: string; body: string }[];
  faqs: { question: string; answer: string }[];
}

export interface DealOffer {
  id: string;
  title: string;
  brand: string;
  category: string;
  discountBadge: string;
  voucherCode: string;
  memberTier: 'free' | 'plus';
  estimatedSaving: number;
  expiresAt: string;
  claims: number;
  summary: string;
  terms: string;
}

export interface WarrantyRecord {
  id: string;
  itemName: string;
  brand: string;
  model: string;
  serialNumber: string;
  category: string;
  purchaseDate: string;
  expiryDate: string;
  warrantyYears: number;
  autoAssignEnabled: boolean;
  autoAssignDaysBefore: number;
  assignedServiceId: string;
  assignedBusinessName: string;
  autoAssignStatus: 'armed' | 'assigned' | 'resolved';
  scanSource: string;
  notes: string;
}

export interface SecurityAlert {
  id: string;
  title: string;
  category: string;
  severity: 'high' | 'advisory' | 'resolved';
  location: string;
  reportedBy: string;
  verified: boolean;
  reportedAt: string;
  confirmations: number;
  confirmed: boolean;
  advice: string;
}

export interface FineAlert {
  id: string;
  title: string;
  fineType: string;
  authority: string;
  reference: string;
  amountAtRisk: number;
  discountedAmount: number;
  dueDate: string;
  status: 'action_needed' | 'upcoming' | 'appealing' | 'resolved';
  whatsappAlert: boolean;
  notes: string;
}

export interface HouseWorkItem {
  id: string;
  title: string;
  category: string;
  dueDate: string;
  frequency: string;
  assignedTo: string;
  estimatedCost: number;
  completed: boolean;
}

export interface TravelIdea {
  id: string;
  title: string;
  destination: string;
  region: string;
  duration: string;
  bestSeason: string;
  estimatedBudget: number;
  kidAges: string;
  travelTime: string;
  image: string;
  saved: boolean;
  moneySavingTip: string;
  highlights: string[];
}

export interface WhatsAppContact {
  id: string;
  name: string;
  role: string;
  phone: string;
  group: boolean;
  tags: string[];
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  category: string;
  body: string;
}

export interface WhatsAppMessage {
  id: string;
  contactName: string;
  phone: string;
  category: string;
  body: string;
  direction: 'outbound' | 'inbound';
  status: string;
  channel: string;
  sentAt: string;
  waLink: string;
}

export interface ChildClub {
  day: string;
  time: string;
  activity: string;
}

export interface ChildAchievement {
  id: string;
  type: 'Task' | 'Activity' | 'Homework' | 'School Result';
  title: string;
  points: number;
  date: string;
}

export interface ChildRewardOption {
  id: string;
  title: string;
  cost: number;
}

export interface ChildProfile {
  id: string;
  name: string;
  age: number;
  school: string;
  yearGroup: string;
  allergies: string;
  emergencyContact: string;
  rewardStars: number;
  clubs: ChildClub[];
  achievements?: ChildAchievement[];
  redeemedRewards?: { id: string; title: string; cost: number; date: string }[];
}

export interface HomeTask {
  id: string;
  title: string;
  assignee: string;
  category: 'Home' | 'Child';
  dueDate: string;
  completed: boolean;
  stars: number;
}

export interface PortalEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  scope: 'Family & Child' | 'Community';
  host: string;
  attendees: number;
  rsvpStatus: 'going' | 'interested' | 'none';
  image: string;
  description: string;
}

export interface DiscussionReply {
  id: string;
  author: string;
  createdAt: string;
  body: string;
}

export interface DiscussionPost {
  id: string;
  title: string;
  category: string;
  author: string;
  postcode: string;
  createdAt: string;
  upvotes: number;
  upvoted: boolean;
  body: string;
  replies: DiscussionReply[];
}

export interface AgentRule {
  id: string;
  name: string;
  audience: 'all' | UserType;
  description: string;
  enabled: boolean;
  lastRunAt: string;
  missionId: string;
}

export interface AgentStep {
  id: string;
  tool: string;
  title: string;
  status: 'done' | 'running' | 'failed';
  detail: string;
}

export interface AgentRun {
  id: string;
  prompt: string;
  userType: UserType;
  mode: string;
  createdAt: string;
  summary: string;
  mutated: boolean;
  waLink: string;
  steps: AgentStep[];
}

export interface FrontendConfig {
  siteName: string;
  tagline: string;
  supportEmail: string;
  themePreset: 'forest' | 'navy' | 'terracotta' | 'emerald';
  announcementEnabled: boolean;
  announcementText: string;
  announcementCtaLabel: string;
  announcementCtaTab: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  enabledModules: {
    money: boolean;
    home_ops: boolean;
    market: boolean;
    family: boolean;
    community: boolean;
    aiAgent: boolean;
    deals: boolean;
    neighbours: boolean;
  };
  stripeConfig: {
    currency: string;
    enableMemberships: boolean;
    enableListingBoosts: boolean;
    enableTraderSpotlight: boolean;
    enableServiceDeposits: boolean;
    listingBoostPrice: number;
    traderSpotlightPrice: number;
    serviceDepositPrice: number;
  };
}

export interface PaymentRecord {
  id: string;
  sessionId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  userType: UserType;
  paymentType: 'membership' | 'listing_boost' | 'trader_spotlight' | 'service_deposit';
  billingCycle?: 'monthly' | 'annual';
  itemTitle: string;
  amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'refunded';
  gatewayMode: string;
  cardLast4?: string;
  referenceId: string;
  createdAt: string;
  refundedAt?: string;
}

export interface GeoArea {
  id: string;
  slug: string;
  postcode: string;
  town: string;
  region: string;
  lat: number;
  lng: number;
  headline: string;
  summary: string;
  updatedAt: string;
}

export interface SeoSitemapSummary {
  totalUrls: number;
  sitemapUrl: string;
  robotsUrl: string;
  bySection: Record<string, number>;
  recentUrls: {
    path: string;
    loc: string;
    section: string;
    priority: string;
    lastmod: string;
  }[];
  autoSyncEnabled: boolean;
  generatedAt: string;
}

export interface StripeGatewayInfo {
  liveConfigured: boolean;
  publishableKeyConfigured: boolean;
  webhookConfigured: boolean;
  publishableKey?: string;
  publishableKeyMasked?: string;
  secretKeyMasked?: string;
  webhookSecretMasked?: string;
  keyMode?: 'live' | 'test' | 'sandbox';
  source?: 'admin_panel' | 'env' | 'sandbox';
  updatedAt?: string;
  webhookUrl?: string;
  mode: string;
}

export interface EmergencyNumber {
  id: string;
  number: string;
  dialHref: string;
  shortLabel: string;
  title: string;
  category: string;
  priority: 'critical' | 'urgent' | 'standard';
  whenToCall: string;
}

export interface GovtBenefit {
  id: string;
  slug: string;
  title: string;
  department: string;
  category: string;
  audience: 'all' | 'homeowner' | 'tenant' | 'family' | 'job_loss';
  estimatedYearlyValue: number;
  incomeCapNote: string;
  eligibilitySummary: string;
  howToClaim: string;
  officialUrl: string;
  claimStatus: 'eligible' | 'claimed' | 'not_applicable';
  updatedAt: string;
}

export interface JobLossChecklistItem {
  id: string;
  step: string;
  title: string;
  detail: string;
  completed: boolean;
}

export interface AdminAuditEntry {
  id: string;
  actor: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface LatestUpdate {
  id: string;
  slug: string;
  title: string;
  category: string;
  urgency: 'action_needed' | 'new_rule' | 'money_saver';
  effectiveDate: string;
  source: string;
  summary: string;
  whatToDo: string;
  read: boolean;
}

export interface ConsumerRight {
  id: string;
  slug: string;
  title: string;
  lawReference: string;
  category: string;
  deadlineWindow: string;
  summary: string;
  keyRights: string[];
  escalationBody: string;
}

export interface PortalData {
  currentUser: AuthUser | null;
  profile: HouseholdProfile;
  frontendConfig: FrontendConfig;
  stripeGateway: StripeGatewayInfo;
  seoSummary?: SeoSitemapSummary;
  geoAreas?: GeoArea[];
  emergencyNumbers?: EmergencyNumber[];
  govtBenefits?: GovtBenefit[];
  jobLossChecklist?: JobLossChecklistItem[];
  latestUpdates?: LatestUpdate[];
  consumerRights?: ConsumerRight[];
  payments: PaymentRecord[];
  membershipPlans: MembershipPlan[];
  bills: Bill[];
  savingsGoals: SavingsGoal[];
  savingsTips: SavingsTip[];
  savingAreas: SavingArea[];
  listings: MarketplaceListing[];
  services: ServiceProvider[];
  bookings: ServiceBooking[];
  contentGuides: ContentGuide[];
  deals: DealOffer[];
  warranties: WarrantyRecord[];
  securityAlerts: SecurityAlert[];
  fines: FineAlert[];
  houseWorks: HouseWorkItem[];
  travelIdeas: TravelIdea[];
  childRewards: ChildRewardOption[];
  whatsappContacts: WhatsAppContact[];
  whatsappTemplates: WhatsAppTemplate[];
  whatsappMessages: WhatsAppMessage[];
  children: ChildProfile[];
  tasks: HomeTask[];
  events: PortalEvent[];
  discussions: DiscussionPost[];
  neighbours: NeighbourProfile[];
  friendInvites: FriendInvite[];
  agentRules: AgentRule[];
  agentRuns: AgentRun[];
  whatsappConfig: {
    cloudApiConfigured: boolean;
    mode: string;
  };
}

export type PortalTab =
  | 'overview'
  | 'agent'
  | 'admin'
  | 'money'
  | 'benefits'
  | 'home_ops'
  | 'market'
  | 'family'
  | 'community'
  | 'bills'
  | 'calendar'
  | 'alerts'
  | 'marketplace'
  | 'services'
  | 'deals'
  | 'membership'
  | 'content'
  | 'whatsapp'
  | 'discussions'
  | 'neighbours';
