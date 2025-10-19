import Imap from 'imap';
import { ImapAccount, EmailDocument, AiCategory } from '../utils/types';
import { SearchService } from './SearchService';
import { AIService } from './AiService';
import { logger } from '../utils/logger';
import { getConfig } from '../config/index';

interface ImapConfig {
    host: string;
    port: number;
    user: string;
    password: string;
    tls: boolean;
    tlsOptions: {
        rejectUnauthorized: boolean;
    };
}

const accountConfig: ImapConfig = {
    host: getConfig().imap.host,
    port: getConfig().imap.port,
    user: getConfig().imap.user,
    password: getConfig().imap.password,
    tls: true,
    tlsOptions: { rejectUnauthorized: false }
};

export class ImapSyncService {
    private client: any = null;
    private searchService: SearchService;
    private aiService: AIService;
    private isConnecting: boolean = false;
    private retryTimeout: NodeJS.Timeout | null = null;
    private static readonly RETRY_DELAY = 15000; // 15 seconds between retries

    constructor(searchService: SearchService, aiService: AIService) {
        this.searchService = searchService;
        this.aiService = aiService;
    }

    private createClient(): any {
        return new Imap({
            user: accountConfig.user,
            password: accountConfig.password,
            host: accountConfig.host,
            port: accountConfig.port,
            tls: accountConfig.tls,
            tlsOptions: accountConfig.tlsOptions,
            connTimeout: 10000,
            authTimeout: 5000
        });
    }

    public async start(): Promise<void> {
        if (this.isConnecting) {
            logger.info('Already attempting to connect...');
            return;
        }

        this.isConnecting = true;
        
        try {
            if (this.client) {
                try {
                    this.client.end();
                } catch (e) {
                    // Ignore end errors
                }
            }

            this.client = this.createClient();
            
            this.client.once('ready', () => {
                logger.info(`IMAP connection successful for ${accountConfig.user}`);
                this.isConnecting = false;
                if (this.retryTimeout) {
                    clearTimeout(this.retryTimeout);
                    this.retryTimeout = null;
                }
                this.initialSyncAndIdle().catch((err: Error) => {
                    logger.error('Error in initial sync:', err);
                });
            });

            this.client.once('error', (err: Error) => {
                logger.error('IMAP connection error:', err);
                this.isConnecting = false;
                this.reconnect();
            });

            this.client.once('end', () => {
                logger.info('IMAP connection ended');
                this.isConnecting = false;
                this.reconnect();
            });

            this.client.connect();
        } catch (error) {
            logger.error('Error during connection setup:', error);
            this.isConnecting = false;
            this.reconnect();
        }
    }

    private reconnect(): void {
        if (this.retryTimeout) {
            clearTimeout(this.retryTimeout);
        }
        this.retryTimeout = setTimeout(() => this.start(), ImapSyncService.RETRY_DELAY);
    }

    private async initialSyncAndIdle(): Promise<void> {
        const MOCK_ID = 'MOCK-INIT-1';
        const mockEmail: EmailDocument = {
            id: MOCK_ID,
            messageId: MOCK_ID + '@mock.com',
            accountId: accountConfig.user,
            folder: 'INBOX',
            subject: 'Welcome to ReachInbox',
            body: 'Thank you for signing up!',
            from: { address: 'team@reachinbox.com' },
            to: [{ address: accountConfig.user }],
            cc: [],
            bcc: [],
            date: new Date('2025-10-15T10:00:00Z'),
            aiCategory: 'Uncategorized',
            indexedAt: new Date()
        };

        await this.processEmail(mockEmail);
        logger.info('Initial sync complete. Entering IDLE mode...');
    }

    private async processEmail(email: EmailDocument): Promise<void> {
        try {
            // 1. Indexing
            await this.searchService.indexEmail(email);

            // 2. AI Categorization
            const { category } = await this.aiService.categorizeEmail({
                subject: email.subject,
                body: email.body,
                from: email.from.address,
                to: email.to
            });

            email.aiCategory = category as AiCategory;

            // 3. Update with Category
            await this.searchService.indexEmail(email);
            logger.info(`Email ${email.id} categorized as: ${category}`);

            // 4. Integration Logic
            if (category === 'Interested') {
                // ... (Webhook trigger logic) ...
            }
        } catch (error) {
            logger.error('Error processing email:', error);
            throw error;
        }
    }
}