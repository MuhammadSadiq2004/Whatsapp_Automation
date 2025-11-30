'use client'

import React from 'react';
import CampaignsTeaser from '../../components/CampaignsTeaser';
import ChatbotOrders from '../../components/ChatbotOrders';
import TemplatesUpload from '../../components/TemplatesUpload';
import Analytics from '../../components/Analytics';
import Header from '../../components/Header';
import Footer from '../../components/Footer';

export default function FeaturesPage() {
  return (
    <div className="App">
      <Header />
      <main className="pt-20">
        <CampaignsTeaser />
        <ChatbotOrders />
        <TemplatesUpload />
        <Analytics />
      </main>
      <Footer />
    </div>
  );
}
