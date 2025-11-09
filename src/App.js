import React from 'react';
import Hero from './components/Hero';
import ClientsStrip from './components/ClientsStrip';
import Services from './components/Services';
import CampaignsTeaser from './components/CampaignsTeaser';
import ChatbotOrders from './components/ChatbotOrders';
import TemplatesUpload from './components/TemplatesUpload';
import Analytics from './components/Analytics';
import About from './components/About';
import CTABand from './components/CTABand';
import Footer from './components/Footer';

function App() {
  return (
    <div className="App">
      <main>
        <Hero />
        <ClientsStrip />
        <Services />
        <CampaignsTeaser />
        <ChatbotOrders />
        <TemplatesUpload />
        <Analytics />
        <About />
        <CTABand />
      </main>
      <Footer />
    </div>
  );
}

export default App;
