# Setup Guide

## Prerequisites

- Node.js 14+ and npm installed on your system
- A code editor (VS Code recommended)

## Installation Steps

### 1. Install Dependencies

Open your terminal in the project directory and run:

```bash
npm install
```

This will install:
- React and React DOM
- Tailwind CSS
- Framer Motion (for animations)
- PostCSS and Autoprefixer

### 2. Start Development Server

```bash
npm start
```

The application will open automatically at [http://localhost:3000](http://localhost:3000)

### 3. Build for Production

```bash
npm run build
```

This creates an optimized production build in the `build` folder.

## Configuration

### Tailwind CSS

The Tailwind configuration is in `tailwind.config.js`. Custom colors are defined:

```javascript
colors: {
  'whatsapp': {
    'deep-teal': '#075E54',
    'teal': '#128C7E',
    'light-green': '#25D366',
    'pale-bubble': '#DCF8C6',
    'off-white': '#ECE5DD',
    'accent-blue': '#34B7F1',
  },
}
```

### Dark Mode

Dark mode is automatically enabled based on system preferences (`prefers-color-scheme`). The configuration is in `tailwind.config.js`:

```javascript
darkMode: 'media',
```

### Animations

Custom animations are defined in `tailwind.config.js`:
- `marquee` - For scrolling background images
- `float` - For floating elements
- `slide-in` - For slide-in effects
- `count-up` - For counter animations

## Project Structure

```
whatsapp-automation-landing/
├── public/
│   └── index.html
├── src/
│   ├── components/
│   │   ├── Header.jsx
│   │   ├── Hero.jsx
│   │   ├── ClientsStrip.jsx
│   │   ├── Services.jsx
│   │   ├── CampaignsTeaser.jsx
│   │   ├── ChatbotOrders.jsx
│   │   ├── TemplatesUpload.jsx
│   │   ├── Analytics.jsx
│   │   ├── About.jsx
│   │   ├── CTABand.jsx
│   │   ├── Footer.jsx
│   │   └── Icons.jsx
│   ├── data/
│   │   └── mockData.json
│   ├── App.js
│   ├── index.js
│   └── index.css
├── package.json
├── tailwind.config.js
├── postcss.config.js
└── README.md
```

## Customization

### Update Content

Edit `src/data/mockData.json` to update:
- Services
- Campaign data
- Chat messages
- Orders
- Templates
- Analytics data
- Client list
- About section

### Update Colors

Modify `tailwind.config.js` to change the color scheme:

```javascript
extend: {
  colors: {
    'whatsapp': {
      // Your custom colors
    },
  },
}
```

### Update Animations

Modify or add animations in `tailwind.config.js`:

```javascript
animation: {
  'your-animation': 'keyframeName duration timing-function iteration',
},
keyframes: {
  keyframeName: {
    '0%': { /* styles */ },
    '100%': { /* styles */ },
  },
}
```

### Add New Sections

1. Create a new component in `src/components/`
2. Import it in `src/App.js`
3. Add it to the main render

Example:
```javascript
import NewSection from './components/NewSection';

function App() {
  return (
    <div className="App">
      {/* ... other components */}
      <NewSection />
    </div>
  );
}
```

## Troubleshooting

### Issue: Tailwind styles not working

**Solution**: Make sure PostCSS is configured correctly and restart the dev server:
```bash
npm start
```

### Issue: Animations not working

**Solution**: Check that Framer Motion is installed:
```bash
npm install framer-motion
```

### Issue: Dark mode not switching

**Solution**: Dark mode responds to system preferences. Change your OS theme to test.

### Issue: Build errors

**Solution**: Clear cache and reinstall:
```bash
rm -rf node_modules package-lock.json
npm install
```

## Performance Optimization

### Image Optimization

Replace placeholder gradients with actual images:
1. Add images to `public/images/`
2. Update component image sources
3. Use WebP format for better compression

### Code Splitting

For larger apps, implement code splitting:
```javascript
const Analytics = React.lazy(() => import('./components/Analytics'));
```

### Bundle Size

Analyze bundle size:
```bash
npm run build
```

Check the build output for file sizes.

## Deployment

### Netlify

1. Push code to GitHub
2. Connect repository to Netlify
3. Build command: `npm run build`
4. Publish directory: `build`

### Vercel

1. Install Vercel CLI: `npm i -g vercel`
2. Run: `vercel`
3. Follow prompts

### GitHub Pages

1. Install: `npm install --save-dev gh-pages`
2. Add to `package.json`:
```json
"homepage": "https://yourusername.github.io/repo-name",
"scripts": {
  "predeploy": "npm run build",
  "deploy": "gh-pages -d build"
}
```
3. Deploy: `npm run deploy`

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers

## Accessibility Testing

Test with:
- Screen readers (NVDA, JAWS, VoiceOver)
- Keyboard navigation (Tab, Enter, Escape)
- Color contrast tools
- axe DevTools browser extension

## Support

For issues or questions, check:
- React documentation: https://react.dev/
- Tailwind CSS docs: https://tailwindcss.com/
- Framer Motion docs: https://www.framer.com/motion/

---

Happy coding! 🚀
