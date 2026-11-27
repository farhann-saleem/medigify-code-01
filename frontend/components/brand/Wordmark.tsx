/** Medigify wordmark: Space Grotesk bold, tight. Size via text-* class. */
export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-start font-display font-bold leading-none tracking-[-0.02em] text-text-primary ${className}`}>
      Medigify
    </span>
  );
}
