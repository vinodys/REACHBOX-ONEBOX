// Type definitions for mailjs
declare module 'mailjs' {
    export interface ClientOptions {
        host: string;
        port: number;
        secure: boolean;
    }

    export interface Message {
        id: string;
        from: string;
        to: string[];
        subject: string;
        body: string;
        date: Date;
        flags?: string[];
    }

    export interface IdleHandler {
        start(): Promise<void>;
        stop(): void;
        on(event: string, callback: (message: any) => void): void;
    }

    export class Client {
        constructor(options: ClientOptions);
        connect(): Promise<void>;
        disconnect(): Promise<void>;
        login(user: string, password: string): Promise<void>;
        getMessages(folder?: string): Promise<Message[]>;
        idle(): IdleHandler;
    }
}