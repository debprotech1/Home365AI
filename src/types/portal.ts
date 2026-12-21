export interface HouseholdProfile {
  householdName: string;
  memberName: string;
  residencyType: 'homeowner' | 'tenant';
  postcode: string;
  town: string;
  whatsappNumber: string;
  currency: string;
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
  postedAt: string;
  saved: boolean;
  verified: boolean;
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
  createdAt: string;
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

export interface PortalData {
  profile: HouseholdProfile;
  bills: Bill[];
  savingsGoals: SavingsGoal[];
  savingsTips: SavingsTip[];
  savingAreas: SavingArea[];
  listings: MarketplaceListing[];
  services: ServiceProvider[];
  bookings: ServiceBooking[];
  whatsappContacts: WhatsAppContact[];
  whatsappTemplates: WhatsAppTemplate[];
  whatsappMessages: WhatsAppMessage[];
  children: ChildProfile[];
  tasks: HomeTask[];
  events: PortalEvent[];
  discussions: DiscussionPost[];
  whatsappConfig: {
    cloudApiConfigured: boolean;
    mode: string;
  };
}

export type PortalTab =
  | 'overview'
  | 'bills'
  | 'marketplace'
  | 'services'
  | 'whatsapp'
  | 'family'
  | 'discussions';
