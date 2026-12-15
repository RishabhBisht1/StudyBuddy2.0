/**
 * @file app/page.tsx
 * @description Renders the public StudyBuddy landing page with hero messaging and illustration.
 * @usedBy Next.js App Router
 */
import Image from 'next/image';
import landingpage from '@/assets/landingpage.png';

export default function Home() {
  return (
    <div>
      <div className='flex justify-center pt-20 text-5xl font-bold text-[#1C1B18]'>
        A thoughtful way to study...
      </div>

      <div className='max-w-md mx-auto text-center pt-5 text-lg text-[#53524f]'>
        Study together with friends and classmates or find new study buddies.
      </div>


      <Image
        src={landingpage}
        alt="Landing Page"
        width={800}
        height={400}
        className='mx-auto'
      />


    </div>
  );
}
