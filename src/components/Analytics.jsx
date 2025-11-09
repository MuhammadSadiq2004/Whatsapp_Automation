import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import mockData from '../data/mockData.json';
import { TrendingUp } from './Icons';

const Analytics = () => {
  const { analytics } = mockData;
  const [counters, setCounters] = useState({});

  // Animate counters
  useEffect(() => {
    const duration = 1000; // 1 second
    const steps = 60;
    const interval = duration / steps;

    const timers = analytics.kpis.map((kpi, index) => {
      let currentStep = 0;
      const targetValue = typeof kpi.value === 'string' 
        ? parseFloat(kpi.value) 
        : kpi.value;
      
      return setInterval(() => {
        currentStep++;
        const progress = currentStep / steps;
        const currentValue = Math.floor(targetValue * progress);
        
        setCounters(prev => ({
          ...prev,
          [index]: currentValue
        }));

        if (currentStep >= steps) {
          clearInterval(timers[index]);
        }
      }, interval);
    });

    return () => timers.forEach(timer => clearInterval(timer));
  }, [analytics.kpis]);

  return (
    <section className="py-20 bg-white dark:bg-gray-900">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Analytics & Insights
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Turn conversations into insights. Optimize send times and content.
          </p>
        </motion.div>

        {/* KPI Chips */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-16 max-w-6xl mx-auto">
          {analytics.kpis.map((kpi, index) => (
            <motion.div
              key={kpi.label}
              className="bg-gradient-to-br from-white to-whatsapp-off-white dark:from-gray-800 dark:to-gray-900 rounded-2xl p-6 shadow-lg text-center border border-gray-100 dark:border-gray-700"
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <div className="flex items-center justify-center gap-2 mb-2">
                <p className="text-3xl md:text-4xl font-bold text-whatsapp-teal dark:text-whatsapp-light-green">
                  {typeof kpi.value === 'string' 
                    ? kpi.value 
                    : (counters[index] || 0).toLocaleString()}
                </p>
                {kpi.change && (
                  <span className="flex items-center text-green-600 dark:text-green-400 text-sm">
                    <TrendingUp className="w-4 h-4" />
                    {kpi.change}
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {kpi.label}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Line Chart */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl border border-gray-100 dark:border-gray-800"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
              Weekly Engagement
            </h3>
            
            {/* Line Chart */}
            <div className="relative h-64">
              <svg className="w-full h-full" viewBox="0 0 400 200">
                {/* Grid Lines */}
                {[0, 1, 2, 3, 4].map((i) => (
                  <line
                    key={i}
                    x1="0"
                    y1={i * 50}
                    x2="400"
                    y2={i * 50}
                    stroke="currentColor"
                    className="text-gray-200 dark:text-gray-700"
                    strokeWidth="1"
                    opacity="0.3"
                  />
                ))}
                
                {/* Area Fill */}
                <motion.path
                  d={`M 0 ${200 - analytics.chartData[0].value * 2} ${analytics.chartData
                    .map((d, i) => `L ${(i / 6) * 400} ${200 - d.value * 2}`)
                    .join(' ')} L 400 200 L 0 200 Z`}
                  fill="url(#gradient)"
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 0.3 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1 }}
                />
                
                {/* Line */}
                <motion.path
                  d={`M 0 ${200 - analytics.chartData[0].value * 2} ${analytics.chartData
                    .map((d, i) => `L ${(i / 6) * 400} ${200 - d.value * 2}`)
                    .join(' ')}`}
                  stroke="url(#lineGradient)"
                  strokeWidth="3"
                  fill="none"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.5, ease: "easeInOut" }}
                />
                
                {/* Dots */}
                {analytics.chartData.map((d, i) => (
                  <motion.circle
                    key={i}
                    cx={(i / 6) * 400}
                    cy={200 - d.value * 2}
                    r="5"
                    className="fill-whatsapp-light-green"
                    initial={{ scale: 0 }}
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: i * 0.1 }}
                  />
                ))}
                
                {/* Gradients */}
                <defs>
                  <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#128C7E" />
                    <stop offset="100%" stopColor="#25D366" />
                  </linearGradient>
                  <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#128C7E" />
                    <stop offset="100%" stopColor="#25D366" />
                  </linearGradient>
                </defs>
              </svg>
              
              {/* X-axis labels */}
              <div className="flex justify-between mt-2 text-xs text-gray-500 dark:text-gray-400">
                {analytics.chartData.map((d) => (
                  <span key={d.day}>{d.day}</span>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Donut Chart */}
          <motion.div
            className="bg-white dark:bg-gray-900 rounded-2xl p-8 shadow-xl border border-gray-100 dark:border-gray-800"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
              Message Distribution
            </h3>
            
            <div className="flex items-center justify-center h-64">
              <svg width="200" height="200" viewBox="0 0 200 200">
                {/* Donut segments */}
                <motion.circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="#128C7E"
                  strokeWidth="40"
                  strokeDasharray="502"
                  strokeDashoffset="125"
                  initial={{ strokeDashoffset: 502 }}
                  whileInView={{ strokeDashoffset: 125 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, delay: 0.2 }}
                />
                <motion.circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="#25D366"
                  strokeWidth="40"
                  strokeDasharray="502"
                  strokeDashoffset="377"
                  initial={{ strokeDashoffset: 502 }}
                  whileInView={{ strokeDashoffset: 377 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, delay: 0.4 }}
                  transform="rotate(-90 100 100)"
                />
                <motion.circle
                  cx="100"
                  cy="100"
                  r="80"
                  fill="none"
                  stroke="#34B7F1"
                  strokeWidth="40"
                  strokeDasharray="502"
                  strokeDashoffset="452"
                  initial={{ strokeDashoffset: 502 }}
                  whileInView={{ strokeDashoffset: 452 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, delay: 0.6 }}
                  transform="rotate(90 100 100)"
                />
                
                {/* Center circle (donut hole) */}
                <circle cx="100" cy="100" r="60" fill="white" className="dark:fill-gray-900" />
                
                {/* Center text */}
                <text
                  x="100"
                  y="95"
                  textAnchor="middle"
                  className="text-2xl font-bold fill-gray-900 dark:fill-white"
                >
                  1.2K
                </text>
                <text
                  x="100"
                  y="115"
                  textAnchor="middle"
                  className="text-xs fill-gray-500 dark:fill-gray-400"
                >
                  Total
                </text>
              </svg>
            </div>

            {/* Legend */}
            <div className="space-y-3 mt-6">
              {[
                { label: 'Groups', color: '#128C7E', value: '65%' },
                { label: 'Individual', color: '#25D366', value: '25%' },
                { label: 'Broadcast', color: '#34B7F1', value: '10%' },
              ].map((item, index) => (
                <motion.div
                  key={item.label}
                  className="flex items-center justify-between"
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {item.label}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    {item.value}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Analytics;
