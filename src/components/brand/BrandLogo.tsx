import React from 'react';
import {
  MARKS_MINT_COLORS,
  MARKS_MINT_MARK_PATH,
  MARKS_MINT_NAME,
  MARKS_MINT_TAGLINE,
} from '../../constants/brand.js';

/** Graduation checklist M symbol used by the live wordmark lockup. */
export const MARKS_MINT_MARK_URL = MARKS_MINT_MARK_PATH;

export type BrandLogoSize = 'sm' | 'nav' | 'md' | 'lg' | 'xl';
export type BrandLogoTone = 'light' | 'dark';

export interface BrandImageProps {
  className?: string;
  alt?: string;
}

export interface BrandLogoProps extends BrandImageProps {
  /** Overall lockup scale. The icon and both text lines size together. */
  size?: BrandLogoSize;
  /** `light` for white paper, `dark` for the teal login/sidebar surfaces. */
  tone?: BrandLogoTone;
  /** Hide the small "ACADEMIC RECORDS" line when space is tight. */
  tagline?: boolean;
}

const SIZE_STYLES: Record<
  BrandLogoSize,
  {
    icon: string;
    word: string;
    tag: string;
    gap: string;
    tagMargin: string;
    plate: string;
  }
> = {
  sm: {
    icon: 'h-8',
    word: 'text-[18px]',
    tag: 'text-[4.5px]',
    gap: 'gap-1.5',
    tagMargin: 'mt-[2px]',
    plate: 'p-0.5',
  },
  nav: {
    icon: 'h-10',
    word: 'text-[22px]',
    tag: 'text-[5.5px]',
    gap: 'gap-2',
    tagMargin: 'mt-[2px]',
    plate: 'p-1',
  },
  md: {
    icon: 'h-12',
    word: 'text-[27px]',
    tag: 'text-[6.5px]',
    gap: 'gap-2',
    tagMargin: 'mt-[3px]',
    plate: 'p-1',
  },
  lg: {
    icon: 'h-16',
    word: 'text-[36px]',
    tag: 'text-[8.5px]',
    gap: 'gap-2.5',
    tagMargin: 'mt-[4px]',
    plate: 'p-1',
  },
  xl: {
    icon: 'h-24 xl:h-28',
    word: 'text-[54px] xl:text-[63px]',
    tag: 'text-[13px] xl:text-[15px]',
    gap: 'gap-3.5',
    tagMargin: 'mt-[6px] xl:mt-[7px]',
    plate: 'p-1.5',
  },
};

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

/**
 * Full MarksMint lockup: the local symbol beside a live, dual-colour wordmark.
 *
 * Text is rendered by the browser instead of being baked into an image, so it
 * stays smooth and readable at every size and on every print surface.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = '',
  alt = 'MarksMint academic records',
  size = 'md',
  tone = 'light',
  tagline = true,
}) => {
  const preset = SIZE_STYLES[size];
  const onDark = tone === 'dark';
  const firstColor = onDark ? MARKS_MINT_COLORS.navyOnDark : MARKS_MINT_COLORS.navy;
  const secondColor = onDark ? MARKS_MINT_COLORS.tealOnDark : MARKS_MINT_COLORS.teal;
  const taglineColor = onDark ? MARKS_MINT_COLORS.taglineOnDark : MARKS_MINT_COLORS.tagline;

  return (
    <span
      className={`inline-flex select-none items-center leading-none ${preset.gap} ${className}`}
      role="img"
      aria-label={alt}
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center ${
          onDark ? `overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-white/25 ${preset.plate}` : ''
        }`}
        aria-hidden="true"
      >
        <BrandImage
          src={MARKS_MINT_MARK_URL}
          alt=""
          className={`${preset.icon} w-auto`}
        />
      </span>
      <span className="flex min-w-0 flex-col justify-center leading-none" aria-hidden="true">
        <span className={`${preset.word} font-bold leading-none tracking-[-0.035em]`}>
          <span style={{ color: firstColor }}>{MARKS_MINT_NAME.first}</span>
          <span style={{ color: secondColor }}>{MARKS_MINT_NAME.second}</span>
        </span>
        {tagline ? (
          <span
            className={`${preset.tag} ${preset.tagMargin} font-bold uppercase leading-none tracking-[0.18em]`}
            style={{ color: taglineColor }}
          >
            {MARKS_MINT_TAGLINE}
          </span>
        ) : null}
      </span>
    </span>
  );
};

/** MarksMint symbol only (use beside a text label or in tight spaces). */
export const BrandMark: React.FC<BrandImageProps> = ({
  className = '',
  alt = 'MarksMint',
}) => <BrandImage src={MARKS_MINT_MARK_URL} alt={alt} className={className} />;
