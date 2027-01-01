import { useState } from 'react';
import {
  Camera,
  Gamepad2,
  Headphones,
  Laptop,
  Smartphone,
  Speaker,
  Tablet,
  Watch,
} from 'lucide-react';
import type { ElectronicsCategory } from '../types/marketplace';

interface DeviceImageProps {
  src?: string;
  alt: string;
  brand: string;
  model: string;
  category: ElectronicsCategory;
  className?: string;
  accentTone?: string;
}

function getCategoryIcon(category: ElectronicsCategory) {
  switch (category) {
    case 'Smartphones':
      return Smartphone;
    case 'Laptops':
      return Laptop;
    case 'Tablets':
      return Tablet;
    case 'Audio':
      return Headphones;
    case 'Cameras':
      return Camera;
    case 'Gaming':
      return Gamepad2;
    case 'Smartwatches':
      return Watch;
    default:
      return Speaker;
  }
}

export function DeviceImage({
  src,
  alt,
  brand,
  model,
  category,
  className = '',
  accentTone = 'slate',
}: DeviceImageProps) {
  const [failed, setFailed] = useState(false);
  const Icon = getCategoryIcon(category);

  const toneBg =
    accentTone === 'teal'
      ? 'bg-gradient-to-br from-[#F0FDFA] via-[#F1F5F9] to-[#E2E8F0] dark:from-[#042F2E]/80 dark:via-[#111827] dark:to-[#1E293B]'
      : 'bg-gradient-to-br from-[#F8FAFC] via-[#F1F5F9] to-[#E2E8F0] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#1E293B]';

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 px-6 text-center select-none ${toneBg} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/90 dark:bg-[#1E293B] text-[#0F766E] dark:text-[#2DD4BF] border border-[#E2E8F0] dark:border-[#334155]">
          <Icon className="h-7 w-7 stroke-[1.6]" />
        </div>
        <div className="max-w-[210px]">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tracking-wide">{brand}</p>
          <p className="mt-0.5 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug line-clamp-2">
            {model}
          </p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
