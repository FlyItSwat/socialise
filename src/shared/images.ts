import heroImg from '../assets/images/hero_city_dusk_1798175547581.jpg';
import potteryImg from '../assets/images/exp_pottery_studio_1798175545859.jpg';
import dessertImg from '../assets/images/exp_dessert_hunt_1798175547758.jpg';
import lakeImg from '../assets/images/exp_morning_lake_1798175547514.jpg';
import marketImg from '../assets/images/exp_street_photo_1798175549915.jpg';
import vinylImg from '../assets/images/exp_rooftop_vinyl_1798175547608.jpg';
import type { Experience } from './types';

export const IMAGE_MAP: Record<Experience['imageKey'], string> = {
  hero: heroImg,
  pottery: potteryImg,
  dessert: dessertImg,
  lake: lakeImg,
  market: marketImg,
  vinyl: vinylImg,
};

export function resolveExperienceImage(imageKey: Experience['imageKey']): string {
  return IMAGE_MAP[imageKey] || heroImg;
}
