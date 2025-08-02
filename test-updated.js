const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');

// Base URL and target page
const BASE_URL = 'https://www.scuolazoo.com';
const TARGET_URL = 'https://www.scuolazoo.com/info-studenti/copiare-a-scuola/temi-attualita-argomenti-tracce-svolte';

// Function to get the first essay URL from the main page
async function getFirstEssayUrl() {
    try {
        console.log('Fetching main page...');
        const response = await axios.get(TARGET_URL);
        const $ = cheerio.load(response.data);

        // Find the first link that contains "Tema"
        let firstEssayUrl = null;
        $('a').each((index, element) => {
            const href = $(element).attr('href');
            const text = $(element).text().trim();

            if (href && text.toLowerCase().includes('tema') && !firstEssayUrl) {
                // Make sure it's a relative URL and convert to absolute
                if (href.startsWith('/')) {
                    firstEssayUrl = BASE_URL + href;
                } else if (href.startsWith('http')) {
                    firstEssayUrl = href;
                }
                return false; // Stop after finding the first one
            }
        });

        console.log(`First essay URL: ${firstEssayUrl}`);
        return firstEssayUrl;
    } catch (error) {
        console.error('Error fetching main page:', error.message);
        return null;
    }
}

// Function to clean text content
function cleanText(text) {
    return text
        .replace(/\s+/g, ' ') // Replace multiple spaces with single space
        .replace(/\n+/g, ' ') // Replace newlines with spaces
        .trim();
}

// Function to extract essay content from a single page
async function extractEssayContent(url) {
    try {
        console.log(`Processing: ${url}`);
        const response = await axios.get(url);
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

        return {
            title,
            url,
            intro,
            svolgimento,
            conclusione
        };

    } catch (error) {
        console.error(`Error processing ${url}:`, error.message);
        return {
            title: '',
            url,
            intro: '',
            svolgimento: '',
            conclusione: ''
        };
    }
}

// Main function to run the test scraper
async function main() {
    try {
        console.log('Starting Updated Test Scraper...');

        // Get the first essay URL
        const firstEssayUrl = await getFirstEssayUrl();

        if (!firstEssayUrl) {
            console.log('No essay URL found!');
            return;
        }

        // Process the first essay
        const essay = await extractEssayContent(firstEssayUrl);

        console.log('\n=== EXTRACTED ESSAY ===');
        console.log(`Title: ${essay.title}`);
        console.log(`URL: ${essay.url}`);
        console.log(`Intro: ${essay.intro.substring(0, 200)}...`);
        console.log(`Svolgimento: ${essay.svolgimento.substring(0, 200)}...`);
        console.log(`Conclusione: ${essay.conclusione.substring(0, 200)}...`);

        // Save to JSON file
        const outputFile = 'updated-test-essay.json';
        fs.writeFileSync(outputFile, JSON.stringify(essay, null, 2));

        console.log(`\nTest completed!`);
        console.log(`Results saved to: ${outputFile}`);

    } catch (error) {
        console.error('Error in main function:', error.message);
    }
}

// Run the test scraper
main();