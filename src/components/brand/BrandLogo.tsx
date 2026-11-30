import React from 'react';

/** Full MarksMint lockup: symbol, wordmark and tagline. */
export const MARKS_MINT_LOGO_URL =
  'https://res.cloudinary.com/dhhzoshz7/image/upload/v1795708518/Marks_Mint_Education_Logo_qp3q60.png';

/** Graduation checklist M symbol for compact brand spots. */
export const MARKS_MINT_MARK_URL =
  'https://res.cloudinary.com/dhhzoshz7/image/upload/v1795708519/Glossy_Graduation_Checklist_M_Icon_tca5p7.png';

export interface BrandImageProps {
  className?: string;
  alt?: string;
}

const BrandImage: React.FC<BrandImageProps & { src: string; alt: string }> = ({
  src,
  alt,
  className = '',
}) => (
  <img
    src={src}
    alt={alt}
    draggable={false}
    decoding="async"
    className={`select-none object-contain ${className}`}
  />
);

/** Full MarksMint logo (use where there is room for the wordmark and tagline). */
export const BrandLogo: React.FC<BrandImageProps> = ({
  className = '',
  alt = 'MarksMint academic records',
}) => <BrandImage src={MARKS_MINT_LOGO_URL} alt={alt} className={className} />;

/** MarksMint symbol only (use beside a text label or in tight spaces). */
export const BrandMark: React.FC<BrandImageProps> = ({
  className = '',
  alt = 'MarksMint',
}) => <BrandImage src={MARKS_MINT_MARK_URL} alt={alt} className={className} />;
