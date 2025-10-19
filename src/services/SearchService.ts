import { Client } from '@elastic/elasticsearch';
import { EmailDocument } from '../utils/types'; 

const ELASTIC_INDEX = 'emails';

export class SearchService {
    private client: Client;

    constructor() {
        this.client = new Client({ 
            node: 'http://localhost:9200',
            maxRetries: 3,
            requestTimeout: 30000,
            headers: {
                'accept': 'application/vnd.elasticsearch+json;compatible-with=8'
            }
        });
        this.initializeIndex().catch(console.error);
    }

    private async initializeIndex(): Promise<void> {
        const exists = await this.client.indices.exists({ index: ELASTIC_INDEX });
        
        // FIX 1: Use the presence of 'acknowledged' (or lack of error) to determine existence
        // In Elasticsearch 8.x, a successful call to .exists() returns 200/true, otherwise 404/false.
        // We catch the error on 404/400 to trigger creation.
        try {
            await this.client.indices.get({ index: ELASTIC_INDEX });
            console.log(`Index '${ELASTIC_INDEX}' already exists.`);
        } catch (error: any) {
            if (error.statusCode === 404) {
                console.log(`Creating index '${ELASTIC_INDEX}'...`);
                await this.client.indices.create({
                    index: ELASTIC_INDEX,
                    mappings: {
                        properties: {
                            subject: { type: 'text' }, body: { type: 'text' },
                            accountId: { type: 'keyword' }, folder: { type: 'keyword' },
                            date: { type: 'date' }, aiCategory: { type: 'keyword' }
                        }
                    }
                });
                console.log('Index created.');
            } else {
                throw error; // Re-throw if it's another type of connection error
            }
        }
    }

    public async indexEmail(email: EmailDocument): Promise<void> {
        try {
            await this.client.index({ index: ELASTIC_INDEX, id: email.id, document: { ...email, indexedAt: new Date() } });
        } catch (error) {
            await this.client.update({ index: ELASTIC_INDEX, id: email.id, doc: email, });
        }
    }

    public async getEmailById(id: string): Promise<EmailDocument | null> {
        try {
            const response = await this.client.get({ index: ELASTIC_INDEX, id: id });
            
            // response.found is the correct boolean property in the 8.x client result
            if (!response.found) { return null; }

            // Access properties directly from the response object
            return { ...response._source as EmailDocument, _id: response._id };
        } catch (error: any) {
            // Check for 404 error code explicitly
            if (error.statusCode === 404) { return null; }
            console.error(`Error fetching email by ID ${id}:`, error);
            return null;
        }
    }

    public async searchEmails(query: string, accountId: string, folder: string, page: number = 1, size: number = 10): Promise<{ emails: EmailDocument[], total: number }> {
        const filters: any[] = [];
        if (accountId) { filters.push({ term: { accountId: accountId } }); }
        if (folder) { filters.push({ term: { folder: folder } }); }

        // FIX 2: Re-introduce the correct ES query structure required by the client
        const esQuery = { 
            index: ELASTIC_INDEX, 
            from: (page - 1) * size, 
            size: size, 
            query: {
                bool: {
                    must: query ? [{ multi_match: { query: query, fields: ['subject', 'body'] } }] : [],
                    filter: filters
                }
            },
            sort: [{ date: { order: 'desc' as const } }] // Use 'as const' for strict type checking on sort order
        };
        
        // The client.search call now matches the expected input type
        const response = await this.client.search(esQuery);
        
        // FIX 3: Access total value correctly based on the response type inference
       const total = (response.hits.total as { value: number }).value; // This is now correctly inferred
        const emails = response.hits.hits.map((hit: any) => ({ ...hit._source as EmailDocument, _id: hit._id }));

        return { emails, total };
    }
}