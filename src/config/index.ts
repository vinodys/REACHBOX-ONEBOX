import 'dotenv/config';

interface Config {
    port: number;
    imap: { host: string; port: number; user: string; password: string; };
    gemini: { apiKey: string; model: string; };
    integrations: { slackWebhookUrl: string; webhookSiteUrl: string; };
}

const config: Config = {
    port: parseInt(process.env.PORT || '3000', 10),
    imap: {
        host: process.env.IMAP_HOST || '',
        port: parseInt(process.env.IMAP_PORT || '993', 10),
        user: process.env.IMAP_USER || '',
        password: process.env.IMAP_PASSWORD || '',
    },
    gemini: {
        apiKey: process.env.GEMINI_API_KEY || '',
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    },
    integrations: {
        slackWebhookUrl: process.env.SLACK_WEBHOOK_URL || '',
        webhookSiteUrl: process.env.WEBHOOK_SITE_URL || '',
    },
};

export const getConfig = () => config;