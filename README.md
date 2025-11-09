# WhatsApp Media Automation Landing Page

A modern, responsive React landing page for a WhatsApp Media Automation platform that enables bulk scheduling, campaigns, chatbots, and order placement at scale.

## 🚀 Features

- **Sticky Header** with smooth scroll transitions
- **Hero Section** with animated marquee background and floating chips
- **Services Grid** with 3D hover animations
- **Campaign Dashboard** preview with live stats
- **Chatbot & Orders** section with typewriter animation
- **Smart Templates** carousel with drag-and-drop upload
- **Analytics Dashboard** with animated charts
- **About Section** with company mission and pillars
- **CTA Band** with high-contrast gradient
- **Footer** with comprehensive links
- **Fully Responsive** (mobile-first design)
- **Dark Mode** support (prefers-color-scheme)
- **Accessibility** (WCAG AA compliant)
- **Smooth Animations** (Framer Motion)

## 🎨 Design

The design is inspired by WhatsApp's privacy pages with:
- **Color Palette**: Deep Teal (#075E54), Teal (#128C7E), Light Green (#25D366), Pale Bubble (#DCF8C6), Off-White (#ECE5DD), Accent Blue (#34B7F1)
- **Typography**: System font stack with fallbacks
- **Rounded Corners**: 12-16px border radius
- **Glassmorphism**: Frosted glass effects with backdrop blur
- **Micro-interactions**: Hover states, scale transforms, and smooth transitions

## 📦 Tech Stack

- React 18
- Tailwind CSS 3
- Framer Motion (animations)
- PostCSS & Autoprefixer

## 🛠️ Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm start
```

3. Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

## 📁 Project Structure

```
src/
├── components/
│   ├── Header.jsx          # Sticky navigation
│   ├── Hero.jsx            # Hero with marquee
│   ├── ClientsStrip.jsx    # Use cases strip
│   ├── Services.jsx        # Feature cards
│   ├── CampaignsTeaser.jsx # Campaign dashboard
│   ├── ChatbotOrders.jsx   # Chat & orders demo
│   ├── TemplatesUpload.jsx # Templates & upload
│   ├── Analytics.jsx       # Analytics charts
│   ├── About.jsx           # About section
│   ├── CTABand.jsx         # Call-to-action
│   ├── Footer.jsx          # Footer
│   └── Icons.jsx           # SVG icon components
├── data/
│   └── mockData.json       # Sample data
├── App.js                  # Main app component
├── index.js                # Entry point
└── index.css               # Global styles
```

## 🎯 Available Scripts

- `npm start` - Run development server
- `npm run build` - Build for production
- `npm test` - Run tests
- `npm run eject` - Eject from Create React App

## ♿ Accessibility

- Semantic HTML5 landmarks
- ARIA labels on interactive elements
- Keyboard navigation support
- Focus rings visible (2px accent blue)
- Color contrast meets WCAG AA standards
- Respects `prefers-reduced-motion`

## 🌙 Dark Mode

The application automatically detects the user's system color scheme preference and applies the appropriate theme.

## 📄 License

This project is for demonstration purposes. WhatsApp™ is a trademark of its respective owner.

## 🚫 Disclaimer

Not affiliated with WhatsApp or Meta. This is an independent automation platform demonstration.
# whatsapp-automation-web-eng
