#!/bin/bash

# LinkedIn Comment Replier - Installation Script

echo "🚀 LinkedIn Comment Replier - Installation Script"
echo "=================================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ Node.js and npm are installed"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed successfully"

# Build the extension
echo "🔨 Building the extension..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ Failed to build extension"
    exit 1
fi

echo "✅ Extension built successfully"

# Copy HTML files and assets to dist folder
echo "📁 Copying HTML files and assets..."
cp src/popup/popup.html dist/
cp src/options/options.html dist/
cp assets/*.svg dist/
cp src/manifest.json dist/

echo "✅ All files copied to dist folder"

# Check if dist folder exists
if [ ! -d "dist" ]; then
    echo "❌ dist folder not found"
    exit 1
fi

echo ""
echo "🎉 Installation complete!"
echo ""
echo "📋 Next steps:"
echo "1. Open Chrome and go to chrome://extensions/"
echo "2. Enable 'Developer mode' (toggle in top right)"
echo "3. Click 'Load unpacked' and select the 'dist' folder"
echo "4. Click the extension icon in Chrome toolbar"
echo "5. Click 'Open Settings' and enter your OpenAI API key"
echo ""
echo "🔑 Get your OpenAI API key from: https://platform.openai.com/api-keys"
echo ""
echo "📖 For detailed instructions, see README.md"
echo ""
echo "🧪 For testing instructions, see TESTING.md"
