import HeroSection from '@/components/home/HeroSection';
import CategoryGrid from '@/components/home/CategoryGrid';
import BestSellers from '@/components/home/BestSellers';
import FeaturedCollection from '@/components/home/FeaturedCollection';
import StorySection from '@/components/home/StorySection';
import ValueProps from '@/components/home/ValueProps';

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <CategoryGrid />
      <BestSellers />
      <FeaturedCollection />
      <StorySection />
      <ValueProps />
    </>
  );
}
