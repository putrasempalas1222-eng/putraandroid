export interface ApiKey {
  id: string;
  key: string;
  uid: string;
  email: string;
  status: 'active' | 'revoked';
  createdAt: any; // Firestore Timestamp or Date
  lastUsedAt: any; // Firestore Timestamp or Date | null
  appName: string;
  note?: string;
  tokenLimit?: number;
  tokenRemaining?: number;
  tokensUsed?: number;
  tokenUpdatedAt?: any;
  tokenResetAt?: any;
  tokenLastResetAt?: any;
  tokenPeriod?: 'monthly';
}

export interface ValidationResult {
  valid: boolean;
  uid?: string;
  email?: string;
  status?: string;
  message?: string;
  timestamp?: string;
  tokenLimit?: number;
  tokenRemaining?: number;
  tokensUsed?: number;
  chargedTokens?: number;
  tokenResetAt?: string;
  tokenLastResetAt?: string;
}
