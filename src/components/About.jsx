import React from 'react';
import { motion } from 'framer-motion';
import mockData from '../data/mockData.json';
import { Shield, Zap, Globe } from './Icons';

const iconMap = {
  'Reliability': Zap,
  'Privacy-first': Shield,
  'Scale': Globe,
};

const About = () => {
  const { about } = mockData;

  return (
    <section id="about" className="py-20 bg-whatsapp-off-white dark:bg-gray-800">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <motion.div
          className="text-center mb-16 max-w-3xl mx-auto"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6">
            About Us
          </h2>
          <p className="text-lg text-gray-700 dark:text-gray-300 leading-relaxed">
            {about.mission}
          </p>
        </motion.div>

        {/* Three Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16 max-w-6xl mx-auto">
          {about.pillars.map((pillar, index) => {
            const IconComponent = iconMap[pillar.title];
            
            return (
              <motion.div
                key={pillar.title}
                className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-lg text-center"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
              >
                <div className="inline-flex p-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-2xl text-white mb-6">
                  <IconComponent className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
                  {pillar.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  {pillar.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Team Section */}
        <motion.div
          className="bg-white dark:bg-gray-900 rounded-2xl p-8 md:p-12 shadow-xl max-w-4xl mx-auto"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 text-center">
            Built by experts, for teams
          </h3>
          
          {/* Team Avatars */}
          <div className="flex justify-center gap-4 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                className="w-16 h-16 rounded-full bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green flex items-center justify-center text-white font-bold text-xl"
                initial={{ opacity: 0, scale: 0 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
                whileHover={{ scale: 1.1 }}
              >
                {String.fromCharCode(64 + i)}
              </motion.div>
            ))}
          </div>

          <p className="text-center text-gray-600 dark:text-gray-400 mb-4">
            Our global team operates across multiple timezones to support your business 24/7.
          </p>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-gray-200 dark:border-gray-700">
            <div className="text-center">
              <p className="text-3xl font-bold text-whatsapp-teal dark:text-whatsapp-light-green mb-1">
                50+
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400">Countries</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-whatsapp-teal dark:text-whatsapp-light-green mb-1">
                10K+
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400">Customers</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-whatsapp-teal dark:text-whatsapp-light-green mb-1">
                99.9%
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400">Uptime</p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default About;
