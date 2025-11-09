import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import mockData from '../data/mockData.json';
import {
  CalendarClock,
  LayoutDashboard,
  Bot,
  Sparkles,
  Upload,
  ChartLine,
} from './Icons';

const iconMap = {
  'calendar-clock': CalendarClock,
  'layout-dashboard': LayoutDashboard,
  'bot': Bot,
  'sparkles': Sparkles,
  'upload': Upload,
  'chart-line': ChartLine,
};

const Services = () => {
  const { services } = mockData;

  return (
    <section id="services" className="py-20 bg-[#1a252f] dark:bg-gray-900">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl font-bold text-white mb-4">
            Everything You Need to{' '}
            <span className="text-whatsapp-light-green">
              Scale WhatsApp
            </span>
          </h2>
          <p className="text-lg text-gray-300 max-w-2xl mx-auto mb-6">
            Powerful features to automate, engage, and grow your business communications
          </p>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Link
              to="/features"
              className="inline-block px-6 py-3 bg-whatsapp-light-green hover:bg-green-500 text-whatsapp-deep-teal rounded-lg font-semibold transition-all duration-200 focus-ring"
            >
              Explore All Features →
            </Link>
          </motion.div>
        </motion.div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {services.map((service, index) => {
            const IconComponent = iconMap[service.icon];
            
            return (
              <motion.div
                key={service.id}
                className="group relative bg-[#2c3e50] hover:bg-[#34495e] rounded-2xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 custom-ease border border-gray-700/30 hover:border-whatsapp-light-green/50"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
                whileHover={{
                  scale: 1.02,
                  rotateX: 2,
                  translateY: -5,
                }}
              >
                {/* Icon */}
                <div className="mb-6 inline-flex p-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-xl text-white group-hover:scale-110 transition-transform duration-300">
                  <IconComponent className="w-8 h-8" />
                </div>

                {/* Title */}
                <h3 className="text-xl font-bold text-white mb-3">
                  {service.title}
                </h3>

                {/* Description */}
                <p className="text-gray-300 leading-relaxed">
                  {service.description}
                </p>

                {/* Hover Accent */}
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green rounded-b-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Services;
