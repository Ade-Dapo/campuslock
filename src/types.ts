export type OrderStatus = 
  | 'CREATED' 
  | 'AWAITING_PAYMENT' 
  | 'PAYMENT_HELD' 
  | 'SELLER_ACCEPTED' 
  | 'IN_PROGRESS' 
  | 'DELIVERED' 
  | 'AWAITING_CONFIRMATION' 
  | 'ISSUE_REPORTED' 
  | 'MUTUAL_RESOLUTION_OFFERED'
  | 'SELLER_RESPONDED' 
  | 'UNDER_ADMIN_REVIEW' 
  | 'RELEASED' 
  | 'REFUNDED' 
  | 'CANCELLED';

export type SubscriptionTier = 'free' | 'starter' | 'growth' | 'power';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  campus: string;
  isVerified: boolean;
  rating: number;
  completedTransactions: number;
  role: 'user' | 'admin';
  payoutMethod?: 'bank_transfer';
  bankDetails?: {
    accountNumber: string;
    bankName: string;
    accountName: string;
  };
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: 'active' | 'past_due' | 'canceled' | 'none';
  subscriptionPeriodEnd?: any;
}

export interface AIUsage {
  id: string;
  userId: string;
  month: string; // YYYY-MM
  count: number;
  limit: number;
}

export interface AIRequestLog {
  id: string;
  userId: string;
  feature: string;
  prompt: string;
  response: string;
  createdAt: any;
  tokensUsed?: number;
}

export interface Listing {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  category: string;
  price: number;
  images: string[];
  location: string;
  type: 'product' | 'service';
  status: 'active' | 'paused' | 'deleted';
  createdAt: any;
}

export interface Order {
  id: string;
  buyerId: string;
  sellerId: string;
  listingId: string;
  amount: number;
  commission: number;
  status: OrderStatus;
  paymentMethod?: 'card' | 'bank_transfer';
  createdAt: any;
  updatedAt: any;
  autoReleaseAt?: any;
  estimatedDelivery?: any;
}

export interface Message {
  id: string;
  orderId?: string;
  conversationId?: string;
  senderId: string;
  text: string;
  createdAt: any;
}

export interface Conversation {
  id: string;
  participants: string[];
  listingId?: string;
  orderId?: string;
  lastMessage?: string;
  updatedAt: any;
  createdAt: any;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'dispute' | 'payment' | 'system' | 'chat';
  link?: string;
  read: boolean;
  createdAt: any;
}

export interface Review {
  id: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  rating: number;
  comment: string;
  createdAt: any;
}

export interface Dispute {
  id: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  reason: 'item_not_delivered' | 'wrong_item' | 'damaged' | 'not_as_described' | 'poor_quality' | 'incomplete' | 'unresponsive' | 'other';
  explanation: string;
  evidence: string[];
  preferredResolution: 'refund' | 'replacement' | 'partial_refund' | 'follow_up';
  partialRefundAmount?: number;
  sellerResponse?: string;
  sellerEvidence?: string[];
  sellerAdmits?: boolean;
  adminResolution?: 'full_refund' | 'partial_refund' | 'release_payment' | 'seller_follow_up' | 'cancel_order';
  adminNotes?: string;
  status: 'open' | 'seller_responded' | 'resolved';
  createdAt: any;
  resolvedAt?: any;
}
