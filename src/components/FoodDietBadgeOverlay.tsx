import React from 'react';
import type { FoodDietaryClassification } from '../services/foodClassifier';

export const VEG_BADGE_PNG_SRC = '/assets/aistudio/nagri_mart_veg_symbol_67ed698c.png';
export const NON_VEG_BADGE_PNG_SRC = '/assets/aistudio/nagri_mart_nonveg_symbol_af02ba79.png';

interface FoodDietBadgeOverlayProps {
  classification?: FoodDietaryClassification;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  hasBottomBanner?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-[18px] h-[18px] sm:w-5 sm:h-5',
  lg: 'w-6 h-6 sm:w-7 sm:h-7',
};

export const FoodDietBadgeOverlay = React.memo(function FoodDietBadgeOverlay({
  classification,
  size = 'md',
  hasBottomBanner = false,
  className = '',
}: FoodDietBadgeOverlayProps) {
  if (classification !== 'veg' && classification !== 'non_veg') {
    return null;
  }

  const isNonVeg = classification === 'non_veg';
  const src = isNonVeg ? NON_VEG_BADGE_PNG_SRC : VEG_BADGE_PNG_SRC;
  const alt = isNonVeg ? 'Non-Vegetarian food' : 'Vegetarian food';
  const bottomPos = hasBottomBanner ? 'bottom-6' : 'bottom-1.5';

  return (
    <img
      src={src}
      alt={alt}
      title={alt}
      decoding="async"
      referrerPolicy="no-referrer"
      data-veg-badge={classification}
      className={`pointer-events-none select-none z-10 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)] ${
        className || `absolute ${bottomPos} left-1.5`
      } ${SIZE_CLASSES[size]}`}
    />
  );
});
