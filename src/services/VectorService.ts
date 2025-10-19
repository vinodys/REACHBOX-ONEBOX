import { QdrantClient } from '@qdrant/qdrant-js';
import { logger } from '../utils/logger';

// Type definition for the embedding function
type EmbeddingFunction = (text: string) => Promise<number[]>;

interface PointStruct {
    id: number | string;
    vector: number[];
    payload?: Record<string, any>;
}

// Configuration
const QDRANT_HOST = 'localhost';
const QDRANT_PORT = 6333;
const QDRANT_COLLECTION = 'product_knowledge';

export class VectorService {
    private qdrantClient: QdrantClient;
    private generateEmbedding: EmbeddingFunction; // Stored dependency

    // Constructor requires the embedding function
    constructor(generateEmbedding: EmbeddingFunction) { 
        this.qdrantClient = new QdrantClient({ host: QDRANT_HOST, port: QDRANT_PORT });
        this.generateEmbedding = generateEmbedding;
        this.initializeQdrantKnowledgeBase().catch(err => {
            logger.error('Failed to initialize Qdrant knowledge base', err);
        });
    }

    private async initializeQdrantKnowledgeBase() {
        const collections = await this.qdrantClient.getCollections();
        if (collections.collections.some(c => c.name === QDRANT_COLLECTION)) {
            logger.info(`Qdrant collection '${QDRANT_COLLECTION}' already exists.`);
            return;
        }

        logger.info(`Creating Qdrant collection '${QDRANT_COLLECTION}'...`);
        
        await this.qdrantClient.createCollection(QDRANT_COLLECTION, {
            vectors: { size: 768, distance: 'Cosine' }
        });
        
        const productData = [
            "Our flagship product is the ReachInbox Onebox, an AI-powered email client.",
            "To book a meeting, please use this link: https://calendly.com/reachinbox-demo",
            "Pricing starts at $29/month for the basic plan, and enterprise plans are custom.",
        ];
        
        const points: PointStruct[] = [];
        
        for (let i = 0; i < productData.length; i++) {
            const text = productData[i];
            const vector = await this.generateEmbedding(text); // Uses injected function
            
            points.push({
                id: i + 1,
                vector: vector,
                payload: { text: text }
            });
        }

        await this.qdrantClient.upsert(QDRANT_COLLECTION, { 
            wait: true, 
            points: points 
        });
        
        logger.info(`Qdrant collection '${QDRANT_COLLECTION}' created and populated.`);
    }

    public async retrieveContext(queryVector: number[]): Promise<string[]> {
        const searchResult = await this.qdrantClient.search(QDRANT_COLLECTION, {
            vector: queryVector,
            limit: 3, 
            score_threshold: 0.7, 
            with_payload: true 
        });

        const retrievedContext = searchResult
            .map(hit => hit.payload?.text)
            .filter(text => typeof text === 'string') as string[];

        return retrievedContext;
    }
}