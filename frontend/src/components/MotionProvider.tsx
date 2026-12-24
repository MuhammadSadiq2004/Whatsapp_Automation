'use client'

import type { ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';

/** Turns off movement for people who ask their computer for less motion. */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
