const fs = require('fs');

// Read the essays.json file
const essaysData = fs.readFileSync('essays.json', 'utf8');
const essays = JSON.parse(essaysData);

// Console.log the length of the essays
console.log('Number of essays before filtering:', essays.length);

// INVALID ESSAYS - patterns that indicate rate limiting or blocking
const INVALID_PATTERNS = [
    "Ciao, benvenuto su ScuolaZoo! Come possiamo aiutarti?",
    "Benvenuto su ScuolaZoo",
    "Come possiamo aiutarti?",
    ""
];

// Function to check if content is valid
function isValidContent(text) {
    if (!text || text.trim().length === 0) return false;

    return !INVALID_PATTERNS.some(pattern =>
        text.toLowerCase().includes(pattern.toLowerCase())
    );
}

console.log('Sample essay structure:', essays[0]);

const filteredEssays = essays.filter(essay => {
    // Check if all required fields have valid content
    const hasValidIntro = isValidContent(essay.intro);
    const hasValidSvolgimento = isValidContent(essay.svolgimento);
    const hasValidConclusione = isValidContent(essay.conclusione);

    // Only keep essays that have valid content in at least intro and svolgimento
    return hasValidIntro && hasValidSvolgimento;
});

// Console.log the length of the filtered essays
console.log('Number of essays after filtering:', filteredEssays.length);
