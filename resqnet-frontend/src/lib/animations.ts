import { Variants } from 'framer-motion'
import { Transition } from 'framer-motion'

export const smoothTransition: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 30,
  mass: 1,
}

export const snappyTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 25,
  mass: 1,
}

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { ...smoothTransition, duration: 0.4 } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2, ease: 'easeInOut' } },
}

export const slideUpVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: smoothTransition },
}

export const slideLeftVariants: Variants = {
  hidden: { opacity: 0, x: -12 },
  show: { opacity: 1, x: 0, transition: smoothTransition },
}

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
}

export const dropdownVariants: Variants = {
  hidden: { opacity: 0, y: 8, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: snappyTransition },
  exit: { opacity: 0, y: 6, scale: 0.96, transition: { duration: 0.15 } },
}

export const modalVariants: Variants = {
  hidden: { opacity: 0, scale: 0.94, y: 12 },
  show: { opacity: 1, scale: 1, y: 0, transition: smoothTransition },
  exit: { opacity: 0, scale: 0.94, y: 12, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } },
}

export const toastVariants: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  show: { opacity: 1, y: 0, scale: 1, transition: snappyTransition },
  exit: { opacity: 0, scale: 0.95, transition: { duration: 0.2 } },
}
