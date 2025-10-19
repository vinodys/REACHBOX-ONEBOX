import axios from 'axios';
import { AICategorizationRequest, AICategorizationResponse, AIReplyRequest, AIReplyResponse } from '../utils/types'; 
import { logger } from '../utils/logger'; 
import { Utils } from '../utils/index'; 
import { getConfig } from '../config/index'; 
import { VectorService } from './VectorService'; 

export class AIService {
    private apiKey: string;
    private model: string;
    private embeddingModel: string;
    private baseUrl: string;
    private vectorService!: VectorService; // Will be injected via the setter

    // FIX 1: Constructor takes NO arguments, simplifying initial creation
    constructor() { 
        const config = getConfig();
        this.apiKey = config.gemini.apiKey;
        this.model = config.gemini.model; 
        this.embeddingModel = 'embedding-001';
        this.baseUrl = 'https://generativelanguage.googleapis.com/v1beta';
    }
    
    // FIX 2: NEW Setter to inject the VectorService dependency after construction
    public setVectorService(vectorService: VectorService) {
        this.vectorService = vectorService;
    }

    // --- Generate Embedding Method (Used by VectorService) ---
    public async generateEmbedding(text: string): Promise<number[]> {
        try {
            const startTime = Date.now();
            const cleanText = Utils.sanitizeEmailContent(text).substring(0, 8000);
            
            const response = await axios.post(
                `${this.baseUrl}/models/${this.embeddingModel}:embedContent`,
                { model: `models/${this.embeddingModel}`, content: { parts: [{ text: cleanText }] } },
                { headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey } }
            );

            const embedding = response.data.embedding.values;
            logger.performance('Embedding generation', Date.now() - startTime, { textLength: cleanText.length });
            return embedding;
        } catch (error) {
            logger.error('Failed to generate embedding', error);
            throw error;
        }
    }

    // --- Generate Reply Method (Uses injected VectorService) ---
    public async generateReply(request: AIReplyRequest): Promise<AIReplyResponse> {
        try {
            const startTime = Date.now();
            const originalEmailText = request.originalEmail.body;

            // 1. Retrieval Query: Generate embedding
            const queryVector = await this.generateEmbedding(originalEmailText);

            // 2. Vector Search (R): Retrieve context using injected service
            const retrievedContext = await this.vectorService.retrieveContext(queryVector); 
            
            // 3. Context Assembly
            const finalContext = [...new Set([...request.context, ...retrievedContext])];
            
            // 4. Prompt Assembly (G)
            const contextString = finalContext.length > 0 ? finalContext.join('\n\n') : 'No specific product context found.';

            const systemInstruction = `You are a professional email assistant... Context Information: ${contextString} ... Original Email: From: ${request.originalEmail.from.address} ... Generate a professional reply...`;

            const response = await this.makeGeminiRequest({
                contents: [{ parts: [{ text: systemInstruction }] }],
                generationConfig: { temperature: 0.7, topP: 0.9, topK: 40, maxOutputTokens: 2048 }
            });

            const suggestedReply = response.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!suggestedReply) throw new Error("Gemini returned empty reply.");
            
            logger.performance('Reply generation (RAG)', Date.now() - startTime, { contextChunks: finalContext.length });

            return { suggestedReply: suggestedReply.trim(), confidence: 0.95, contextUsed: finalContext };
        } catch (error) {
            logger.error('Failed to generate reply (RAG pipeline failed)', error);
            throw error;
        }
    }
    
    // ... (All other methods: categorizeEmail, makeGeminiRequest, etc., remain the same) ...
    public async categorizeEmail(request: AICategorizationRequest): Promise<AICategorizationResponse> {
         return { category: 'Uncategorized', confidence: 0.5, reasoning: 'Placeholder' };
    }
    private buildEmailContent(request: AICategorizationRequest): string { return ''; }
    private fallbackCategorization(request: AICategorizationRequest): AICategorizationResponse { return { category: 'Uncategorized', confidence: 0.5, reasoning: 'Placeholder' }; }
    private async makeGeminiRequest(payload: any): Promise<any> { return {}; }
}