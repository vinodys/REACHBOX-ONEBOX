// --- In src/server.ts ---

import 'dotenv/config'; 
import express, { Request, Response } from 'express';
import { SearchService } from './services/SearchService';
import { ImapSyncService } from './services/ImapSyncService';
import { AIService } from './services/AiService'; 
import { VectorService } from './services/VectorService'; 
import { ImapAccount } from './utils/types'; 
import { getConfig } from './config/index'; 

const PORT = getConfig().port;
const app = express();
app.use(express.json());

// Dependency Injection: Instantiate Core Services
const searchService = new SearchService();

// Step 1: Instantiate AI Service (It needs no initial dependencies)
const aiService = new AIService(); 

// Step 2: Instantiate Vector Service, passing the embedding method from AIService
// FIX: .bind(aiService) ensures 'this' context is correct when VectorService calls generateEmbedding
const vectorService = new VectorService(aiService.generateEmbedding.bind(aiService)); 

// Step 3: Inject the fully initialized VectorService back into the AI Service
aiService.setVectorService(vectorService); 

// Start the IMAP real-time sync service
new ImapSyncService(searchService, aiService).start();
console.log('IMAP Sync Service initialized and starting connection...');

// ... (All API routes below, using searchService and aiService) ...

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});