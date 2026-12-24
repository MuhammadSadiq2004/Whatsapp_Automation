import React from 'react';
import { motion } from 'framer-motion';
import mockData from '../data/mockData.json';

const ClientsStrip = () => {
  const { clients } = mockData;

  return (
    <section className="py-16 bg-surface border-y border-line">
      <div className="container mx-auto px-4">
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
        >
          <p className="text-sm font-semibold text-brand-ink uppercase tracking-wide mb-3">
            Who it's for
          </p>
          <h2 className="text-2xl md:text-4xl font-bold text-ink">
            Built for Businesses Like Yours
          </h2>
        </motion.div>

        <div className="flex flex-wrap justify-center gap-4 md:gap-6 max-w-5xl mx-auto">
          {clients.map((client, index) => (
            <motion.div
              key={client}
              className="px-6 py-3 bg-subtle rounded-xl border border-line-strong hover:border-brand transition-all duration-200"
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
            >
              <p className="text-sm md:text-base font-medium text-ink">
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
