export default function Loading() {
  return (
    <div className="pt-32 pb-20 min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="inline-block w-12 h-12 border-2 border-gold/30 border-t-gold rounded-full animate-spin mb-4" />
        <p className="text-silver/60 text-sm">Loading...</p>
      </div>
    </div>
  );
}
