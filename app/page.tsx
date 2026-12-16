/**
 * @file app/page.tsx
 * @description Renders the public StudyBuddy landing page with hero messaging, guest preview CTA, and illustration.
 * @usedBy Next.js App Router
 */
import Image from 'next/image';
import Link from 'next/link';
import landingpage from '@/assets/landingpage.png';

export default function Home() {
  return (
    <div>
      <div className='flex justify-center px-6 pt-20 text-center text-5xl font-bold text-[#1C1B18]'>
        A thoughtful way to study...
      </div>

      <div className='mx-auto max-w-md px-6 pt-5 text-center text-lg text-[#53524f]'>
        Study together with friends and classmates or find new study buddies.
      </div>

      <div className='mt-7 flex flex-wrap items-center justify-center gap-3 px-6'>
        <Link
          href='/login'
          className='rounded-xl bg-[#1B4332] px-6 py-3 text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#143326]'
        >
          Get Started
        </Link>
        <Link
          href='/login?mode=guest'
          className='rounded-xl border border-[#F2D5C8] bg-[#FBEAE2] px-6 py-3 text-sm font-semibold text-[#9B3B14] transition-colors hover:bg-[#F7DFD4]'
        >
          Try Guest Preview
        </Link>
      </div>

      <Image
        src={landingpage}
        alt="Landing Page"
        width={800}
        height={400}
        className='mx-auto mt-4'
      />
    </div>
  );
}
