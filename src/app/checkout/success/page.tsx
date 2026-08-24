import { Suspense } from 'react';
import SuccessContent from './SuccessContent';

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className="pt-32 pb-20 min-h-screen flex items-center justify-center"><p className="text-silver">Loading...</p></div>}>
      <SuccessContent />
    </Suspense>
  );
}
