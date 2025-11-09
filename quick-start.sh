#!/bin/bash

# WhatsApp Automation Landing Page - Quick Start Script
# This script helps you get started quickly

echo "🚀 WhatsApp Automation Landing Page - Quick Start"
echo "=================================================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed!"
    echo "Please install Node.js from https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js detected: $(node -v)"
echo "✅ npm detected: $(npm -v)"
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    
    if [ $? -eq 0 ]; then
        echo "✅ Dependencies installed successfully!"
    else
        echo "❌ Failed to install dependencies"
        exit 1
    fi
else
    echo "✅ Dependencies already installed"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Available commands:"
echo "  npm start       - Start development server (http://localhost:3000)"
echo "  npm run build   - Build for production"
echo "  npm test        - Run tests"
echo ""
echo "📚 Documentation:"
echo "  README.md       - Project overview"
echo "  SETUP.md        - Detailed setup guide"
echo "  FEATURES.md     - Complete features list"
echo ""
echo "To start the development server, run:"
echo "  npm start"
echo ""
