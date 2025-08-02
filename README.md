# ScuolaZoo Essay Scraper

A Node.js web scraper to extract essays from the ScuolaZoo website.

## Features

- Crawls the main ScuolaZoo essays page to find all essay URLs
- Extracts essay content based on structured sections (introduzione, svolgimento, conclusione)
- Saves essays in JSON format with title, URL, and content sections
- Includes error handling and respectful rate limiting

## Installation

1. Install dependencies:
```bash
npm install
```

## Usage

Run the scraper:
```bash
npm start
```

Or directly:
```bash
node scraper.js
```

## Output

The scraper will create an `essays.json` file containing all extracted essays with the following structure:

```json
[
  {
    "title": "Essay Title",
    "url": "https://www.scuolazoo.com/...",
    "intro": "Introduction text...",
    "svolgimento": "Main essay content...",
    "conclusione": "Conclusion text..."
  }
]
```

## Dependencies

- `axios`: HTTP client for making requests
- `cheerio`: HTML parsing library (jQuery-like API)
- `fs`: File system operations (built-in)

## Notes

- The scraper includes a 1-second delay between requests to be respectful to the server
- Only essays with meaningful content are saved
- The script handles both relative and absolute URLs