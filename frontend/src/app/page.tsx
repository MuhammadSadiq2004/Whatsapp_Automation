'use client'

import React from 'react';
import Hero from '../components/Hero';
import ClientsStrip from '../components/ClientsStrip';
import Services from '../components/Services';
import VisionMission from '../components/VisionMission';
import DemoPreview from '../components/DemoPreview';
import CTABand from '../components/CTABand';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function HomePage() {
  return (
    <div className="App">
      <Header />
      <main>
        <Hero />
        <DemoPreview />
        <Services />
        <VisionMission />
        <ClientsStrip />
        <CTABand />
      </main>
      <Footer />
    </div>
  );
}
