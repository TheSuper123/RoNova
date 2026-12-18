export type Appearance = {
  theme: 'system' | 'light' | 'dark';
  scale: 'normal' | 'large' | 'largest';
  density: 'comfortable' | 'compact';
  focus: boolean;
  contrast: boolean;
  discover: boolean;
};

export const defaultAppearance: Readonly<Appearance> = Object.freeze({
  theme: 'system', scale: 'normal', density: 'comfortable', focus: false, contrast: false, discover: true,
});

export function validateAppearance(value: unknown): Appearance {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid appearance settings.');
  const config = value as Record<string, unknown>;
  const { theme, scale, density, focus, contrast, discover } = config;
  if ((theme !== 'system' && theme !== 'light' && theme !== 'dark') ||
      (scale !== 'normal' && scale !== 'large' && scale !== 'largest') ||
      (density !== 'comfortable' && density !== 'compact') ||
      typeof focus !== 'boolean' || typeof contrast !== 'boolean' || typeof discover !== 'boolean') {
    throw new Error('Invalid appearance settings.');
  }
  return { theme, scale, density, focus, contrast, discover };
}

export function importAppearance(raw: string): Appearance {
  const bundle = JSON.parse(raw);
  if (!bundle || bundle.version !== 1) throw new Error('Unsupported settings version.');
  return validateAppearance(bundle.appearance);
}
