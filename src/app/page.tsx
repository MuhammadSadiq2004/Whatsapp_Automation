'use client'

import React from 'react';
import Hero from '../components/Hero';
import ClientsStrip from '../components/ClientsStrip';
import Services from '../components/Services';
import Testimonials from '../components/Testimonials';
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
        <ClientsStrip />
        <Services />
        <Testimonials />
        <VisionMission />
        <DemoPreview />
        <CTABand />
      </main>
      <Footer />
    </div>
  );
}
