import React from 'react';
import { motion } from 'framer-motion';
import { Target, Eye, Zap } from './Icons';

const VisionMission = () => {
  return (
    <section className="py-20 bg-canvas overflow-x-clip">
      <div className="container mx-auto px-4">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl font-bold text-ink mb-4">
            Our Vision & Mission
          </h2>
          <p className="text-lg text-muted max-w-2xl mx-auto">
            Helping shops look after their customers on WhatsApp
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Vision */}
          <motion.div
            className="bg-surface ring-1 ring-line rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex p-4 bg-brand hover:bg-brand-strong rounded-2xl text-white mb-6">
              <Eye className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold text-ink mb-4">
              Our Vision
            </h3>
            <p className="text-muted leading-relaxed">
              To enable businesses of all sizes to build meaningful connections with their customers.
            </p>
          </motion.div>

          {/* Mission */}
          <motion.div
            className="bg-surface ring-1 ring-line rounded-2xl p-8 shadow-xl"
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex p-4 bg-brand hover:bg-brand-strong rounded-2xl text-white mb-6">
              <Target className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold text-ink mb-4">
              Our Mission
            </h3>
            <p className="text-muted leading-relaxed">
              To give small businesses easy tools for answering customers, taking orders and handling complaints, with a person able to step in at any time.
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
          <h3 className="text-2xl font-bold text-ink mb-8 text-center">
            Core Values
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Privacy First',
                description: 'Each business can only see its own customers, chats and orders.',
                icon: <Zap className="w-6 h-6" />,
              },
              {
                title: 'Reliability',
                description: 'Failed deliveries are shown with the reason, so nothing gets lost quietly.',
                icon: <Zap className="w-6 h-6" />,
              },
              {
                title: 'People in Control',
                description: 'The bot hands tricky chats to your team, and you can take over any chat.',
                icon: <Zap className="w-6 h-6" />,
              },
            ].map((value, index) => (
              <motion.div
                key={value.title}
                className="bg-surface ring-1 ring-line rounded-xl p-6 text-center shadow-lg"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
              >
                <div className="inline-flex p-3 bg-brand-soft rounded-lg text-brand-ink mb-4">
                  {value.icon}
                </div>
                <h4 className="font-bold text-ink mb-2">
                  {value.title}
                </h4>
                <p className="text-sm text-muted">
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

