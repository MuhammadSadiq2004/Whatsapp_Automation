import React from 'react';
import { motion } from 'framer-motion';
import mockData from '../data/mockData.json';

const ClientsStrip = () => {
  const { clients } = mockData;

  return (
    <section className="py-16 bg-[#2c3e50] dark:bg-[#1a252f] border-y border-gray-700/30">
      <div className="container mx-auto px-4">
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
        >
          <p className="text-sm font-semibold text-whatsapp-light-green uppercase tracking-wide mb-3">
            Trusted by
          </p>
          <h2 className="text-2xl md:text-4xl font-bold text-white">
            Businesses & Organizations Worldwide
          </h2>
        </motion.div>

        <div className="flex flex-wrap justify-center gap-4 md:gap-6 max-w-5xl mx-auto">
          {clients.map((client, index) => (
            <motion.div
              key={client}
              className="px-6 py-3 bg-[#34495e] hover:bg-[#3d5a73] rounded-xl border border-gray-600/30 hover:border-whatsapp-light-green/30 transition-all duration-200"
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
            >
              <p className="text-sm md:text-base font-medium text-white">
                {client}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ClientsStrip;
