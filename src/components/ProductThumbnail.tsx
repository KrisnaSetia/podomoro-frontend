import { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductThumbnailProps {
  imageUrl?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_STYLES: Record<NonNullable<ProductThumbnailProps['size']>, { box: string; icon: string }> = {
  xs: { box: 'w-9 h-9 rounded-lg', icon: 'w-4 h-4' },
  sm: { box: 'w-11 h-11 rounded-xl', icon: 'w-5 h-5' },
  md: { box: 'w-14 h-14 rounded-xl', icon: 'w-6 h-6' },
  lg: { box: 'w-20 h-20 rounded-2xl', icon: 'w-8 h-8' },
};

export function ProductThumbnail({
  imageUrl,
  name,
  size = 'sm',
  className = '',
}: ProductThumbnailProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { box, icon } = SIZE_STYLES[size];
  const trimmedUrl = imageUrl?.trim() ?? '';
  const hasValidImage = Boolean(trimmedUrl.length > 0 && failedUrl !== trimmedUrl);

  if (hasValidImage) {
    return (
      <div
        className={`${box} overflow-hidden border border-[#DFE5DC] bg-[#F6F5F0] shrink-0 ${className}`}
      >
        <img
          src={trimmedUrl}
          alt={name}
          onError={() => setFailedUrl(trimmedUrl)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${box} border border-[#DFE5DC] bg-[#EFEFE8] text-[#6F866C] flex items-center justify-center shrink-0 ${className}`}
    >
      <Package className={icon} />
    </div>
  );
}
