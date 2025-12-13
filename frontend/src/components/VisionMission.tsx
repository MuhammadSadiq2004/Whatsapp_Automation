import React from 'react';
import { motion } from 'framer-motion';
import { Target, Eye, Zap } from './Icons';

const VisionMission = () => {
  return (
    <section className="py-20 bg-whatsapp-off-white dark:bg-gray-800">
      <div className="container mx-auto px-4">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Our Vision & Mission
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Empowering businesses to communicate at scale with privacy and reliability
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Vision */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex p-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-2xl text-white mb-6">
              <Eye className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
              Our Vision
            </h3>
            <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
              To become the world's most trusted platform for WhatsApp automation, enabling businesses of all sizes to build meaningful connections with their customers while maintaining the highest standards of privacy and security.
            </p>
          </motion.div>

          {/* Mission */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex p-4 bg-gradient-to-br from-whatsapp-teal to-whatsapp-light-green rounded-2xl text-white mb-6">
              <Target className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
              Our Mission
            </h3>
            <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
              To democratize WhatsApp automation by providing powerful, easy-to-use tools that help businesses automate their communications, increase engagement, and drive growth—all while respecting user privacy and data protection.
            </p>
          </motion.div>
        </div>

        {/* Core Values */}
        <motion.div
          className="mt-16 max-w-6xl mx-auto"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">
            Core Values
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Privacy First',
                description: 'We prioritize user privacy and data protection in everything we build.',
                icon: <Zap className="w-6 h-6" />,
              },
              {
                title: 'Reliability',
                description: '99.9% uptime guarantee ensures your communications never stop.',
                icon: <Zap className="w-6 h-6" />,
              },
              {
                title: 'Innovation',
                description: 'Continuously evolving to meet the changing needs of businesses.',
                icon: <Zap className="w-6 h-6" />,
              },
            ].map((value, index) => (
              <motion.div
                key={value.title}
                className="bg-white dark:bg-gray-900 rounded-xl p-6 text-center shadow-lg"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
              >
                <div className="inline-flex p-3 bg-whatsapp-light-green/20 rounded-lg text-whatsapp-teal dark:text-whatsapp-light-green mb-4">
                  {value.icon}
                </div>
                <h4 className="font-bold text-gray-900 dark:text-white mb-2">
                  {value.title}
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {value.description}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default VisionMission;

