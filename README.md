# LinkedIn Comment Replier Chrome Extension

A Chrome extension that uses AI to generate thoughtful, varied, and engagement-boosting comment responses directly within the LinkedIn interface.

## Features

- **Right-click activation**: Right-click on any LinkedIn post to enable the extension
- **AI-powered suggestions**: Generate three different types of replies:
  - Agree & Add Value
  - Challenge Respectfully
  - Engage with Question
- **Seamless integration**: Insert suggestions directly into LinkedIn's reply boxes
- **Professional design**: Clean, Google-inspired UI that matches LinkedIn's aesthetic

## Installation

### Prerequisites

- Chrome browser
- OpenAI API key

### Setup

1. **Get OpenAI API Key**
   - Visit [OpenAI Platform](https://platform.openai.com/api-keys)
   - Create a new API key

2. **Install Extension**
   - Download or clone this repository
   - Run `npm install` to install dependencies
   - Run `npm run build` to build the extension
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `dist` folder

3. **Configure API Key**
   - Click the extension icon in Chrome toolbar
   - Click "Open Settings"
   - Enter your OpenAI API key
   - Click "Save Settings"

## Usage

1. **Activate Extension**
   - Go to any LinkedIn post
   - Right-click on the post
   - Select "Enable Comment Replier"

2. **Generate Replies**
   - Click "Generate Reply" under any comment
   - Choose from three AI-generated suggestions
   - Click "Insert" to add the suggestion to the reply box
   - Edit if needed and submit via LinkedIn

## Development

### Project Structure

```
src/
├── background/     # Background service worker
├── content/        # Content script for LinkedIn integration
├── popup/          # Extension popup UI
├── options/        # Settings page
├── types/          # TypeScript type definitions
└── manifest.json   # Chrome extension manifest
```

### Build Commands

- `npm run dev` - Development build with watch mode
- `npm run build` - Production build
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors

### Technologies Used

- TypeScript
- Vite (build tool)
- Chrome Extension Manifest V3
- OpenAI GPT-4o-mini API
- HTML/CSS (Google-inspired design)

## Privacy & Security

- API keys are stored locally in Chrome storage
- No data is sent to external servers except OpenAI
- Extension only activates when explicitly enabled by user
- No tracking or analytics

## Troubleshooting

### Extension Not Working

- Ensure you're on a LinkedIn post page
- Check that the extension is enabled in Chrome
- Verify your OpenAI API key is valid

### API Errors

- Check your OpenAI API key in settings
- Ensure you have sufficient API credits
- Try the "Test API Key" button in settings

### UI Issues

- Refresh the LinkedIn page
- Right-click on the post again to reactivate
- Check browser console for errors

## License

This project is for personal use. Please respect OpenAI's terms of service and LinkedIn's terms of use.
