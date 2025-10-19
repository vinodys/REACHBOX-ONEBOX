export const logger = {
    info: (...args: any[]) => console.log('[INFO]', ...args),
    error: (...args: any[]) => console.error('[ERROR]', ...args),
    performance: (label: string, duration: number, data: any) => 
        console.log(`[PERF] ${label}: ${duration}ms`, data),
};