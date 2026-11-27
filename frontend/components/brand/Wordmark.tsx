/** Medigify wordmark: Space Grotesk bold, tight, with a small ring mark. Size via text-* class. */
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-start font-display font-bold leading-none tracking-[-0.04em] text-text-primary ${className}`}>
      Medigify
      <span aria-hidden className="ml-0.5 mt-[0.12em] h-[0.22em] w-[0.22em] rounded-full border-[1.5px] border-current" />
    </span>
  );
}
