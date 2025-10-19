export const Utils = {
    sanitizeEmailContent: (text: string): string => {
        if (!text) return '';
        return text.replace(/<[^>]*>?/gm, ' ').replace(/\s\s+/g, ' ').trim();
    },

    isLikelySpam: (email: { subject: string, body: string, from: { address: string } }): boolean => {
        if (email.subject.includes('$$$')) return true;
        if (email.from.address.endsWith('.xyz') || email.from.address.endsWith('.online')) return true;
        return false;
    },

    retryWithBackoff: async <T>(fn: () => Promise<T>, retries: number, delayMs: number): Promise<T> => {
        for (let i = 0; i < retries; i++) {
            try {
                return await fn();
            } catch (error: any) {
                if (i === retries - 1) throw error; 
                const waitTime = delayMs * Math.pow(2, i);
                await new Promise(resolve => setTimeout(resolve, waitTime));
            }
        }
        throw new Error('Retry failed');
    }
};