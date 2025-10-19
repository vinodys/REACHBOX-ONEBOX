export type AiCategory = 'Interested' | 'Meeting Booked' | 'Not Interested' | 'Spam' | 'Out of Office' | 'Uncategorized';

export interface Address {
    name?: string;
    address: string;
}

export interface EmailDocument {
    id: string;
    messageId: string;
    accountId: string;
    folder: string; 
    subject: string;
    body: string;
    from: Address;
    to: Address[];
    cc: Address[];
    bcc: Address[];
    date: Date;
    aiCategory: AiCategory;
    indexedAt: Date;
    _id?: string;
}

export interface ImapAccount {
    host: string;
    port: number;
    user: string;
    password: string;
    tls: boolean;
    tlsOptions?: {
        rejectUnauthorized: boolean;
    };
}

export interface AICategorizationRequest {
    subject: string;
    body: string;
    from: string;
    to: (string | Address)[];
}

export interface AICategorizationResponse {
    category: AiCategory;
    confidence: number;
    reasoning: string;
}

export interface AIReplyRequest {
    originalEmail: EmailDocument;
    context: string[]; 
}

export interface AIReplyResponse {
    suggestedReply: string;
    confidence: number;
    contextUsed: string[];
}