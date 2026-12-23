import type { ImageSourcePropType } from 'react-native';

/** Realistic photo for every seeded service category (slug -> image). */
export const categoryImageBySlug: Record<string, ImageSourcePropType> = {
  electricidad: require('../../../assets/images/categories/slideshow-concepts/electricidad-v1.png'),
  plomeria: require('../../../assets/images/categories/slideshow-concepts/plomeria-v1.png'),
  carpinteria: require('../../../assets/images/categories/slideshow-concepts/carpinteria-v1.png'),
  construccion: require('../../../assets/images/categories/slideshow-concepts/construccion-v1.png'),
  limpieza: require('../../../assets/images/categories/slideshow-concepts/limpieza-v1.png'),
  jardineria: require('../../../assets/images/categories/slideshow-concepts/jardineria-v1.jpg'),
  pintura: require('../../../assets/images/categories/slideshow-concepts/pintura-v1.jpg'),
  mecanica: require('../../../assets/images/categories/slideshow-concepts/mecanica-v1.jpg'),
};

export function hasCategoryImage(slug: string) {
  return Object.prototype.hasOwnProperty.call(categoryImageBySlug, slug);
}
