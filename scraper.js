const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');

// Base URL and target page
const BASE_URL = 'https://www.scuolazoo.com';
const TARGET_URL = 'https://www.scuolazoo.com/info-studenti/copiare-a-scuola/temi-attualita-argomenti-tracce-svolte';

// Configuration for retry and rate limiting
const CONFIG = {
    maxRetries: 3,
    baseDelay: 2000, // 2 seconds base delay
    maxDelay: 10000, // 10 seconds max delay
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
};

// Invalid content patterns that indicate rate limiting or blocking
const INVALID_PATTERNS = [
    "Ciao, benvenuto su ScuolaZoo! Come possiamo aiutarti?",
    "Benvenuto su ScuolaZoo",
    "Come possiamo aiutarti?",
    ""
];

// Function to check if content is valid (not rate limited)
function isValidContent(text) {
    if (!text || text.trim().length === 0) return false;

    return !INVALID_PATTERNS.some(pattern =>
        text.toLowerCase().includes(pattern.toLowerCase())
    );
}

// Function to make HTTP request with retry logic
async function makeRequest(url, retryCount = 0) {
    try {
        const response = await axios.get(url, {
            headers: {
                'User-Agent': CONFIG.userAgent,
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                'Accept-Encoding': 'gzip, deflate',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1',
            },
            timeout: 30000 // 30 second timeout
        });

        return response;
    } catch (error) {
        if (retryCount < CONFIG.maxRetries) {
            const delay = Math.min(CONFIG.baseDelay * Math.pow(2, retryCount), CONFIG.maxDelay);
            console.log(`Request failed, retrying in ${delay}ms... (attempt ${retryCount + 1}/${CONFIG.maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, delay));
            return makeRequest(url, retryCount + 1);
        }
        throw error;
    }
}

// Function to get all essay URLs from the main page
async function getEssayUrls() {
    try {
        console.log('Fetching main page...');
        const response = await makeRequest(TARGET_URL);
        const $ = cheerio.load(response.data);

        const essayUrls = [];

        // Find all links that contain "Tema"
        $('a').each((index, element) => {
            const href = $(element).attr('href');
            const text = $(element).text().trim();

            if (href && text.toLowerCase().includes('tema')) {
                // Make sure it's a relative URL and convert to absolute
                if (href.startsWith('/')) {
                    essayUrls.push(BASE_URL + href);
                } else if (href.startsWith('http')) {
                    essayUrls.push(href);
                }
            }
        });

        // Remove duplicates
        const uniqueUrls = [...new Set(essayUrls)];
        console.log(`Found ${uniqueUrls.length} essay URLs`);

        return uniqueUrls;
    } catch (error) {
        console.error('Error fetching main page:', error.message);
        return [];
    }
}

// Function to clean text content
function cleanText(text) {
    return text
        .replace(/\s+/g, ' ') // Replace multiple spaces with single space
        .replace(/\n+/g, ' ') // Replace newlines with spaces
        .trim();
}

// Function to extract essay content from a single page with retry logic
async function extractEssayContent(url, retryCount = 0) {
    try {
        console.log(`Processing: ${url} (attempt ${retryCount + 1})`);
        const response = await makeRequest(url);
        const $ = cheerio.load(response.data);

        // Get the page title
        const title = $('title').text().trim() || $('h1').first().text().trim();

        // Find the essay content sections
        let intro = '';
        let svolgimento = '';
        let conclusione = '';

        // Look for strong tags with titles ending in ": introduzione", ": svolgimento", ": conclusione"
        $('strong').each((index, element) => {
            const text = cleanText($(element).text());

            // Check for introduzione section
            if (text.endsWith(': introduzione')) {
                console.log('Found introduzione section');
                // Get the content from the next h2 tag
                const nextH2 = $(element).next('h2');
                if (nextH2.length > 0) {
                    intro = cleanText(nextH2.text());
                    console.log(`Intro length: ${intro.length} characters`);
                }
            }

            // Check for svolgimento section
            if (text.endsWith(': svolgimento')) {
                console.log('Found svolgimento section');
                // Get the content from the next h2 tag
                const nextH2 = $(element).next('h2');
                if (nextH2.length > 0) {
                    svolgimento = cleanText(nextH2.text());
                    console.log(`Svolgimento length: ${svolgimento.length} characters`);
                }
            }

            // Check for conclusione section
            if (text.endsWith(': conclusione')) {
                console.log('Found conclusione section');
                // Get the content from the next h2 tag
                const nextH2 = $(element).next('h2');
                if (nextH2.length > 0) {
                    conclusione = cleanText(nextH2.text());
                    console.log(`Conclusione length: ${conclusione.length} characters`);
                }
            }
        });

        // If we didn't find structured content, try to extract from paragraphs
        if (!intro && !svolgimento && !conclusione) {
            console.log('No structured sections found, trying paragraph extraction...');
            const paragraphs = [];
            $('p').each((index, element) => {
                const text = cleanText($(element).text());
                if (text.length > 50) { // Only meaningful paragraphs
                    paragraphs.push(text);
                }
            });

            console.log(`Found ${paragraphs.length} meaningful paragraphs`);

            if (paragraphs.length > 0) {
                intro = paragraphs[0] || '';
                svolgimento = paragraphs.slice(1, -1).join(' ') || '';
                conclusione = paragraphs[paragraphs.length - 1] || '';
            }
        }

        // Check if we got valid content
        const hasValidContent = isValidContent(intro) || isValidContent(svolgimento) || isValidContent(conclusione);

        if (!hasValidContent && retryCount < CONFIG.maxRetries) {
            console.log('Invalid content detected, retrying...');
            const delay = Math.min(CONFIG.baseDelay * Math.pow(2, retryCount), CONFIG.maxDelay);
            await new Promise(resolve => setTimeout(resolve, delay));
            return extractEssayContent(url, retryCount + 1);
        }

        return {
            title,
            url,
            intro,
            svolgimento,
            conclusione
        };

    } catch (error) {
        console.error(`Error processing ${url}:`, error.message);
        if (retryCount < CONFIG.maxRetries) {
            const delay = Math.min(CONFIG.baseDelay * Math.pow(2, retryCount), CONFIG.maxDelay);
            console.log(`Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            return extractEssayContent(url, retryCount + 1);
        }
        return {
            title: '',
            url,
            intro: '',
            svolgimento: '',
            conclusione: ''
        };
    }
}

// Main function to run the scraper
async function main() {
    try {
        console.log('Starting ScuolaZoo Essay Scraper with retry logic...');

        // Get all essay URLs
        const essayUrls = await getEssayUrls();

        if (essayUrls.length === 0) {
            console.log('No essay URLs found!');
            return;
        }

        // Process each essay
        const essays = [];
        for (let i = 0; i < essayUrls.length; i++) {
            const essay = await extractEssayContent(essayUrls[i]);
            if (essay.title || essay.intro || essay.svolgimento || essay.conclusione) {
                essays.push(essay);
            }

            // Add a longer delay to be more respectful to the server
            const delay = CONFIG.baseDelay + Math.random() * 2000; // 2-4 seconds
            console.log(`Waiting ${Math.round(delay)}ms before next request...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }

        // Save to JSON file
        const outputFile = 'essays.json';
        fs.writeFileSync(outputFile, JSON.stringify(essays, null, 2));

        console.log(`\nScraping completed!`);
        console.log(`Total essays processed: ${essays.length}`);
        console.log(`Results saved to: ${outputFile}`);

    } catch (error) {
        console.error('Error in main function:', error.message);
    }
}

// Run the scraper
main();