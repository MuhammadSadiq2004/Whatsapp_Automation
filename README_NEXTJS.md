# WhatsApp Media Automation Website - Next.js

## Project Overview

This is a WhatsApp Media Automation Website built with Next.js, designed to help businesses automate their WhatsApp communications through campaigns, chatbots, and order management.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **UI Library**: React 18
- **Styling**: Tailwind CSS
- **Animations**: Framer Motion
- **Routing**: Next.js App Router

## Features

### Landing Pages
- Home page with hero, testimonials, vision & mission, demo preview
- Features page (Campaign Dashboard, Chatbot & Orders, Templates, Analytics)
- Pricing page
- About Us page with FAQs and contact details
- Sign Up page

### Dashboard (Protected Routes)
- **Dashboard Overview**: Stats, quick actions, recent activity
- **Campaigns**: Create, manage, and schedule WhatsApp campaigns for groups and individuals
- **Chatbot**: Configure automated responses, product catalog, order placement flow
- **Orders**: Manage and process customer orders placed through chatbot
- **Templates**: Smart message templates library
- **Analytics**: Campaign performance metrics and insights
- **Products**: Product catalog management
- **Bulk Upload**: Import contacts via Excel/CSV or Google Sheets

## Getting Started

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
npm start
```

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── layout.js          # Root layout
│   ├── page.js            # Home page
│   ├── login/             # Login page
│   ├── signup/            # Sign up page
│   ├── dashboard/         # Dashboard pages
│   │   ├── layout.js      # Dashboard layout with sidebar
│   │   ├── page.js        # Dashboard overview
│   │   ├── campaigns/     # Campaigns management
│   │   ├── chatbot/       # Chatbot configuration
│   │   ├── orders/        # Orders management
│   │   ├── templates/     # Templates library
│   │   ├── analytics/     # Analytics & insights
│   │   ├── products/       # Product management
│   │   └── bulk-upload/   # Bulk contact upload
│   ├── features/           # Features page
│   ├── pricing/           # Pricing page
│   ├── about/             # About Us page
│   └── help/              # Help & Support page
├── components/            # React components
│   ├── dashboard/         # Dashboard-specific components
│   └── ...               # Shared components
└── pages/                 # Legacy React pages (for compatibility)
```

## Key Features Implementation

### Campaign Management
- Create campaigns for groups (up to 90+) or individuals
- Schedule messages with date/time
- Attach images to campaigns
- Track campaign status (Scheduled, Active, Completed)

### Chatbot Assistant
- Automated product Q&A
- Product recommendations
- Order placement flow
- Response configuration

### Orders Dashboard
- View all chatbot-placed orders
- Order status management (New, Confirmed, Processing, Completed)
- Customer details and delivery information

### Analytics
- Campaign performance metrics
- Message delivery rates
- Engagement statistics
- Visual charts and graphs

## Color Theme

The application uses a dark theme with WhatsApp-inspired colors:
- Deep Teal: `#075E54`
- Teal: `#128C7E`
- Light Green: `#25D366`
- Accent Blue: `#34B7F1`

## Development Notes

- All pages use dark theme by default
- Next.js App Router is used for routing
- Client components are marked with `'use client'`
- Server components are used where possible for better performance

## Team

- **Team Lead**: Muhammad Sadiq (480980)
- **Group Member**: Saim Tariq (463023)

## Course

Web Engineering (344) - Group Assignment

